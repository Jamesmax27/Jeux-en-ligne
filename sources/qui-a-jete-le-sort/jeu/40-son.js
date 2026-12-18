/*
 * Qui a jeté le sort ? : sons et musique d'ambiance -> QJS.son
 * Tout est fabriqué avec Web Audio (oscillateurs, bruit filtré, enveloppes, petite réverbération) :
 * aucun fichier, aucun réseau. Rien ne lève jamais d'erreur : sans audio, tout reste silencieux.
 *
 *   QJS.son.demarrer()              après un geste du joueur : crée (ou réveille) le contexte audio
 *   QJS.son.regler({ son, musique }) coupe ou remet aussitôt les effets, la musique (indépendants)
 *   QJS.son.etat()                  -> { son, musique }
 *   QJS.son.jouer(nom, o)           un effet ; o : { volume: 0 à 1, grave: demi-tons ajoutés (négatif = plus grave) }
 *   QJS.son.musique(nom)            ambiance en boucle, fondu enchaîné d'environ 1 s ; null ou '' : silence
 *                                   ('titre', 'jeu', 'reunion', 'chasse', 'alerte', 'fin')
 *
 * Pour les essais : QJS.son._essai(ctx) branche un moteur sur un contexte fourni (OfflineAudioContext),
 * QJS.son._stats() compte les nœuds créés et libérés, QJS.son._infos() décrit effets et partitions.
 */
(function () {
  'use strict';
  var QJS = window.QJS = window.QJS || {};

  var reglages = { son: true, musique: true };
  var voulue = '';          // ambiance demandée (gardée même avant demarrer() ou musique coupée)
  var M = null;             // moteur branché sur le vrai contexte
  var mort = false;         // l'audio a refusé : on n'insiste plus
  var minuteur = 0;         // planificateur de la musique (setInterval)
  var tReprise = 0;         // dernier réveil demandé au contexte (horloge de la page)
  var PAS_MS = 120, AVANCE = 0.4;

  // ------------------------------------------------------------------ petits outils
  var graine = 20261212;
  function alea() { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; }
  function borne(v, min, max, defaut) {
    if (typeof v !== 'number' || !isFinite(v)) return defaut;
    return v < min ? min : v > max ? max : v;
  }
  function cache() { try { return !!document.hidden; } catch (e) { return false; } }
  function possede(o, nom) { return typeof nom === 'string' && Object.prototype.hasOwnProperty.call(o, nom); }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  // ------------------------------------------------------------------ partitions
  // Une piste : [instrument, volume, texte]. Texte : mesures séparées par « | », notes « do = c » avec
  // l'octave (c4 = do du milieu, # dièse, b bémol), durée en temps après « : » (1 par défaut),
  // « r » = silence, « + » = notes jouées ensemble.
  function parAccord(suite, motifs) {
    return suite.split(' ').map(function (a) { return motifs[a]; }).join(' | ');
  }
  function silence(mesures, temps) {
    var s = [], i;
    for (i = 0; i < mesures; i++) s.push('r:' + temps);
    return s.join(' | ');
  }
  function colle() { return Array.prototype.slice.call(arguments).join(' | '); }

  // --- 'titre' : valse lente en ré mineur, qui s'éclaire en fa majeur au milieu
  var V_A = 'Dm Dm Bb Bb Gm A Dm A', V_A2 = 'Dm Dm Bb C F A Dm Dm', V_B = 'F C Dm Bb F C Bb A', V_A3 = 'Dm Bb Gm A Dm Bb A';
  var VALSE = { Dm: 'r a3+d4+f4 d4+f4', Bb: 'r bb3+d4+f4 d4+f4', Gm: 'r bb3+d4+g4 d4+g4', A: 'r a3+c#4+g4 c#4+g4', C: 'r g3+c4+e4 c4+e4', F: 'r a3+c4+f4 c4+f4' };
  var VALSE_ARP = { F: 'f3:.5 c4:.5 a4:.5 c4:.5 f4:.5 c4:.5', C: 'e3:.5 c4:.5 g4:.5 c4:.5 e4:.5 c4:.5', Dm: 'd3:.5 a3:.5 f4:.5 a3:.5 d4:.5 a3:.5', Bb: 'bb2:.5 f3:.5 d4:.5 f3:.5 bb3:.5 f3:.5', A: 'a2:.5 e3:.5 c#4:.5 e3:.5 g3:.5 e3:.5' };
  var VALSE_NAPPE = { Dm: 'f4+a4:3', Bb: 'f4+bb4:3', Gm: 'g4+bb4:3', A: 'e4+g4:3', C: 'e4+g4:3', F: 'a4+c5:3' };

  // --- 'jeu' : la mineur, sur la pointe des pieds
  var J_ACC = 'Am Am F F C C G E Am Am F F Dm E Am Am';
  var J_TONS = { Am: ['e4', 'a4', 'c5'], F: ['f4', 'a4', 'c5'], C: ['e4', 'g4', 'c5'], G: ['d4', 'g4', 'b4'], E: ['e4', 'g#4', 'b4'], Dm: ['f4', 'a4', 'd5'] };
  function jeuHarpe() {
    return J_ACC.split(' ').map(function (a, i) {
      var n = J_TONS[a], debut = 'r:.5 ' + n[0] + ':.5 ' + n[1] + ':.5 r:.5 ' + n[2] + ':.5 ' + n[1] + ':.5 ';
      return debut + (i % 2 ? n[0] + ':.5 r:.5' : 'r');
    }).join(' | ');
  }

  // --- 'reunion' : do mineur, pizzicati
  var R_ACC = 'Cm Cm Ab G Cm Cm Fm G Cm Eb Ab G Fm Cm G G';
  var R_PIZZ = { Cm: 'r eb4+g4 r eb4+g4', Ab: 'r eb4+ab4 r c4+eb4', G: 'r d4+g4 r d4+f4', Fm: 'r f4+ab4 r c4+f4', Eb: 'r eb4+g4 r bb3+eb4' };

  // --- 'chasse' : gigue en sol majeur (le temps est la croche, 6 par mesure)
  var C_A = 'G G C D G Em D G', C_B = 'Em Em C G Em Em Am D';
  var C_BASSE = { G: 'g2:2 r d3:2 r', C: 'c3:2 r g2:2 r', D: 'd3:2 r a2:2 r', Em: 'e3:2 r b2:2 r', Am: 'a2:2 r e3:2 r' };
  var C_HARPE = { G: 'r:2 b3+d4 r:2 b3+d4', C: 'r:2 c4+e4 r:2 c4+e4', D: 'r:2 d4+f#4 r:2 d4+f#4', Em: 'r:2 e4+g4 r:2 e4+g4', Am: 'r:2 e4+a4 r:2 e4+a4' };
  var C_THEME = 'g5:2 b5 d6:2 b5 | d6 b5 g5 b5:2 r | c6:2 e6 c6:2 g5 | f#5 a5 d6 c6:2 r | b5:2 g5 d5:2 g5 | e5 g5 b5 e6:2 b5';

  // --- 'alerte' : ré mineur, basse obstinée
  var A_ACC = 'Dm Dm Bb A Dm Dm Gm A Dm F Gm A Bb Gm Eo A';
  var A_BASSE = {
    Dm: 'd3:.5 d3:.5 a2:.5 d3:.5 d3:.5 d3:.5 a2:.5 c3:.5', Bb: 'bb2:.5 bb2:.5 f3:.5 bb2:.5 bb2:.5 bb2:.5 f3:.5 bb2:.5',
    A: 'a2:.5 a2:.5 e3:.5 a2:.5 a2:.5 a2:.5 c#3:.5 e3:.5', Gm: 'g2:.5 g2:.5 d3:.5 g2:.5 g2:.5 g2:.5 d3:.5 g2:.5',
    F: 'f3:.5 f3:.5 c3:.5 f3:.5 f3:.5 f3:.5 c3:.5 f3:.5', Eo: 'e3:.5 e3:.5 bb2:.5 e3:.5 e3:.5 e3:.5 g2:.5 bb2:.5'
  };
  var A_NAPPE = { Dm: 'd4+a4:4', Bb: 'd4+bb4:4', A: 'c#4+e4:4', Gm: 'd4+g4:4', F: 'c4+a4:4', Eo: 'e4+bb4:4' };

  // --- 'fin' : fa majeur, chaleureuse
  var F_ACC = 'F Ce Dm Bb F Gm C C F Am Bb Fa Gm C F F';
  var F_HARPE = {
    F: 'f3:.5 c4:.5 f4:.5 a4:.5 c5:.5 a4:.5 f4:.5 c4:.5', Ce: 'e3:.5 c4:.5 e4:.5 g4:.5 c5:.5 g4:.5 e4:.5 c4:.5',
    Dm: 'd3:.5 a3:.5 d4:.5 f4:.5 a4:.5 f4:.5 d4:.5 a3:.5', Bb: 'bb2:.5 f3:.5 bb3:.5 d4:.5 f4:.5 d4:.5 bb3:.5 f3:.5',
    Gm: 'g2:.5 d3:.5 g3:.5 bb3:.5 d4:.5 bb3:.5 g3:.5 d3:.5', C: 'c3:.5 g3:.5 c4:.5 e4:.5 g4:.5 e4:.5 c4:.5 g3:.5',
    Am: 'a2:.5 e3:.5 a3:.5 c4:.5 e4:.5 c4:.5 a3:.5 e3:.5', Fa: 'a2:.5 f3:.5 a3:.5 c4:.5 f4:.5 c4:.5 a3:.5 f3:.5'
  };
  var F_NAPPE = { F: 'a4+c5:4', Ce: 'g4+c5:4', Dm: 'f4+a4:4', Bb: 'f4+bb4:4', Gm: 'g4+bb4:4', C: 'e4+g4:4', Am: 'e4+a4:4', Fa: 'f4+c5:4' };

  var PARTITIONS = {
    titre: {
      tempo: 100, temps: 3, mesures: 32, vol: 1, pistes: [
        ['basse', 1, colle(
          'd3:3 | a2:3 | bb2:3 | f2:3 | g2:3 | a2:3 | d3:3 | a2:2 e3',
          'd3:3 | a2:3 | bb2:3 | c3:3 | f2:3 | a2:3 | d3:3 | d3:2 c3',
          'f2:3 | c3:3 | d3:3 | bb2:3 | f3:3 | e3:3 | bb2:3 | a2:3',
          'd3:3 | bb2:3 | g2:3 | a2:3 | d3:3 | bb2:3 | a2:3 | d3:2 a2')],
        ['harpe', 0.8, colle(parAccord(V_A, VALSE), parAccord(V_A2, VALSE), parAccord(V_B, VALSE_ARP), parAccord(V_A3, VALSE), 'r a3+d4+f4 a3+c#4+g4')],
        ['clar', 1, colle(
          'f5:2 e5 | d5:2 a4 | bb4 d5 f5 | f5:2 d5 | g5:2 f5 | e5:2 c#5 | d5:3 | r e5 g5',
          'f5:2 e5 | d5:2 a4 | bb4 d5 f5 | g5:2 e5 | a5:2 g5 | g5 e5 c#5 | d5:3 | r:3',
          silence(8, 3),
          'f5:2 e5 | d5:2 bb4 | g4 bb4 d5 | c#5:2 e5 | d5:2 f5 | d5:2 bb4 | a4 c#5 e5 | d5:3')],
        ['flute', 1, colle(silence(16, 3), 'c5 f5 a5 | g5:2 e5 | f5 a5 d6 | bb5:2 f5 | a5:2 f5 | g5 e5 c5 | d5:2 f5 | e5:3', silence(8, 3))],
        ['celesta', 0.8, colle(
          silence(6, 3), 'r a5 d6 | c#6 r:2',
          silence(6, 3), 'r a5 d6 | f6 d6 a5',
          'r:2 c6 | r:2 e6 | r:2 f6 | r:2 d6 | r:2 c6 | r:2 e6 | r:2 bb5 | r c#6 e6',
          'f6:2 e6 | d6:2 bb5 | g5 bb5 d6 | c#6:2 e6 | d6:2 f6 | d6:2 bb5 | a5 c#6 e6 | d6:3')],
        ['cordes', 1, colle(silence(8, 3), parAccord(V_A2, VALSE_NAPPE), parAccord(V_B, VALSE_NAPPE), parAccord(V_A3 + ' Dm', VALSE_NAPPE))]
      ]
    },
    jeu: {
      tempo: 92, temps: 4, mesures: 16, vol: 0.72, pistes: [
        ['basse', 0.9, 'a2:2 r e3 | a2:2 r:2 | f3:2 r c3 | f3:2 r:2 | c3:2 r g2 | c3:2 r:2 | g2:2 r d3 | e3:2 r e3 | ' +
          'a2:2 r e3 | a2:2 r:2 | f3:2 r c3 | f3:2 r:2 | d3:2 r a2 | e3:2 r b2 | a2:2 r e3 | a2:2 e3 g#2'],
        ['harpe', 0.8, jeuHarpe()],
        ['celesta', 0.9, 'r:4 | r:2 e5:.5 a5:.5 b5 | c6:1.5 a5:.5 r:2 | r:4 | r:2 g5:.5 c6:.5 d6 | e6:1.5 c6:.5 r:2 | r d6:.5 b5:.5 g5 r | r e5:.5 g#5:.5 b5 r | ' +
          'r:4 | r:2 a5:.5 c6:.5 e6 | f6 e6:.5 c6:.5 a5 r | r:4 | r f5:.5 a5:.5 d6 r | r e5:.5 g#5:.5 b5 r | a5 c6:.5 b5:.5 a5:2 | r:4'],
        ['clar', 0.7, colle(silence(8, 4), 'a3:4 | c4:4 | a3:4 | c4:2 a3:2 | f3:2 a3:2 | g#3:4 | a3:4 | r:4')]
      ]
    },
    reunion: {
      tempo: 108, temps: 4, mesures: 16, vol: 0.85, pistes: [
        ['basse', 0.9, 'c3 r g2 r | c3 r eb3 g2 | ab2 r eb3 r | g2 r d3 g2:.5 b2:.5 | c3 r g2 r | c3 r eb3 c3 | f3 r c3 r | g2 r b2 d3 | ' +
          'c3 r g2 r | eb3 r bb2 r | ab2 r eb3 r | g2 r d3 r | f3 r c3 r | c3 r g2 r | g2 r d3 r | g2 a2 b2 d3'],
        ['pizz', 0.8, parAccord(R_ACC, R_PIZZ)],
        ['clar', 1, 'r:2 g4:.5 ab4:.5 g4 | r:2 c5:.5 d5:.5 eb5 | c5:1.5 ab4:.5 r:2 | b4 d5 r:2 | r:2 g4:.5 ab4:.5 g4 | r:2 eb5:.5 d5:.5 c5 | f5:1.5 c5:.5 ab4 r | g4 b4 d5 r | ' +
          'eb5 d5:.5 c5:.5 g4:2 | g5 f5:.5 eb5:.5 bb4:2 | ab4 c5 eb5:1.5 c5:.5 | d5:2 b4 r | c5:.5 r:.5 c5:.5 r:.5 ab4 f4 | g4:.5 r:.5 g4:.5 r:.5 eb4 c4 | d4 g4 b4 d5 | f5:2 r:2'],
        ['celesta', 0.7, colle(silence(3, 4), 'r:2 g6:.5 r:.5 g6:.5 r:.5', silence(3, 4), 'r:2 g6:.5 r:.5 g6:.5 r:.5', silence(3, 4), 'r:2 g6:.5 r:.5 g6:.5 r:.5', silence(3, 4), 'r:2 g6:.5 r:.5 g6:.5 r:.5')],
        ['cordes', 1, colle(silence(8, 4), 'c4+g4:4 | bb3+g4:4 | c4+ab4:4 | b3+g4:4 | c4+ab4:4 | c4+g4:4 | b3+g4:4 | b3+f4:4')]
      ]
    },
    chasse: {
      tempo: 350, temps: 6, mesures: 24, vol: 0.9, pistes: [
        ['basse', 0.9, colle(parAccord(C_A, C_BASSE), parAccord(C_B, C_BASSE), parAccord(C_A, C_BASSE))],
        ['harpe', 0.9, colle(parAccord(C_A, C_HARPE), parAccord(C_B, C_HARPE), parAccord(C_A, C_HARPE))],
        ['flute', 1, colle(C_THEME, 'a5:2 f#5 d5 e5 f#5 | g5:3 r:3', silence(8, 6), C_THEME, 'a5 b5 c6 d6 e6 f#6 | g6:2 r g5:2 r')],
        ['celesta', 1, colle(silence(8, 6),
          'e5 r e5 g5 r b5 | e6:2 b5 g5:2 r | c5 r c5 e5 r g5 | b5:2 g5 d5:2 r | e5 r e5 g5 r b5 | e6 d#6 e6 b5:2 r | a5:2 c6 e6:2 c6 | d6 c6 a5 f#5:2 r',
          silence(8, 6))],
        ['tic', 1, colle(parAccord(C_A, { G: 'r:2 c5 r:2 c5', C: 'r:2 c5 r:2 c5', D: 'r:2 c5 r:2 c5', Em: 'r:2 c5 r:2 c5' }), silence(8, 6),
          parAccord(C_A, { G: 'r:2 c5 r:2 c5', C: 'r:2 c5 r:2 c5', D: 'r:2 c5 r:2 c5', Em: 'r:2 c5 r:2 c5' }))]
      ]
    },
    alerte: {
      tempo: 132, temps: 4, mesures: 16, vol: 0.9, pistes: [
        ['pizz', 1, parAccord(A_ACC, A_BASSE)],
        ['timbale', 1, parAccord(A_ACC, { Dm: 'd3:2.5 d3:1.5', Bb: 'bb2:2.5 bb2:1.5', A: 'a2:2.5 a2:1.5', Gm: 'g2:2.5 g2:1.5', F: 'f3:2.5 f3:1.5', Eo: 'e3:2.5 e3:1.5' })],
        ['cordes', 1.1, colle(parAccord('Dm Dm Bb A Dm Dm Gm A Dm F Gm A Bb Gm Eo', A_NAPPE), 'c#4+g4:4')],
        ['clar', 1, 'a4 r:.5 a4:.5 d5 r | f5:.5 e5:.5 d5 a4 r | bb4 r:.5 bb4:.5 d5 r | c#5:.5 e5:.5 a5 e5 r | a4 r:.5 a4:.5 d5 r | f5:.5 g5:.5 a5 f5 r | g5 r:.5 g5:.5 bb5 r | a5:.5 g5:.5 e5 c#5 r | ' +
          'd5:1.5 f5:.5 a5:2 | c6:1.5 a5:.5 f5:2 | bb5:1.5 g5:.5 d5:2 | e5 c#5 a4:2 | bb4:.5 d5:.5 f5:.5 bb5:.5 r:2 | g4:.5 bb4:.5 d5:.5 g5:.5 r:2 | e5:.5 g5:.5 bb5:.5 e6:.5 r:2 | c#6 a5 e5 c#5'],
        ['celesta', 0.7, 'r:3 a5:.5 d6:.5 | r:4 | r:3 bb5:.5 d6:.5 | r:4 | r:3 a5:.5 d6:.5 | r:4 | r:3 g5:.5 d6:.5 | r:4 | ' +
          'd6:.5 a5:.5 f5:.5 a5:.5 d6:.5 a5:.5 f5:.5 a5:.5 | c6:.5 a5:.5 f5:.5 a5:.5 c6:.5 a5:.5 f5:.5 a5:.5 | d6:.5 bb5:.5 g5:.5 bb5:.5 d6:.5 bb5:.5 g5:.5 bb5:.5 | e6:.5 c#6:.5 a5:.5 c#6:.5 e6:.5 c#6:.5 a5:.5 c#6:.5 | ' +
          'r:2 bb6:.5 f6:.5 d6:.5 r:.5 | r:2 g6:.5 d6:.5 bb5:.5 r:.5 | r:2 e6:.5 bb5:.5 g5:.5 r:.5 | r:4']
      ]
    },
    fin: {
      tempo: 84, temps: 4, mesures: 16, vol: 1, pistes: [
        ['basse', 1, 'f2:4 | e3:4 | d3:4 | bb2:4 | f2:4 | g2:4 | c3:4 | c3:2 e3:2 | f2:4 | a2:4 | bb2:4 | a2:4 | g2:4 | c3:4 | f2:4 | f2:2 c3:2'],
        ['harpe', 0.75, parAccord(F_ACC, F_HARPE)],
        ['cordes', 1, parAccord(F_ACC, F_NAPPE)],
        ['flute', 1, 'a5:2 c6 a5 | g5:3 e5 | f5:2 a5 f5 | d5:3 r | c5 f5 a5 c6 | bb5:2 g5:2 | e5 g5 c6:1.5 bb5:.5 | g5:2 e5 g5 | ' +
          'a5:2 f5 a5 | c6:2 e6 c6 | d6:2 bb5 d6 | c6:3 a5 | bb5 a5 g5 d5 | e5 g5 bb5 g5 | f5:4 | r:4'],
        ['clar', 0.8, colle(silence(8, 4), 'f4:2 a4:2 | e4:2 a4:2 | f4:2 bb4:2 | f4:3 r | g4:2 d4:2 | e4:2 g4:2 | a4:4 | r:4')],
        ['celesta', 0.8, colle(silence(3, 4), 'r:2 f6:.5 d6:.5 bb5', silence(3, 4), 'r:2 c6:.5 e6:.5 g6', silence(7, 4), 'c6:.5 f6:.5 a6:.5 c7:.5 r:2')]
      ]
    }
  };

  var DEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  function midi(n) {
    var s = DEMI[n.charAt(0)], i = 1, c = n.charAt(1);
    if (c === '#') { s++; i = 2; } else if (c === 'b') { s--; i = 2; }
    return 12 * (parseInt(n.substr(i), 10) + 1) + s;
  }
  var COMPILEES = {};
  function compiler(nom) {
    if (COMPILEES[nom]) return COMPILEES[nom];
    var D = PARTITIONS[nom], evts = [], diag = [], total = D.mesures * D.temps;
    D.pistes.forEach(function (p) {
      var pos = 0, fautes = [], mesures = p[2].split('|');
      mesures.forEach(function (texte, im) {
        var debut = pos;
        texte.split(/\s+/).forEach(function (mot) {
          if (!mot) return;
          var q = mot.split(':'), d = q.length > 1 ? parseFloat(q[1]) : 1;
          if (!(d > 0)) { fautes.push(im + 1); return; }
          if (q[0] !== 'r') q[0].split('+').forEach(function (n) {
            var m = midi(n);
            if (!(m > 20 && m < 110)) { fautes.push(im + 1); return; }
            if (pos < total - 1e-6) evts.push({ b: pos, d: d, m: m, i: p[0], v: p[1] * (pos % D.temps === 0 ? 1.1 : 1) });
          });
          pos += d;
        });
        if (Math.abs(pos - debut - D.temps) > 1e-6) fautes.push(im + 1);
      });
      diag.push({ inst: p[0], mesures: mesures.length, temps: pos, fautes: fautes });
    });
    evts.sort(function (a, b) { return a.b - b.b; });
    COMPILEES[nom] = { nom: nom, evts: evts, spb: 60 / D.tempo, longueur: total, vol: D.vol, mesures: D.mesures, temps: D.temps, tempo: D.tempo, pistes: diag };
    return COMPILEES[nom];
  }

  // ------------------------------------------------------------------ timbres
  // Harmoniques des ondes fabriquées (createPeriodicWave) : un seul oscillateur par note.
  var ONDES = {
    celesta: [0, 1, 0.12, 0, 0.32, 0, 0.06, 0, 0.1],
    harpe: [0, 1, 0.45, 0.25, 0.14, 0.08, 0.05, 0.03],
    pizz: [0, 1, 0.6, 0.4, 0.25, 0.18, 0.1, 0.07, 0.05],
    basse: [0, 1, 0.55, 0.22, 0.1, 0.04],
    clar: [0, 1, 0.04, 0.55, 0.03, 0.3, 0.02, 0.14, 0, 0.07],
    flute: [0, 1, 0.32, 0.1, 0.04, 0.02],
    cordes: [0, 1, 0.5, 0.33, 0.22, 0.15, 0.1, 0.07, 0.05],
    cuivre: [0, 1, 0.8, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08, 0.05]
  };
  // tenu : la note dure sa valeur ; sinon elle est pincée ou frappée et s'éteint seule (chute en secondes)
  var INSTR = {
    celesta: { onde: 'celesta', att: 0.004, chute: 1.0, vol: 0.15 },
    harpe: { onde: 'harpe', att: 0.005, chute: 0.85, vol: 0.13 },
    pizz: { onde: 'pizz', att: 0.004, chute: 0.24, vol: 0.2 },
    basse: { onde: 'basse', att: 0.012, chute: 0.75, vol: 0.3 },
    clar: { onde: 'clar', att: 0.04, rel: 0.09, tenu: true, vib: 1, vol: 0.12 },
    flute: { onde: 'flute', att: 0.05, rel: 0.1, tenu: true, vib: 1.4, vol: 0.14 },
    cordes: { onde: 'cordes', att: 0.3, rel: 0.45, tenu: true, desac: 4, vol: 0.05 },
    tic: { perc: 'tic', vol: 0.05 },
    timbale: { perc: 'timbale', vol: 0.22 }
  };

  // ------------------------------------------------------------------ moteur (un par contexte)
  function brancher(ctx, essai) {
    var st = { crees: 0, liberes: 0, voix: 0, socle: 0 };
    function N(n) { st.crees++; return n; }
    function lacher(liste) {
      for (var i = 0; i < liste.length; i++) { try { liste[i].disconnect(); } catch (e) {} st.liberes++; }
    }
    // une source finie libère ses nœuds ; e : l'effet auquel elle appartient (sa sortie part avec la dernière)
    function suivre(src, noeuds, e, apres) {
      st.voix++;
      if (e) e.n++;
      src.onended = function () {
        src.onended = null;
        st.voix--;
        if (apres) { try { apres(); } catch (x) {} }
        lacher(noeuds);
        if (e && --e.n === 0 && e.clos) lacher([e.g]);
      };
    }

    // --- chaîne fixe : bus des effets et de la musique, réverbération, limiteur doux
    var maitre = N(ctx.createGain()), limiteur = N(ctx.createWaveShaper());
    var busSon = N(ctx.createGain()), busMus = N(ctx.createGain());
    var envoiSon = N(ctx.createGain()), envoiMus = N(ctx.createGain());
    var salle = N(ctx.createConvolver()), retour = N(ctx.createGain());
    var vibrato = N(ctx.createOscillator()), vibGain = N(ctx.createGain());
    var i, c, n, d, x, y, k;

    // limiteur : droit jusqu'à 0,6, puis arrondi vers 0,93 (jamais de saturation dure)
    var courbe = new Float32Array(1025);
    for (i = 0; i < 1025; i++) {
      x = (i / 512 - 1) * 2;
      y = Math.abs(x);
      if (y > 0.6) { k = (y - 0.6) / 0.33; k = Math.exp(2 * k); y = 0.6 + 0.33 * (k - 1) / (k + 1); }
      courbe[i] = x < 0 ? -y : y;
    }
    limiteur.curve = courbe;
    maitre.gain.value = 0.5;           // la courbe remet le double : gain total de 1 sous 0,6
    maitre.connect(limiteur); limiteur.connect(ctx.destination);

    // salle : impulsion fabriquée (bruit qui s'éteint et s'assourdit, 1,2 s), deux canaux différents
    n = Math.floor(ctx.sampleRate * 1.2);
    var impulsion = ctx.createBuffer(2, n, ctx.sampleRate);
    for (c = 0; c < 2; c++) {
      d = impulsion.getChannelData(c); y = 0;
      for (i = 0; i < n; i++) {
        x = i / n;
        k = 0.55 - 0.42 * x;                                 // filtre de plus en plus sourd
        y += k * ((alea() * 2 - 1) - y);
        d[i] = i < 300 ? 0 : y * Math.exp(-5.5 * x) * (1 - x);
      }
    }
    salle.buffer = impulsion;
    busSon.gain.value = 1.3; busMus.gain.value = 0.38;   // la musique accompagne, les effets passent au-dessus
    envoiSon.gain.value = 0.2; envoiMus.gain.value = 0.34; retour.gain.value = 0.9;
    busSon.connect(maitre); busMus.connect(maitre);
    busSon.connect(envoiSon); busMus.connect(envoiMus);
    envoiSon.connect(salle); envoiMus.connect(salle); salle.connect(retour); retour.connect(maitre);

    // bruit blanc (1 s, en boucle) pour les souffles et les percussions
    n = Math.floor(ctx.sampleRate);
    var bruit = ctx.createBuffer(1, n, ctx.sampleRate);
    d = bruit.getChannelData(0);
    for (i = 0; i < n; i++) d[i] = alea() * 2 - 1;

    // ondes des timbres
    var ondes = {};
    Object.keys(ONDES).forEach(function (nom) {
      var h = ONDES[nom], im = new Float32Array(h.length), re = new Float32Array(h.length), j;
      for (j = 0; j < h.length; j++) im[j] = h[j];
      ondes[nom] = ctx.createPeriodicWave(re, im);
    });
    var F_MAX = Math.min(18000, ctx.sampleRate * 0.45);
    function fq(f) { return f < 20 ? 20 : f > F_MAX ? F_MAX : f; }
    function poserOnde(o, type) { if (ondes[type]) o.setPeriodicWave(ondes[type]); else o.type = type; }

    // vibrato commun des bois (un seul oscillateur lent, branché sur le désaccord de chaque note)
    vibrato.frequency.value = 5.1; vibGain.gain.value = 5;
    vibrato.connect(vibGain); vibrato.start(0);
    st.socle = st.crees;

    // ---------------------------------------------------------------- briques des effets
    var E = null;   // effet en cours d'écriture : { g: sortie, n: sources vivantes, clos }

    // son frappé : monte vite puis s'éteint ; f1 : hauteur d'arrivée (glissé), 0 = fixe
    function ton(type, f0, f1, t, duree, vol, att) {
      var o = N(ctx.createOscillator()), g = N(ctx.createGain());
      att = Math.min(att || 0.005, duree * 0.5);
      poserOnde(o, type);
      o.frequency.setValueAtTime(fq(f0), t);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(fq(f1), t + duree);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + att);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      o.connect(g); g.connect(E.g);
      o.start(t); o.stop(t + duree + 0.02);
      suivre(o, [o, g], E);
    }
    // son tenu : attaque, tenue, relâchement ; vibrato facultatif (vibHz, vibCents)
    function tenu(type, f0, f1, t, duree, vol, att, rel, vibHz, vibCents) {
      var o = N(ctx.createOscillator()), g = N(ctx.createGain()), noeuds = [o, g], l, lg;
      att = att || 0.02; rel = rel || 0.05;
      if (att + rel > duree) { att = duree * att / (att + rel); rel = duree - att; }
      poserOnde(o, type);
      o.frequency.setValueAtTime(fq(f0), t);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(fq(f1), t + duree);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + att);
      g.gain.setValueAtTime(vol, t + duree - rel);
      g.gain.linearRampToValueAtTime(0, t + duree);
      if (vibHz) {
        l = N(ctx.createOscillator()); lg = N(ctx.createGain());
        l.frequency.value = vibHz; lg.gain.value = vibCents || 10;
        l.connect(lg); lg.connect(o.detune);
        l.start(t); l.stop(t + duree + 0.02);
        noeuds.push(l, lg);
      }
      o.connect(g); g.connect(E.g);
      o.start(t); o.stop(t + duree + 0.02);
      suivre(o, noeuds, E);
    }
    // souffle : bruit filtré ; f1 : fréquence d'arrivée du filtre (0 = fixe)
    function souffle(t, duree, vol, type, f0, f1, q, att) {
      var s = N(ctx.createBufferSource()), f = N(ctx.createBiquadFilter()), g = N(ctx.createGain());
      att = Math.min(att || 0.005, duree * 0.8);
      s.buffer = bruit; s.loop = true;
      f.type = type; f.Q.value = q || 0.8;
      f.frequency.setValueAtTime(fq(f0), t);
      if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(fq(f1), t + duree);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + att);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      s.connect(f); f.connect(g); g.connect(E.g);
      s.start(t, alea() * 0.5); s.stop(t + duree + 0.02);
      suivre(s, [s, f, g], E);
    }
    // cloche : partiels d'une cloche (bourdon, fondamentale, tierce mineure…) qui s'éteignent chacun à leur rythme
    var PARTIELS = [[0.5, 1, 0.16], [1, 0.93, 0.3], [1.19, 0.75, 0.13], [1.5, 0.6, 0.09], [2, 0.55, 0.13], [2.51, 0.35, 0.06], [3.01, 0.24, 0.04], [4.1, 0.14, 0.03]];
    function cloche(t, f, duree, vol) {
      for (var j = 0; j < PARTIELS.length; j++) ton('sine', f * PARTIELS[j][0], 0, t, duree * PARTIELS[j][1], vol * PARTIELS[j][2], 0.003);
      souffle(t, 0.03, vol * 0.1, 'bandpass', 2400, 0, 1.2, 0.002);
    }
    // suite de notes frappées : liste de fréquences, une tous les « ecart »
    function perles(type, liste, t, ecart, duree, vol, k2) {
      for (var j = 0; j < liste.length; j++) ton(type, liste[j] * k2, 0, t + j * ecart, duree, vol, 0.004);
    }
    // une syllabe de coassement : son nasillard haché une quarantaine de fois par seconde
    function croa(t, duree, f0, f1, vol, k2) {
      var o = N(ctx.createOscillator()), f = N(ctx.createBiquadFilter()), am = N(ctx.createGain()), g = N(ctx.createGain());
      var l = N(ctx.createOscillator()), lg = N(ctx.createGain());
      poserOnde(o, 'cuivre');
      o.frequency.setValueAtTime(fq(f0 * k2), t); o.frequency.exponentialRampToValueAtTime(fq(f1 * k2), t + duree);
      f.type = 'bandpass'; f.frequency.value = fq(900 * k2); f.Q.value = 2.2;
      am.gain.value = 0.55; l.type = 'triangle'; l.frequency.value = 38; lg.gain.value = 0.45;
      l.connect(lg); lg.connect(am.gain);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.015);
      g.gain.setValueAtTime(vol, t + duree * 0.6);
      g.gain.linearRampToValueAtTime(0, t + duree);
      o.connect(f); f.connect(am); am.connect(g); g.connect(E.g);
      o.start(t); l.start(t); o.stop(t + duree + 0.02); l.stop(t + duree + 0.02);
      suivre(o, [o, f, am, g, l, lg], E);
    }

    // ---------------------------------------------------------------- les effets : (instant, facteur de hauteur)
    var EFFETS = {
      clic: function (t, k) { ton('triangle', 720 * k, 980 * k, t, 0.06, 0.22); souffle(t, 0.02, 0.05, 'highpass', 3000, 0, 0.7); },
      bon: function (t, k) { ton('celesta', 659 * k, 0, t, 0.22, 0.26); ton('celesta', 988 * k, 0, t + 0.09, 0.34, 0.26); },
      faux: function (t, k) { ton('clar', 262 * k, 247 * k, t, 0.16, 0.26, 0.012); ton('clar', 196 * k, 175 * k, t + 0.14, 0.26, 0.26, 0.012); },
      glisse: function (t, k) { souffle(t, 0.2, 0.5, 'bandpass', 500 * k, 2600 * k, 2.5, 0.05); ton('sine', 320 * k, 760 * k, t, 0.18, 0.14, 0.04); },
      bulle: function (t, k) { ton('sine', 260 * k, 880 * k, t, 0.1, 0.3, 0.012); ton('sine', 420 * k, 1250 * k, t + 0.09, 0.07, 0.16, 0.008); },
      tinte: function (t, k) { ton('sine', 2093 * k, 0, t, 0.7, 0.2, 0.002); ton('sine', 5777 * k, 0, t, 0.3, 0.07, 0.002); ton('sine', 3140 * k, 0, t + 0.004, 0.45, 0.05, 0.002); },
      pas: function (t, k) { souffle(t, 0.07, 0.2, 'lowpass', 700 * k, 220 * k, 0.8, 0.004); ton('sine', 125 * k, 72 * k, t, 0.06, 0.09, 0.004); },
      tache: function (t, k) {
        perles('celesta', [523, 659, 784, 1047], t, 0.075, 0.3, 0.22, k);
        ton('celesta', 1319 * k, 0, t + 0.3, 0.65, 0.24); ton('sine', 2637 * k, 0, t + 0.36, 0.5, 0.05);
      },
      etape: function (t, k) { ton('triangle', 880 * k, 0, t, 0.07, 0.26); ton('celesta', 1175 * k, 0, t + 0.06, 0.2, 0.26); },
      sort: function (t, k) {
        souffle(t, 0.48, 0.5, 'bandpass', 500 * k, 5200 * k, 7, 0.34);
        tenu('sine', 380 * k, 2300 * k, t, 0.46, 0.08, 0.25, 0.03);
        souffle(t + 0.48, 0.32, 0.4, 'lowpass', 1500, 160, 0.7, 0.008);
        ton('sine', 170 * k, 55 * k, t + 0.48, 0.22, 0.35);
        perles('celesta', [1568, 2093, 2637], t + 0.55, 0.07, 0.25, 0.09, k);
      },
      coasse: function (t, k) { croa(t, 0.11, 150, 215, 0.85, k); croa(t + 0.15, 0.27, 195, 118, 0.85, k); },
      signaler: function (t, k) {
        tenu('cuivre', 392 * k, 0, t, 0.13, 0.2, 0.015, 0.03);
        tenu('cuivre', 392 * k, 0, t + 0.16, 0.1, 0.2, 0.015, 0.03);
        tenu('cuivre', 587 * k, 0, t + 0.3, 0.5, 0.2, 0.02, 0.14, 6, 12);
        tenu('cuivre', 392 * k, 0, t + 0.3, 0.5, 0.1, 0.02, 0.14);
      },
      cloche: function (t, k) { cloche(t, 196 * k, 2.1, 0.65); },   // s'entend environ 1,5 s
      reunion: function (t, k) {
        cloche(t, 392 * k, 1.1, 0.5);
        perles('harpe', [196, 294, 392, 494, 587], t + 0.22, 0.035, 1.0, 0.14, k);
        cloche(t + 0.45, 392 * k, 1.1, 0.36);
      },
      phrase: function (t, k) { ton('sine', 470 * k, 700 * k, t, 0.07, 0.26, 0.008); ton('sine', 940 * k, 0, t + 0.05, 0.06, 0.09); souffle(t, 0.04, 0.05, 'highpass', 2500, 0, 0.7); },
      vote: function (t, k) {
        souffle(t, 0.13, 0.3, 'bandpass', 3200, 1300, 1.5, 0.04);
        ton('sine', 230 * k, 130 * k, t + 0.13, 0.1, 0.35, 0.004); ton('triangle', 345 * k, 0, t + 0.13, 0.05, 0.12);
      },
      renvoi: function (t, k) {
        var notes = [466, 440, 415, 392], j;
        for (j = 0; j < 4; j++) tenu('cuivre', notes[j] * k, 0, t + j * 0.11, 0.1, 0.2, 0.01, 0.02);
        tenu('cuivre', 392 * k, 98 * k, t + 0.46, 0.62, 0.22, 0.02, 0.08, 7, 40);
        ton('sine', 110 * k, 45 * k, t + 1.1, 0.2, 0.4); souffle(t + 1.1, 0.16, 0.3, 'lowpass', 700, 150, 0.8);
      },
      rien: function (t, k) {
        tenu('clar', 392 * k, 0, t, 0.12, 0.2, 0.015, 0.03);
        tenu('clar', 330 * k, 0, t + 0.15, 0.12, 0.2, 0.015, 0.03);
        tenu('clar', 415 * k, 466 * k, t + 0.32, 0.34, 0.2, 0.02, 0.12);
        ton('pizz', 196 * k, 0, t + 0.32, 0.2, 0.15);
      },
      sabotage: function (t, k) {
        var notes = [165, 196, 233, 277], j;
        for (j = 0; j < 4; j++) tenu('cordes', notes[j] * k, notes[j] * k * 0.97, t, 1.0, 0.11, 0.04, 0.6, 9, 25);
        ton('sine', 82 * k, 50 * k, t, 0.35, 0.3); souffle(t, 0.5, 0.12, 'bandpass', 300, 900, 2, 0.2);
      },
      alarme: function (t, k) {
        tenu('cuivre', 520 * k, 830 * k, t, 0.34, 0.15, 0.03, 0.05);
        tenu('triangle', 520 * k, 830 * k, t, 0.34, 0.12, 0.03, 0.05);
        tenu('triangle', 830 * k, 0, t + 0.38, 0.14, 0.06, 0.01, 0.08);
      },
      repare: function (t, k) {
        perles('celesta', [1568, 2093, 1760, 2637, 2349, 3136, 3520], t, 0.055, 0.3, 0.13, k);
        tenu('sine', 784 * k, 1568 * k, t, 0.4, 0.06, 0.1, 0.2);
      },
      porte: function (t, k) {
        ton('sine', 150 * k, 48 * k, t, 0.14, 0.42, 0.003);
        souffle(t, 0.09, 0.4, 'lowpass', 1400, 200, 0.8, 0.003); souffle(t, 0.03, 0.2, 'bandpass', 2200, 0, 1.5, 0.002);
        tenu('sine', 740 * k, 0, t + 0.14, 0.5, 0.1, 0.04, 0.4); tenu('sine', 747 * k, 0, t + 0.14, 0.5, 0.08, 0.04, 0.4);
        tenu('sine', 1110 * k, 0, t + 0.2, 0.45, 0.07, 0.04, 0.35);
      },
      miroir: function (t, k) {
        perles('celesta', [1047, 1175, 1319, 1480, 1661, 1865, 2093, 2349], t, 0.045, 0.28, 0.16, k);
        tenu('sine', 500 * k, 2400 * k, t, 0.42, 0.07, 0.1, 0.2);
        perles('celesta', [2093, 1661, 1319], t + 0.44, 0.07, 0.3, 0.09, k);
      },
      bouclier: function (t, k) {
        tenu('sine', 180 * k, 440 * k, t, 0.28, 0.2, 0.05, 0.05); souffle(t, 0.3, 0.25, 'bandpass', 300, 1800, 3, 0.2);
        tenu('triangle', 440 * k, 0, t + 0.26, 0.5, 0.14, 0.03, 0.35, 11, 18); tenu('sine', 660 * k, 0, t + 0.26, 0.5, 0.1, 0.03, 0.35);
        ton('celesta', 1320 * k, 0, t + 0.27, 0.4, 0.1);
      },
      pouvoir: function (t, k) {
        var notes = [196, 294, 392, 587, 784], j;
        for (j = 0; j < 5; j++) tenu('cuivre', notes[j] * k, 0, t + j * 0.06, 0.12, 0.13, 0.01, 0.05);
        souffle(t, 0.4, 0.25, 'bandpass', 400, 4500, 4, 0.3);
        ton('celesta', 1175 * k, 0, t + 0.32, 0.5, 0.16); ton('celesta', 1568 * k, 0, t + 0.36, 0.5, 0.12);
      },
      apprenti: function (t, k) {
        tenu('cuivre', 392 * k, 0, t, 0.13, 0.15, 0.02, 0.03);
        tenu('cuivre', 523 * k, 0, t + 0.15, 0.13, 0.15, 0.02, 0.03);
        tenu('cuivre', 659 * k, 0, t + 0.3, 0.13, 0.15, 0.02, 0.03);
        tenu('cuivre', 784 * k, 0, t + 0.45, 0.65, 0.16, 0.02, 0.25, 5.5, 8);
        tenu('clar', 523 * k, 0, t + 0.45, 0.65, 0.08, 0.03, 0.25); tenu('clar', 659 * k, 0, t + 0.45, 0.65, 0.08, 0.03, 0.25);
        ton('celesta', 1047 * k, 0, t + 0.45, 0.5, 0.1); ton('celesta', 1568 * k, 0, t + 0.6, 0.5, 0.1);
      },
      farfadet: function (t, k) {
        var notes = [988, 932, 988, 831, 880, 740, 784], j;
        for (j = 0; j < 7; j++) tenu('clar', notes[j] * k * 1.08, notes[j] * k, t + j * 0.095, 0.07, 0.18, 0.008, 0.02);
        tenu('clar', 311 * k, 294 * k, t + 0.72, 0.36, 0.2, 0.02, 0.15, 8, 30);
        tenu('clar', 440 * k, 415 * k, t + 0.72, 0.36, 0.13, 0.02, 0.15, 8, 30);
      },
      ruee: function (t, k) {
        var j, p;
        for (j = 0; j < 12; j++) { p = 0.7 * Math.pow(j / 12, 0.7); souffle(t + p, 0.05, 0.1 + 0.25 * j / 12, 'bandpass', 1800, 900, 1.2, 0.003); }
        tenu('triangle', 196 * k, 587 * k, t + 0.1, 0.62, 0.1, 0.3, 0.04);
        souffle(t + 0.72, 0.26, 0.2, 'highpass', 5000, 0, 0.7, 0.004); ton('sine', 150 * k, 70 * k, t + 0.72, 0.12, 0.3);
      },
      compte: function (t, k) { ton('sine', 1250 * k, 1000 * k, t, 0.07, 0.25, 0.002); ton('triangle', 620 * k, 0, t, 0.04, 0.1, 0.002); },
      victoire: function (t, k) {
        var air = [[392, 0, 0.12], [523, 0.14, 0.12], [659, 0.28, 0.12], [784, 0.42, 0.24], [880, 0.7, 0.12], [988, 0.84, 0.12], [1047, 0.98, 0.9]], j;
        for (j = 0; j < air.length; j++) tenu('cuivre', air[j][0] * k, 0, t + air[j][1], air[j][2], 0.16, 0.015, j === 6 ? 0.4 : 0.03, j === 6 ? 5.5 : 0, 8);
        for (j = 0; j < 3; j++) tenu('cordes', [523, 659, 784][j] * k, 0, t + 0.98, 0.9, 0.07, 0.05, 0.4);
        ton('basse', 131 * k, 0, t, 0.5, 0.26, 0.01); ton('basse', 98 * k, 0, t + 0.7, 0.3, 0.26, 0.01); ton('basse', 131 * k, 0, t + 0.98, 0.95, 0.28, 0.01);
        perles('celesta', [1568, 2093, 2637, 3136], t + 1.05, 0.12, 0.42, 0.09, k);
      },
      defaite: function (t, k) {
        tenu('cuivre', 392 * k, 370 * k, t, 0.32, 0.19, 0.02, 0.06);
        tenu('cuivre', 330 * k, 311 * k, t + 0.36, 0.32, 0.19, 0.02, 0.06);
        tenu('cuivre', 262 * k, 233 * k, t + 0.72, 0.62, 0.19, 0.02, 0.22, 5.5, 45);
        ton('pizz', 131 * k, 0, t + 1.38, 0.3, 0.3);
        ton('celesta', 784 * k, 0, t + 1.55, 0.25, 0.14); ton('celesta', 1047 * k, 0, t + 1.67, 0.33, 0.14);
      },
      etoile: function (t, k) {
        ton('celesta', 1319 * k, 0, t, 0.3, 0.2); ton('celesta', 1976 * k, 0, t + 0.08, 0.45, 0.2);
        ton('sine', 3951 * k, 0, t + 0.1, 0.35, 0.05); souffle(t + 0.06, 0.2, 0.06, 'highpass', 6000, 0, 0.7, 0.05);
      },
      xp: function (t, k) { ton('triangle', 988 * k, 0, t, 0.06, 0.22); ton('triangle', 1319 * k, 0, t + 0.06, 0.14, 0.22); ton('sine', 2637 * k, 0, t + 0.06, 0.1, 0.07); },
      debloque: function (t, k) {
        perles('harpe', [523, 587, 659, 784, 880, 1047], t, 0.045, 0.3, 0.13, k);
        perles('celesta', [523, 659, 784, 1047], t + 0.3, 0.004, 0.9, 0.11, k);
        perles('celesta', [2093, 2637, 3136], t + 0.45, 0.1, 0.4, 0.07, k);
        ton('basse', 131 * k, 0, t + 0.3, 0.6, 0.2, 0.01);
      }
    };

    var dernier = {};
    function jouer(nom, o) {
      if (!possede(EFFETS, nom)) return;
      o = o || {};
      var vol = borne(o.volume, 0, 1, 1), demi = borne(o.grave, -24, 24, 0), t, e;
      if (essai) t = borne(o.t, 0, 3600, ctx.currentTime);
      else {
        if (!reglages.son || cache()) return;
        // contexte endormi : rien, sauf juste après un réveil demandé (le son part dès qu'il tourne)
        if (ctx.state !== 'running' && Date.now() - tReprise > 1500) return;
        t = ctx.currentTime;
        // même effet rappelé trop vite (ou horloge figée) : une seule fois ; plafond de voix
        if (dernier[nom] !== undefined && t - dernier[nom] < 0.03 && t >= dernier[nom]) return;
        if (st.voix > 56) return;
        dernier[nom] = t;
        t += 0.012;
      }
      if (vol <= 0) return;
      e = E = { g: N(ctx.createGain()), n: 0, clos: false };
      e.g.gain.value = vol; e.g.connect(busSon);
      try { EFFETS[nom](t, Math.pow(2, demi / 12)); } catch (x) {}
      e.clos = true;
      if (!e.n) lacher([e.g]);
      E = null;
    }

    // ---------------------------------------------------------------- la musique
    // une note de la partition ; dest : le gain de son ambiance
    function note(inst, m, t, duree, vel, dest) {
      var I = INSTR[inst], f = hz(m), v = I.vol * vel, o, g, s, fl, a, fin;
      if (I.perc === 'tic') {
        s = N(ctx.createBufferSource()); fl = N(ctx.createBiquadFilter()); g = N(ctx.createGain());
        s.buffer = bruit; s.loop = true; fl.type = 'highpass'; fl.frequency.value = 5500;
        g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        s.connect(fl); fl.connect(g); g.connect(dest);
        s.start(t, alea() * 0.5); s.stop(t + 0.07);
        suivre(s, [s, fl, g]);
        return;
      }
      o = N(ctx.createOscillator()); g = N(ctx.createGain());
      if (I.perc === 'timbale') {
        o.type = 'sine';
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.28);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        fin = t + 0.32;
      } else {
        o.setPeriodicWave(ondes[I.onde]);
        o.frequency.value = f;
        if (I.desac) o.detune.value = ((m * 7) % 5 - 2) * I.desac;
        g.gain.setValueAtTime(0, t);
        if (I.tenu) {
          a = Math.min(I.att, duree * 0.4);
          g.gain.linearRampToValueAtTime(v, t + a);
          g.gain.setValueAtTime(v, t + Math.max(a, duree - 0.02));
          g.gain.linearRampToValueAtTime(0, t + duree + I.rel);
          fin = t + duree + I.rel + 0.02;
        } else {
          a = I.chute * (m < 52 ? 1.25 : m > 84 ? 0.75 : 1);
          g.gain.linearRampToValueAtTime(v, t + I.att);
          g.gain.exponentialRampToValueAtTime(0.0001, t + a);
          fin = t + a + 0.02;
        }
      }
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(fin);
      if (I.vib) {
        vibGain.connect(o.detune);
        suivre(o, [o, g], null, function () { vibGain.disconnect(o.detune); });
      } else suivre(o, [o, g]);
    }

    var ambiances = [];   // { P: partition, g, t0, idx, tour, fin: 0 tant qu'elle est la courante }
    var courante = '';
    function planifier(jusqua) {
      var now = ctx.currentTime, i, a, P, L, ev, t, lim, retard, garde;
      for (i = ambiances.length - 1; i >= 0; i--) {
        a = ambiances[i];
        if (a.fin && now > a.fin + 0.5) { lacher([a.g]); ambiances.splice(i, 1); continue; }
        lim = a.fin ? Math.min(jusqua, a.fin) : jusqua;
        P = a.P; L = P.longueur * P.spb;
        // planificateur resté gelé plus d'une boucle : on saute les tours manqués
        retard = now - (a.t0 + (a.tour + 1) * L);
        if (retard > 0) { a.tour += Math.ceil(retard / L); a.idx = 0; }
        for (garde = 0; garde < 20000; garde++) {
          ev = P.evts[a.idx];
          t = a.t0 + (a.tour * P.longueur + ev.b) * P.spb;
          if (t > lim) break;
          if (t >= now - 0.02) note(ev.i, ev.m, t, ev.d * P.spb, ev.v, a.g);   // sinon : note manquée
          if (++a.idx >= P.evts.length) { a.idx = 0; a.tour++; }
        }
      }
    }
    // change d'ambiance ; vite : coupure nette (musique coupée dans les réglages)
    function lancer(nom, vite) {
      var now = ctx.currentTime, i, a, P;
      nom = possede(PARTITIONS, nom) ? nom : '';
      if (nom === courante) return;
      courante = nom;
      for (i = 0; i < ambiances.length; i++) {
        a = ambiances[i];
        if (!a.fin) { a.fin = now + (vite ? 0.2 : 1.1); a.g.gain.setTargetAtTime(0, now, vite ? 0.04 : 0.28); }
      }
      if (!nom) return;
      P = compiler(nom);
      a = { P: P, g: N(ctx.createGain()), t0: now + 0.1, idx: 0, tour: 0, fin: 0 };
      a.g.gain.value = 0;
      a.g.gain.setValueAtTime(0, now);
      a.g.gain.setTargetAtTime(P.vol, now, ambiances.length ? 0.3 : 0.08);
      a.g.connect(busMus);
      ambiances.push(a);
      planifier(now + AVANCE);
    }

    return {
      ctx: ctx,
      jouer: jouer,
      musique: lancer,
      planifier: planifier,
      active: function () { return ambiances.length > 0; },
      couperSon: function (coupe) { busSon.gain.setTargetAtTime(coupe ? 0 : 1.3, ctx.currentTime, 0.015); },
      stats: function () { return { crees: st.crees, liberes: st.liberes, vivants: st.crees - st.liberes, socle: st.socle, voix: st.voix, ambiances: ambiances.length }; },
      effets: function () { return Object.keys(EFFETS); }
    };
  }

  // ------------------------------------------------------------------ pilotage du vrai contexte
  function arreterMinuteur() { if (minuteur) { clearInterval(minuteur); minuteur = 0; } }
  function battre() {
    try {
      if (!M || cache()) { arreterMinuteur(); return; }
      M.planifier(M.ctx.currentTime + AVANCE);
      if (!M.active()) arreterMinuteur();
    } catch (e) { arreterMinuteur(); }
  }
  function lancerMinuteur() { if (!minuteur && M && M.active() && !cache()) minuteur = setInterval(battre, PAS_MS); }
  function reveiller() {
    try {
      tReprise = Date.now();
      var p = M.ctx.resume();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  function endormir() {
    try {
      var p = M.ctx.suspend();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  // page cachée : tout s'arrête (planificateur et contexte) ; au retour, tout reprend où c'en était
  function surVisibilite() {
    if (!M) return;
    if (cache()) { arreterMinuteur(); endormir(); }
    else { reveiller(); lancerMinuteur(); }
  }
  // un geste du joueur réveille un contexte endormi par le système (appel, écran verrouillé…)
  function surGeste() {
    if (M && M.ctx.state !== 'running' && !cache()) { reveiller(); lancerMinuteur(); }
  }

  function demarrer() {
    try {
      if (mort) return;
      if (!M) {
        var AC = window.AudioContext || window.webkitAudioContext, ctx;
        if (!AC) { mort = true; return; }
        ctx = new AC();
        try { M = brancher(ctx, false); } catch (e) {
          mort = true; M = null;
          try { ctx.close().catch(function () {}); } catch (x) {}
          return;
        }
        M.couperSon(!reglages.son);
        document.addEventListener('visibilitychange', surVisibilite);
        window.addEventListener('pointerdown', surGeste, true);
        window.addEventListener('keydown', surGeste, true);
        window.addEventListener('touchend', surGeste, true);
        if (cache()) endormir();
        if (voulue && reglages.musique) M.musique(voulue);
      }
      if (M.ctx.state !== 'running' && !cache()) reveiller();
      lancerMinuteur();
    } catch (e) {}
  }
  function regler(o) {
    try {
      if (!o) return;
      if (o.son !== undefined) reglages.son = !!o.son;
      if (o.musique !== undefined) reglages.musique = !!o.musique;
      if (!M) return;
      M.couperSon(!reglages.son);
      M.musique(reglages.musique ? voulue : '', !reglages.musique);
      lancerMinuteur();
    } catch (e) {}
  }
  function jouer(nom, o) {
    try { if (M) M.jouer(nom, o); } catch (e) {}
  }
  function musique(nom) {
    try {
      if (nom && !possede(PARTITIONS, nom)) return;   // ambiance inconnue : rien ne change
      voulue = nom || '';
      if (!M || !reglages.musique) return;
      M.musique(voulue);
      lancerMinuteur();
    } catch (e) {}
  }

  QJS.son = {
    demarrer: demarrer,
    regler: regler,
    etat: function () { return { son: reglages.son, musique: reglages.musique }; },
    jouer: jouer,
    musique: musique,
    // --- pour les essais seulement
    _essai: function (ctx) { return brancher(ctx, true); },
    _stats: function () {
      var s = M ? M.stats() : { crees: 0, liberes: 0, vivants: 0, socle: 0, voix: 0, ambiances: 0 };
      s.contexte = M ? M.ctx.state : 'aucun'; s.minuteur = !!minuteur; s.voulue = voulue;
      return s;
    },
    _infos: function () {
      var p = {};
      Object.keys(PARTITIONS).forEach(function (nom) {
        var c = compiler(nom);
        p[nom] = { tempo: c.tempo, temps: c.temps, mesures: c.mesures, secondes: c.longueur * c.spb, notes: c.evts.length, pistes: c.pistes };
      });
      return { ambiances: Object.keys(PARTITIONS), partitions: p };
    }
  };
})();
