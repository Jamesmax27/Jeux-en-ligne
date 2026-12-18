// ==========================================================================
// Rencontre : un Durable Object par jeu temps réel (nom « rencontre:<jeu> »).
// Il tient la file des joueurs qui cherchent une partie et les réunit
// (docs/cadrage-temps-reel.md, sections 4 et 16).
//
// - Un WebSocket ouvert = un joueur qui cherche (API « hibernation » : entre
//   deux arrivées, l'objet n'est pas facturé ; « ping » reçoit « pong » sans le
//   réveiller). Aucune minuterie, aucune alarme : la recherche dure 15 s au
//   plus côté appareil ; une connexion restée ouverte plus de RECHERCHE_MAX_MS
//   est ignorée puis fermée.
// - Chaque joueur cherche un MODE du jeu (sim.modes : 1 contre 1, chacun pour
//   soi à 3 ou 4, 2 contre 2, équipe contre des robots…), une CARTE (ou « au
//   hasard », '*') et un niveau de robots. Les joueurs sont réunis en groupes,
//   par ordre d'arrivée : même mode (et même niveau de robots quand le mode a
//   des robots adverses), cartes compatibles (même carte, ou l'un des deux au
//   hasard). Le premier arrivé du groupe (l'hôte) aura le camp 0 et décide du
//   niveau des robots qui prennent les places libres.
// - Groupe complet (autant de joueurs que de places humaines du mode) : la
//   partie commence aussitôt. Sinon, un joueur du groupe peut la lancer avec
//   ceux qui sont là ({ t: 'lancer' } : bouton, ou fin de ses 15 s) : au moins
//   deux joueurs, les places libres sont des robots ; seul → { t: 'refus',
//   raison: 'personne' } (partie contre les robots sur l'appareil).
// - Partie trouvée : la graine est tirée ici, le Duel (un Durable Object par
//   partie, duel.js) est créé, chacun reçoit { t: 'trouve', duel, jeton, camp,
//   graine, config, humains, systeme } et la connexion se ferme.
// - Chaque joueur reçoit la taille de son groupe quand elle change
//   ({ t: 'attente', n, max } : message sortant, non facturé) ; /compter donne
//   au site le nombre de joueurs qui cherchent ce mode (fin d'une partie contre
//   le robot : « Un joueur est disponible »).
// - PARTIE PRIVÉE (paramètre salon : code de 4 caractères tiré sur l'appareil de
//   celui qui l'ouvre, creer=1) : seuls les joueurs du même code (et du même
//   mode) sont réunis, jamais avec ceux de la recherche automatique. Un code
//   inconnu ({ t: 'refus', raison: 'salon-inconnu' }) ou déjà pris par un autre
//   salon ('salon-pris') est refusé. L'attente peut durer SALON_MAX_MS (les
//   connexions hibernent : aucun coût) ; n'importe quel membre lance la partie
//   ({ t: 'lancer' }, dès 2 joueurs) ; salon complet : elle commence aussitôt.
//   Ces joueurs ne sont pas comptés par /compter. Le code n'est gardé que dans
//   la connexion, le temps de l'attente.
// - PARTIE CRÉÉE (creer=1 et chef=1, décembre 2026) : une partie privée dont
//   seul le créateur choisit le mode, la carte et le niveau (ceux qui entrent
//   prennent les siens, quel que soit le leur) et que lui seul lance, même au
//   complet. S'il s'en va, le joueur arrivé juste après lui devient le créateur
//   (mêmes mode, niveau, carte et ouverture) ; il ne reste personne : la partie
//   disparaît. ouvert=1 : « Rejoindre une partie » (rejoindre=1, sans code à
//   donner) y place le joueur, dans la plus ancienne partie ouverte du jeu qui
//   a une place ; aucune → 'salon-inconnu'. L'attente annonce aussi le mode, le
//   niveau, la carte, le code, l'ouverture et, au seul créateur, chef: 1
//   ({ t: 'attente', n, max, mode, niveau, carte, code, ouvert, chef } : celui
//   qui est entré sans code le connaît, pour « Rejouer ensemble » ; celui qui
//   prend la main l'apprend, pour montrer « Lancer »).
// - PSEUDOS (facultatif, jeu qui les demande : Volcan Boum) : le lanceur envoie
//   le ticket signé du profil ({ t: 'profil', ticket } : src/ticket.js, secret
//   MULTI_SECRET, ticket de ce jeu et pas expiré). Le pseudo (ou le nombre du
//   pseudo par défaut) est gardé dans la connexion, le temps de l'attente, et
//   ajouté aux messages : 'attente' { …, noms: [{ p } | { u } | null par membre
//   du groupe, dans l'ordre d'arrivée], moi } et 'trouve' { …, noms: [par camp] }.
//   Sans ticket valable, rien ne change ; un groupe sans aucun pseudo reçoit
//   les messages d'avant (aucun champ en plus).
// Rien n'est écrit dans le stockage.
// ==========================================================================

import { JEUX_TR } from '../jeux.js';
import { configMode, modeDe, placesHumaines, salonValide } from './moteur-tr.js';
import { verifierTicket } from '../ticket.js';

const RECHERCHE_MAX_MS = 25000;
const SALON_MAX_MS = 15 * 60000;          // partie privée : attente des amis, au plus (10 min côté appareil)
const RE_CHOIX = /^[a-z0-9*]{1,16}$/;
const MESSAGE_MAX = 200;                  // « lancer », « annuler »
const MESSAGE_PROFIL_MAX = 800;           // { t: 'profil', ticket } (ticket : 600 caractères au plus)

function json(x, status = 200) {
  return new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json' } });
}

function lire(ws) {
  try { return ws.deserializeAttachment() || {}; } catch { return {}; }
}

// Choix d'un joueur, ramenés à ce que la simulation connaît (mode par défaut, carte au hasard, robots moyens).
export function choixValides(sim, p) {
  const mode = modeDe(sim, RE_CHOIX.test(p.mode || '') ? p.mode : '').id;
  const cartes = Array.isArray(sim.cartes) ? sim.cartes : [];
  const carte = cartes.includes(p.carte) ? p.carte : '*';
  const n = Number(p.niveau);
  const niveau = Number.isInteger(n) && n >= 1 && n <= 3 ? n : 2;
  const salon = salonValide(p.salon) ? p.salon : null;
  if (!salon) return { mode, carte, niveau };
  const oui = (v) => v === '1' || v === 1 || v === true;
  const c = { mode, carte, niveau, salon, creer: oui(p.creer) };
  if (c.creer && oui(p.chef)) { c.chef = true; if (oui(p.ouvert)) c.ouvert = true; }
  if (!c.creer && oui(p.rejoindre)) c.rejoindre = true;
  return c;
}

// Clé de la file : le mode, et le niveau des robots quand le mode a des robots adverses
// (« 2 joueurs contre 1 robot difficile » : on ne se retrouve pas contre un robot facile).
// chefs : codes des parties créées qui attendent (on y entre quel que soit son mode).
function cleDe(sim, a, chefs) {
  if (a.salon) return chefs && chefs.has(a.salon) ? `chef:${a.salon}` : `salon:${a.salon}:${a.mode}`;
  return modeDe(sim, a.mode).robots.length ? `${a.mode}:${a.niveau}` : a.mode;
}

export class Rencontre {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    if (typeof WebSocketRequestResponsePair !== 'undefined') {
      state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    }
  }

  sim(jeu) { return JEUX_TR[jeu] ? JEUX_TR[jeu].sim : null; }

  // Joueurs qui cherchent encore (les plus anciens d'abord) ; les connexions trop vieilles sont fermées.
  enAttente() {
    const t = Date.now();
    const liste = [];
    for (const ws of this.state.getWebSockets('attente')) {
      const a = lire(ws);
      if (a.pris) continue;
      if (!(t - a.depuis < (a.salon ? SALON_MAX_MS : RECHERCHE_MAX_MS))) { try { ws.close(1000, 'trop long'); } catch { /* fermée */ } continue; }
      liste.push({ ws, a });
    }
    return liste.sort((x, y) => x.a.depuis - y.a.depuis || x.a.n - y.a.n);
  }

  // Groupes, par ordre d'arrivée : chacun rejoint le plus ancien groupe compatible qui a encore une place.
  // Partie créée : le premier membre est le créateur (le plus ancien), il en fixe le mode, le niveau et la carte.
  groupes() {
    const g = [], liste = this.enAttente();
    const chefs = new Set(liste.filter((x) => x.a.chef).map((x) => x.a.salon));
    for (const x of liste) {
      const sim = this.sim(x.a.jeu);
      if (!sim) continue;
      const cle = cleDe(sim, x.a, chefs), cree = cle.startsWith('chef:');
      let groupe = g.find((y) => y.cle === cle && y.membres.length < y.max && (cree || y.carte === '*' || x.a.carte === '*' || y.carte === x.a.carte));
      if (!groupe) {
        g.push(groupe = { cle, jeu: x.a.jeu, mode: x.a.mode, niveau: x.a.niveau, carte: '*', max: placesHumaines(sim, x.a.mode).length, membres: [], ids: [] });
        if (cree) Object.assign(groupe, { createur: x.a.chef ? x.a.id : null, ouvert: !!x.a.ouvert, code: x.a.salon });
      }
      groupe.membres.push(x.ws);
      groupe.ids.push(x.a.id);
      if (groupe.carte === '*' && x.a.carte !== '*' && (!cree || x.a.chef)) groupe.carte = x.a.carte;
    }
    return g;
  }

  annoncer(groupes = this.groupes()) {
    for (const groupe of groupes) {
      const base = groupe.code
        ? { t: 'attente', n: groupe.membres.length, max: groupe.max, mode: groupe.mode, niveau: groupe.niveau, carte: groupe.carte, code: groupe.code, ouvert: groupe.ouvert ? 1 : 0 }
        : { t: 'attente', n: groupe.membres.length, max: groupe.max };
      const texte = JSON.stringify(base);
      // Pseudos (jeu qui les demande) : chacun reçoit aussi sa place (« Toi ») ; un groupe sans
      // aucun pseudo reçoit le message d'avant.
      const noms = groupe.membres.map((ws) => lire(ws).nom || null);
      const avecNoms = noms.some(Boolean);
      groupe.membres.forEach((ws, i) => {
        // Partie créée : le créateur seul reçoit chef: 1 (il peut l'être devenu au départ du précédent).
        const chef = !!groupe.code && groupe.ids[i] === groupe.createur;
        const message = chef || avecNoms ? JSON.stringify({ ...base, ...(chef ? { chef: 1 } : {}), ...(avecNoms ? { noms, moi: i } : {}) }) : texte;
        try { ws.send(message); } catch { /* fermée */ }
      });
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/compter') {
      const mode = url.searchParams.get('mode');
      const n = this.enAttente().filter((x) => !x.a.salon && (!mode || x.a.mode === mode)).length;
      return json({ n });
    }
    if (url.pathname !== '/ws') return new Response('Introuvable', { status: 404 });
    const jeu = url.searchParams.get('jeu') || '';
    const sim = this.sim(jeu);
    if (!sim) return new Response('Jeu inconnu', { status: 404 });
    let choix = choixValides(sim, Object.fromEntries(url.searchParams));
    // « Rejoindre une partie » : la plus ancienne partie ouverte qui a une place (son code remplace celui envoyé).
    let aucune = false;
    if (choix.rejoindre) {
      const ouverte = this.groupes().find((g) => g.createur && g.ouvert && g.jeu === jeu && g.membres.length < g.max);
      if (ouverte) choix = { ...choix, salon: ouverte.code };
      else aucune = true;
    }
    const [client, serveur] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(serveur, ['attente']);
    this.numero = (this.numero || 0) + 1;
    const id = crypto.randomUUID();
    serveur.serializeAttachment({ depuis: Date.now(), n: this.numero, id, jeu, ...choix, ...(aucune ? { pris: true } : {}) });
    const groupes = aucune ? [] : this.groupes();
    // Les connexions sont reconnues par leur identifiant (getWebSockets peut rendre d'autres objets).
    const sien = groupes.find((g) => g.ids.includes(id));
    // Partie privée : on ne rejoint qu'un salon qui attend ; on n'ouvre qu'un salon au code libre.
    if (aucune || (choix.salon && sien && (choix.creer ? sien.membres.length > 1 : sien.membres.length < 2))) {
      serveur.serializeAttachment({ ...lire(serveur), pris: true });
      try { serveur.send(JSON.stringify({ t: 'refus', raison: choix.creer ? 'salon-pris' : 'salon-inconnu' })); serveur.close(1000, 'salon'); } catch { /* fermée */ }
      return new Response(null, { status: 101, webSocket: client });
    }
    // Groupe complet : la partie commence (une partie créée attend que son créateur la lance).
    if (sien && !sien.code && sien.membres.length >= sien.max) await this.apparier(sien);
    else this.annoncer(groupes);
    return new Response(null, { status: 101, webSocket: client });
  }

  // Le créateur d'une partie créée s'en va (fermeture, « annuler ») : le joueur arrivé juste après lui
  // (le plus ancien qui attend encore) prend la main, avec le mode, le niveau, la carte et l'ouverture
  // de la partie. Il ne reste personne : la partie disparaît d'elle-même.
  passerLaMain(ws) {
    const a = lire(ws);
    if (!a.chef || a.pris) return;
    ws.serializeAttachment({ ...a, pris: true });
    const suivant = this.enAttente().find((x) => x.a.salon === a.salon && x.a.id !== a.id && x.a.jeu === a.jeu);
    if (!suivant) return;
    const reprise = { mode: a.mode, niveau: a.niveau, carte: a.carte, chef: true, ouvert: !!a.ouvert };
    suivant.ws.serializeAttachment({ ...suivant.a, ...reprise });
  }

  // Une partie pour ce groupe : camps dans l'ordre d'arrivée, robots aux places libres.
  async apparier(groupe) {
    const membres = groupe.membres;
    // Marqués pris tout de suite : un autre arrivant ne peut plus les choisir pendant l'attente ci-dessous.
    for (const ws of membres) ws.serializeAttachment({ ...lire(ws), pris: true });
    const sim = this.sim(groupe.jeu);
    const nom = `${groupe.jeu}.${crypto.randomUUID()}`;
    const graine = crypto.getRandomValues(new Uint32Array(1))[0];
    const config = configMode(sim, { mode: groupe.mode, carte: groupe.carte, niveau: groupe.niveau }, membres.length, graine);
    const humains = placesHumaines(sim, groupe.mode).slice(0, membres.length);
    const jetons = config.ctl.map((x, camp) => (humains.includes(camp) ? crypto.randomUUID() : null));
    // Pseudos par camp (null : robot ou joueur sans ticket) ; seulement si quelqu'un en a un.
    const noms = config.ctl.map(() => null);
    membres.forEach((ws, i) => { noms[humains[i]] = lire(ws).nom || null; });
    const avecNoms = noms.some(Boolean);
    let ok = false;
    try {
      const duel = this.env.DUEL.get(this.env.DUEL.idFromName(nom));
      const r = await duel.fetch('https://duel/creer', { method: 'POST', body: JSON.stringify({ jeu: groupe.jeu, nom, graine, config, jetons, humains, systeme: sim.camps }) });
      ok = r.ok;
    } catch { ok = false; }
    membres.forEach((ws, i) => {
      const camp = humains[i];
      const message = ok
        ? { t: 'trouve', duel: nom, jeton: jetons[camp], camp, graine, config, humains, systeme: sim.camps, ...(avecNoms ? { noms } : {}) }
        : { t: 'refus', raison: 'indisponible' };
      try { ws.send(JSON.stringify(message)); ws.close(1000, ok ? 'trouve' : 'refus'); } catch { /* fermée entre-temps */ }
    });
    this.annoncer();
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > MESSAGE_PROFIL_MAX) return;
    if (message.startsWith('{"t":"profil"')) { await this.profil(ws, message); return; }
    if (message.length > MESSAGE_MAX) return;
    if (message === 'annuler' || message.includes('"annuler"')) {
      this.passerLaMain(ws);
      try { ws.close(1000, 'annule'); } catch { /* fermée */ }
      this.annoncer();
      return;
    }
    if (message.includes('"lancer"')) {
      if (lire(ws).pris) return;
      const id = lire(ws).id;
      const groupe = this.groupes().find((g) => g.ids.includes(id));
      if (groupe && groupe.code && groupe.createur !== id) return;      // partie créée : seul son créateur la lance
      if (groupe && groupe.membres.length >= 2) { await this.apparier(groupe); return; }
      try { ws.send(JSON.stringify({ t: 'refus', raison: 'personne' })); ws.close(1000, 'seul'); } catch { /* fermée */ }
      this.annoncer();
    }
  }

  // Ticket du profil joueur : pseudo affiché aux autres membres du groupe (jamais écrit ailleurs).
  async profil(ws, message) {
    const a = lire(ws);
    if (a.pris || a.nom) return;
    let m;
    try { m = JSON.parse(message); } catch { return; }
    const ticket = await verifierTicket(this.env.MULTI_SECRET, m && m.ticket, a.jeu);
    if (!ticket) return;
    const nom = ticket.pseudo ? { p: ticket.pseudo } : Number.isSafeInteger(ticket.numero) ? { u: ticket.numero } : null;
    const actuel = lire(ws);
    if (!nom || actuel.pris) return;
    ws.serializeAttachment({ ...actuel, nom });
    this.annoncer();
  }

  webSocketClose(ws, code) {
    this.passerLaMain(ws);
    try { ws.close(code === 1005 ? 1000 : code, 'au revoir'); } catch { /* fermée */ }
    this.annoncer();
  }

  webSocketError(ws) {
    if (ws) this.passerLaMain(ws);
    this.annoncer();
  }
}
