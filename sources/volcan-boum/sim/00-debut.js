/* Volcan Boum — simulation déterministe (bloc jel-sim, contrat du moteur temps réel du site).
   Tout l'état est fait d'entiers : positions en 1/256 de mètre (« U »), temps en ticks de 50 ms
   (20 par seconde), directions sur 64 (table de sinus × 1024 écrite en dur). Le hasard vient de
   l'état (etat.a, mulberry32). Rien ici ne touche à la page : les sons et les effets passent par
   la liste « sorties », lue et vidée par le jeu, jamais gardée dans l'état.
   Le même code arbitre la partie sur le serveur, la rejoue sur chaque appareil et fait jouer les
   robots : il doit donner exactement le même résultat partout. */
window.JEL_SIM = (function () {
  'use strict';

  // --- Outils entiers ---------------------------------------------------------
  var SIN = [0, 100, 200, 297, 392, 483, 569, 650, 724, 792, 851, 903, 946, 980, 1004, 1019, 1024,
    1019, 1004, 980, 946, 903, 851, 792, 724, 650, 569, 483, 392, 297, 200, 100, 0,
    -100, -200, -297, -392, -483, -569, -650, -724, -792, -851, -903, -946, -980, -1004, -1019, -1024,
    -1019, -1004, -980, -946, -903, -851, -792, -724, -650, -569, -483, -392, -297, -200, -100];
  function sn(d) { return SIN[d & 63]; }
  function cs(d) { return SIN[(d + 16) & 63]; }

  // Racine carrée entière (Newton), sans Math.sqrt.
  function racine(n) {
    if (!(n > 0)) return 0;
    var x = n, y = Math.floor((x + 1) / 2);
    while (y < x) { x = y; y = Math.floor((x + Math.floor(n / x)) / 2); }
    return x;
  }
  function div(a, b) { return b ? Math.trunc(a / b) : 0; }
  function dist2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Direction (0 à 63) la plus proche d'un vecteur : celle dont le produit scalaire est le plus grand.
  function dirVers(dx, dy) {
    var meilleure = 0, mv = -1e18;
    for (var i = 0; i < 64; i++) { var v = dx * cs(i) + dy * sn(i); if (v > mv) { mv = v; meilleure = i; } }
    return meilleure;
  }
  // Même chose arrondie aux 16 directions de déplacement.
  function dir16(dx, dy) { return ((dirVers(dx, dy) + 2) >> 2) & 15; }

  // Hasard de l'état (même calcul que JEL_TR.tirer), pour le départ.
  function tirer(e) {
    var a = ((e.a >>> 0) + 0x6D2B79F5) >>> 0;
    e.a = a;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }
  function aleaDe(e) { return function (n) { n = n | 0; return n > 1 ? tirer(e) % n : 0; }; }

  // Mélange de trois entiers (oublis des robots : décidés sans toucher au hasard de l'état).
  function melange(a, b, c) {
    var h = Math.imul((a | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((b | 0) + 0x632BE5AB, 0xC2B2AE35) ^ Math.imul(c | 0, 0x27D4EB2F);
    h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12;
    return h >>> 0;
  }

  // --- Sorties (sons, effets, annonces) : jamais dans l'état ------------------
  // { type, a, b, c, d } : lues puis vidées par le jeu ; sur le serveur, personne ne les lit,
  // la liste est vidée au-delà de 400 entrées.
  var sorties = [];
  function sortie(type, a, b, c, d) {
    if (sorties.length > 400) sorties.length = 0;
    sorties.push({ type: type, a: a, b: b, c: c, d: d });
  }
