
/*
 * Arène du Vide : moteur de rendu 3D (WebGL2, sans bibliothèque) -> window.ADV_GL
 * Repris du moteur du Dernier Sas : ciel spatial (étoiles, nébuleuse, trois astres réglables), aucun sol infini,
 * brume uniforme, boîte d'ombre réglable (ambiance({ boite })).
 *
 * REPÈRE
 *   Monde : x vers la droite, y vers le haut, z vers le « nord » du moteur (le jeu passe z → −z) ; mètres.
 *   lacet (radians) : avant = (sin(lacet), 0, cos(lacet)) ; tangage positif = vers le haut.
 *   Un modèle regarde vers +z, pieds à y = 0. Matrices : Float32Array(16), colonnes d'abord.
 *
 * MOTEUR
 *   const moteur = ADV_GL.creer(canvas, { modeles, qualite: 2 });   // null sans WebGL2
 *   moteur.qualite(n) -> niveau en service : 0 = simple (ni ombres, ni HDR, ni détail des matières),
 *                        1 = ombres portées, matières, halo, courbe de film ; 2 = le tout + occlusion ambiante.
 *                        Sans image HDR possible sur l'appareil, le niveau reste 0.
 *   moteur.ombres -> vrai quand le soleil projette des ombres (le jeu allège alors ses taches de contact)
 *   moteur.logiciel -> vrai quand le rendu est calculé par le processeur (pas de carte graphique)
 *   moteur.redimensionner(largeurCss, hauteurCss, dpr)
 *   moteur.modele(nom) -> maillage Kenney { nom, min, max, rayon, triangles } ou null
 *   moteur.geo() -> constructeur de géométrie (voir plus bas)
 *   moteur.ambiance({ cielHaut, cielBas, brume, densiteBrume, soleilDir, soleilCouleur,
 *                     ambianteCiel, ambianteSol, nuit })          // tout est facultatif
 *   moteur.debut({ x, y, z, lacet, tangage, fov, temps, secousse })
 *   moteur.poser(maillage, x, y, z, lacet, echelle, tr, tv, tb, eclat, marche, ampli, emissif, fondu)
 *   moteur.poserMat(maillage, matrice, tr, tv, tb, eclat, marche, ampli, emissif, fondu)
 *   moteur.disque(x, z, rayon, r, v, b, alpha)
 *   moteur.anneau(x, z, rayon, epaisseur, r, v, b, alpha)
 *   moteur.tache(x, z, rayon, r, v, b, alpha, vie)
 *   moteur.particule(x, y, z, vx, vy, vz, vie, taille0, taille1, r, v, b, alpha, gravite, additif)
 *   moteur.traceur(x1, y1, z1, x2, y2, z2, largeur, r, v, b, vie)
 *   moteur.lumiere(x, y, z, r, v, b, rayon)
 *   moteur.vueArme(maillage, matrice, eclat, tr = 1, tv = 1, tb = 1)   (teinte facultative)
 *   moteur.eclairArme(x, y, z, taille, r, v, b, alpha)
 *   moteur.projeter(x, y, z, sortie) -> sortie
 *   moteur.fin()
 *   moteur.stats() -> { instances, appels, particules }
 *   moteur.liberer(maillage), moteur.vider() (particules, traceurs, taches), moteur.detruire()
 *   moteur.perdu -> vrai pendant une perte de contexte ; moteur.mat : outils de matrices
 *   ADV_GL.erreur : message du compilateur si un shader est refusé (creer renvoie alors null)
 *
 *   Précisions
 *   - poser : echelle uniforme ; poserMat pour une échelle par axe.
 *   - eclat (0..1) illumine l'instance (blanche à 1) ; emissif (0..1) lui ajoute sa propre couleur comme lumière ;
 *     fondu < 1 la dissout par tramage (pas de tri, pas de transparence).
 *   - Une instance derrière la caméra est gardée jusqu'à 32 m quand il y a des ombres (elle peut en projeter une).
 *   - marche (radians) et ampli (0..1) n'agissent que sur les maillages animés (geo().patte, etc.).
 *   - disque : bord doux ; anneau : epaisseur en mètres ; tache : contour irrégulier, s'efface en « vie » s.
 *   - particule : taille = diamètre en mètres ; gravite > 0 fait retomber et rebondir sur le sol ;
 *     additif = 1 : lumière (étincelle, feu), 0 : fumée (assombrie par la nuit, mêlée à la brume).
 *   - traceur : 96 au plus ; lumiere : 6 au plus par image, couleur sRGB, rayon en mètres.
 *   - vueArme : 4 au plus par image ; eclairArme : 8 au plus, éclat en étoile dans le repère de la caméra.
 *   - projeter : sortie[2] > 0 devant la caméra (c'est la profondeur en mètres).
 *   - Par image : 700 disques et anneaux, 1 500 halos (lueurs des maillages) ; au-delà, ignorés.
 *   - Les lueurs (geo().lueur) grossissent un peu avec la distance pour rester lisibles dans la brume.
 *   - Un modèle plat posé à y = 0 (plateforme) scintille avec le sol : le poser à y = 0.02.
 *
 * MATRICES (moteur.mat ou ADV_GL.mat) : le premier argument reçoit le résultat (créé s'il est absent)
 *   identite(o), copie(o, a), translation(o, x, y, z), echelle(o, sx, sy, sz),
 *   rotX(o, a) : tangage, a > 0 lève l'avant (+z) ; rotY(o, a) : lacet, a > 0 tourne +z vers +x ;
 *   rotZ(o, a) : roulis, a > 0 penche le haut (+y) vers la droite (+x) ;
 *   trs(o, x, y, z, lacet, sx, sy, sz), mul(o, a, b) : o = a x b (b s'applique d'abord).
 *   Une matrice d'instance ne doit pas être un miroir (déterminant négatif : faces retournées).
 *
 * CONSTRUCTEUR DE GÉOMÉTRIE : const g = moteur.geo(); toutes les méthodes renvoient g sauf maillage()
 *   État : g.couleur(r, v, b) (sRGB 0..1) ; g.emissif(e = 1) (0..1, partie qui brille) ;
 *          g.matiere(nom) : 'peinture' (défaut), 'roche', 'metal', 'chitine', 'chair', 'cristal', 'os', 'beton',
 *                           'coque' (peinture en panneaux rivetés), 'dalle' (métal en panneaux rivetés) ;
 *          g.finesse(k = 1) : multiplie les facettes des formes rondes (cylindre, ellipsoïde, tube) ;
 *          g.lisser(degres = 0) : les faces voisines dont l'angle est sous ce seuil partagent leur normale ;
 *          g.bruit(amplitude = 0) (bosselage aléatoire répétable des sommets, en unités locales)
 *   Repère : g.pousser(), g.depiler(), g.deplacer(x, y, z), g.tournerX(a), g.tournerY(a), g.tournerZ(a)
 *            (mêmes sens que mat.rotX/Y/Z), g.echelle(sx, sy = sx, sz = sx) (négatif permis : miroir),
 *            g.symetrie(fn) : appelle fn(1) puis fn(-1) dans le repère en miroir sur x.
 *   Animation des sommets émis ensuite (pivot, pied, axe : tableaux [x, y, z] du repère courant) :
 *     g.fixe()                                          plus d'animation
 *     g.patte(pivot, pied, phase, balance, lever, freq = 1)
 *         patte de marche : balance d'avant en arrière autour de la verticale du pivot
 *         (angle max « balance »), se lève en avançant (angle max « lever ») ; suit « marche » x freq,
 *         amplitude multipliée par « ampli ». Deux pattes en opposition : phases écartées de PI.
 *     g.balancier(pivot, axe, phase, angle, freq = 1, libre = false, angleY = 0)
 *         oscillation autour de l'axe ; libre = true : suit le temps (toujours animé, « marche »
 *         sert de décalage), sinon suit « marche » x freq et « ampli ».
 *         Sens : autour de +x, +y va vers +z ; autour de +y, +z va vers +x ; autour de +z, +x va vers +y.
 *     g.glissement(axe, phase, distance, freq = 1)      va-et-vient le long de l'axe (marche, ampli)
 *     g.pulsation(pivot, phase, taux, freq = 1)         gonflement autour du pivot, suit le temps
 *   Formes (dans le repère courant, faces orientées vers l'extérieur toutes seules) :
 *     g.boite(lx, ly, lz, fx = 1, fz = 1)               centrée ; face du haut réduite par fx, fz
 *     g.cylindre(r1, r2, h, n = 8)                      axe y, de y = 0 (rayon r1) à y = h (rayon r2)
 *     g.cone(r, h, n = 8), g.pyramide(lx, lz, h)        base à y = 0
 *     g.ellipsoide(rx, ry, rz, n = 8, m = 5, bas = -1, haut = 1)   à facettes, centré ; bas et haut
 *         (sinus de la latitude) le coupent : haut d'un dôme = (… , 0, 1)
 *     g.sphere(r, n = 8, m = 5)
 *     g.prisme(contour, epaisseur)                      polygone [[x, y], …] étiré en z, centré en z
 *     g.tube(points, rayons, n = 5, aplati = 1, ref = null)
 *         suite de tronçons le long de [[x, y, z], …] ; rayons : nombre ou tableau (0 = pointe) ;
 *         aplati < 1 écrase la section (lame) dans la direction ref ([x, y, z])
 *     g.segment(a, b, r1, r2 = r1, n = 5), g.pointe(a, b, r, n = 4)
 *     g.face(points, dedans = null, deuxFaces = false)  polygone plan ; dedans : point situé derrière
 *     g.libre(points, triangles, couleurs = null)       surface quelconque [[x, y, z], …], [[a, b, c], …],
 *         normale de chaque triangle (b − a) × (c − a) vers l'extérieur ; normales lissées, couleur par point
 *   Halo : g.lueur(x, y, z, taille, r, v, b, alpha = 0.5) : lueur douce dessinée à chaque instance
 *   Fin : g.triangles() -> nombre ; g.maillage() -> maillage { min, max, rayon, triangles, anime }
 *
 * Aucune ressource externe, aucun texte dessiné.
 */
(function () {
  'use strict';

  const MAX_PARTICULES = 3000;
  const SOL_PART = -1e9;     // pas de sol : les débris tombent dans le vide
  const MAX_TACHES = 300;
  const MAX_TRACEURS = 96;
  const MAX_LUMIERES = 6;
  const MAX_HALOS = 1500;
  const MAX_DECALQUES = 700;
  const MAX_ARMES = 4;
  const MAX_ECLAIRS = 8;
  const NI = 20;            // flottants par instance de maillage
  const NP = 11;            // flottants par particule ou halo envoyé à la carte
  const ND = 9;             // flottants par décalque du sol
  const NT = 11;            // flottants par traceur envoyé
  const PROCHE = 0.1, LOIN = 1500;
  const FOV_ARME = 55;

  // ------------------------------------------------------------------ matrices
  const mat = {
    identite(o) { o = o || new Float32Array(16); o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
    copie(o, a) { o = o || new Float32Array(16); o.set(a); return o; },
    translation(o, x, y, z) { o = mat.identite(o); o[12] = x; o[13] = y; o[14] = z; return o; },
    echelle(o, sx, sy, sz) {
      o = mat.identite(o); o[0] = sx; o[5] = sy === undefined ? sx : sy; o[10] = sz === undefined ? sx : sz; return o;
    },
    rotX(o, a) { o = mat.identite(o); const c = Math.cos(a), s = Math.sin(a); o[5] = c; o[6] = -s; o[9] = s; o[10] = c; return o; },
    rotY(o, a) { o = mat.identite(o); const c = Math.cos(a), s = Math.sin(a); o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o; },
    rotZ(o, a) { o = mat.identite(o); const c = Math.cos(a), s = Math.sin(a); o[0] = c; o[1] = -s; o[4] = s; o[5] = c; return o; },
    trs(o, x, y, z, lacet, sx, sy, sz) {
      o = mat.identite(o);
      if (sx === undefined) sx = 1;
      if (sy === undefined) sy = sx;
      if (sz === undefined) sz = sx;
      const c = Math.cos(lacet || 0), s = Math.sin(lacet || 0);
      o[0] = c * sx; o[2] = -s * sx; o[5] = sy; o[8] = s * sz; o[10] = c * sz;
      o[12] = x; o[13] = y; o[14] = z;
      return o;
    },
    mul(o, a, b) {
      o = o || new Float32Array(16);
      const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7];
      const a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11], a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        T16[c * 4] = a0 * b0 + a4 * b1 + a8 * b2 + a12 * b3;
        T16[c * 4 + 1] = a1 * b0 + a5 * b1 + a9 * b2 + a13 * b3;
        T16[c * 4 + 2] = a2 * b0 + a6 * b1 + a10 * b2 + a14 * b3;
        T16[c * 4 + 3] = a3 * b0 + a7 * b1 + a11 * b2 + a15 * b3;
      }
      o.set(T16);
      return o;
    },
  };
  const T16 = new Float32Array(16);

  function perspective(o, fovDeg, aspect, proche, loin) {
    const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
    o.fill(0);
    o[0] = f / aspect; o[5] = f; o[10] = (loin + proche) / (proche - loin); o[11] = -1;
    o[14] = (2 * loin * proche) / (proche - loin);
    return o;
  }

  const lin = (c) => Math.pow(Math.max(c, 0), 2.2);
  // Même courbe que la fonction « sortie » des shaders (pour les couleurs calculées ici).
  function versEcran(c) {
    c = Math.max(c, 0);
    const x = Math.max(c - 0.6, 0);
    c = Math.min(c, 0.6) + 0.4 * (1 - Math.exp(-x * 2.5));
    return Math.pow(c, 0.4545);
  }

  // ------------------------------------------------------------------ shaders
  // Morceau commun aux shaders de la scène : réglages, courbe d'écran, ombre du soleil, brume, reflet du ciel.
  // uRegl : x = 1 quand le shader applique lui-même la courbe d'écran (qualité 0, sans rendu HDR),
  //         y = ombres portées (0 non, 1 douces à 4 lectures, 2 douces à 9 lectures),
  //         z = détail des matières (0 ou 1), w = pas de la carte d'ombre (1 / taille).
  const GL_COMMUN = `
precision highp float;
precision highp sampler2DShadow;
uniform vec3 uCam;
uniform float uTemps;
uniform vec3 uSoleilDir, uSoleilCoul, uSoleilCiel, uAmbCiel, uAmbSol, uContre, uCielHaut, uCielBas;
uniform vec4 uBrume;
uniform vec4 uRegl;
uniform sampler2DShadow uOmbre;
uniform mat4 uOmbreVP;
vec3 sortie(vec3 c, vec2 px) {
  c = max(c, 0.0);
  if (uRegl.x > 0.5) {
    vec3 x = max(c - 0.6, 0.0);
    c = min(c, 0.6) + 0.4 * (1.0 - exp(-x * 2.5));
    c = pow(c, vec3(0.4545));
    float t = fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
    c += (t - 0.5) / 255.0;
  }
  return c;
}
float ombre(vec3 p, vec3 n) {
  if (uRegl.y < 0.5) return 1.0;
  float ndl = clamp(dot(n, uSoleilDir), 0.0, 1.0);
  vec4 q = uOmbreVP * vec4(p + n * (0.035 + 0.10 * (1.0 - ndl)), 1.0);
  vec3 s = q.xyz * 0.5 + 0.5;
  if (s.x <= 0.002 || s.x >= 0.998 || s.y <= 0.002 || s.y >= 0.998 || s.z >= 1.0 || s.z <= 0.0) return 1.0;
  s.z -= 0.0006;
  float t = uRegl.w, o;
  if (uRegl.y > 1.5) {
    o = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) o += texture(uOmbre, vec3(s.xy + vec2(float(i), float(j)) * t * 1.25, s.z));
    o /= 9.0;
  } else {
    o = texture(uOmbre, vec3(s.xy + vec2(-0.6, -0.6) * t, s.z)) + texture(uOmbre, vec3(s.xy + vec2(0.6, -0.6) * t, s.z))
      + texture(uOmbre, vec3(s.xy + vec2(-0.6, 0.6) * t, s.z)) + texture(uOmbre, vec3(s.xy + vec2(0.6, 0.6) * t, s.z));
    o *= 0.25;
  }
  return o;
}
// Brume : plus dense près du sol, éclairée par le soleil quand on regarde vers lui.
vec3 couleurBrume(vec3 dir) {
  float sd = max(dot(dir, uSoleilDir), 0.0);
  float s2 = sd * sd, s8 = s2 * s2 * s2 * s2;
  return uBrume.rgb + uSoleilCiel * (s8 * 0.22 + s2 * 0.05);
}
float quantiteBrume(vec3 dir, float dist) {
  return 1.0 - exp(-dist * uBrume.w);
}
vec3 brume(vec3 c, vec3 p) {
  vec3 v = p - uCam;
  float d = length(v);
  v /= max(d, 0.0001);
  return mix(c, couleurBrume(v), quantiteBrume(v, d));
}
// Ce que l'on verrait dans la direction r : l'espace et l'étoile ; plus flou quand rug grandit.
vec3 reflet(vec3 r, float rug) {
  vec3 c = mix(uAmbSol, uAmbCiel, r.y * 0.5 + 0.5) * 0.55;
  float sd = max(dot(r, uSoleilDir), 0.0);
  c += uSoleilCiel * (pow(sd, mix(48.0, 3.0, rug)) * mix(1.6, 0.25, rug));
  return c;
}`;

  const GL_LUMIERES = `
uniform int uNbLum;
uniform vec4 uLum[${MAX_LUMIERES}];
uniform vec3 uLumCoul[${MAX_LUMIERES}];
// Lumières ponctuelles : renvoie la part diffuse ; « brill » (exposant) et « spec » pour le reflet.
vec3 lumieres(vec3 p, vec3 n, vec3 vue, float brill, out vec3 spec) {
  vec3 s = vec3(0.0);
  spec = vec3(0.0);
  for (int i = 0; i < uNbLum; i++) {
    vec3 l = uLum[i].xyz - p;
    float d2 = dot(l, l);
    float a = max(1.0 - d2 * uLum[i].w, 0.0);
    a *= a;
    l *= inversesqrt(d2 + 0.0001);
    float ndl = dot(n, l);
    s += uLumCoul[i] * (a * max(ndl * 0.75 + 0.25, 0.0));
    if (brill > 0.0) {
      float ndh = max(dot(n, normalize(l + vue)), 0.0);
      spec += uLumCoul[i] * (a * max(ndl, 0.0) * min(pow(ndh, brill) * (brill + 2.0) * 0.125, 3.0) * 0.35);
    }
  }
  return s;
}`;

  // Matières (4 bits de poids fort de l'octet « animation » de chaque sommet) :
  // 0 peinture et plastique, 1 roche, 2 métal, 3 chitine, 4 chair et membranes, 5 cristal, 6 os et corne, 7 béton,
  // 8 coque peinte en panneaux, 9 dalles de métal (les deux dernières : décor des arènes, repère de l'objet en mètres).
  const VS_MAILLAGE = `
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNorm;
layout(location=2) in vec4 aCoul;
#ifdef ANIME
layout(location=3) in vec3 aPivot;
layout(location=4) in vec4 aAxe;
layout(location=5) in vec4 aAnim;
#endif
layout(location=6) in vec4 iM0;
layout(location=7) in vec4 iM1;
layout(location=8) in vec4 iM2;
layout(location=9) in vec4 iTeinte;
layout(location=10) in vec4 iParam;
uniform mat4 uVP;
uniform float uTemps;
#ifndef PROFONDEUR
out vec3 vAlb;
out vec3 vPos;
out vec3 vN;
out vec3 vLoc;
out vec3 vNL;
out vec4 vPar;
flat out float vMat;
#endif
#ifdef ANIME
vec3 tourner(vec3 v, vec3 k, float a) {
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * (dot(k, v) * (1.0 - c));
}
#endif
void main() {
  vec3 p = aPos;
  vec3 n = aNorm.xyz;
  int octet = int(aCoul.a * 255.0 + 0.5);
#ifdef ANIME
  int mode = octet & 15;
  if (mode != 0) {
    float marche = iParam.x, ampli = iParam.y;
    vec3 r = p - aPivot;
    if (mode == 1) {
      float t = aAnim.w * marche + aAnim.x;
      float ay = aAnim.y * sin(t) * ampli;
      float al = aAnim.z * max(cos(t), 0.0) * ampli;
      vec3 haut = vec3(0.0, 1.0, 0.0);
      vec3 k = tourner(aAxe.xyz, haut, ay);
      r = tourner(tourner(r, haut, ay), k, al);
      n = tourner(tourner(n, haut, ay), k, al);
    } else if (mode == 2 || mode == 5) {
      float t = mode == 2 ? aAnim.w * marche + aAnim.x : aAnim.w * uTemps + aAnim.x + marche;
      float a = sin(t) * (mode == 2 ? ampli : 1.0);
      r = tourner(r, aAxe.xyz, aAnim.z * a);
      n = tourner(n, aAxe.xyz, aAnim.z * a);
      if (aAnim.y != 0.0) {
        r = tourner(r, vec3(0.0, 1.0, 0.0), aAnim.y * a);
        n = tourner(n, vec3(0.0, 1.0, 0.0), aAnim.y * a);
      }
    } else if (mode == 3) {
      r += aAxe.xyz * (aAnim.z * sin(aAnim.w * marche + aAnim.x) * ampli);
    } else {
      r *= 1.0 + aAnim.z * sin(aAnim.w * uTemps + aAnim.x + marche);
    }
    p = aPivot + r;
  }
#endif
  vec4 p4 = vec4(p, 1.0);
  vec3 pm = vec3(dot(iM0, p4), dot(iM1, p4), dot(iM2, p4));
  gl_Position = uVP * vec4(pm, 1.0);
#ifdef PROFONDEUR
  if (iParam.w < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#else
  vN = vec3(dot(iM0.xyz, n), dot(iM1.xyz, n), dot(iM2.xyz, n));
  vAlb = pow(aCoul.rgb, vec3(2.2)) * iTeinte.rgb;
  vPos = pm;
  // repère de l'objet, en mètres : le détail des matières reste collé à l'objet qui bouge
  vec3 ech = vec3(length(vec3(iM0.x, iM1.x, iM2.x)), length(vec3(iM0.y, iM1.y, iM2.y)), length(vec3(iM0.z, iM1.z, iM2.z)));
  vLoc = aPos * ech;
  vNL = aNorm.xyz;
  vPar = vec4(iTeinte.a, iParam.z, iParam.w, aNorm.w);
  vMat = float(octet >> 4);
#endif
}`;

  const FS_PROFONDEUR = `
precision highp float;
void main() {}`;

  const FS_MAILLAGE = `
${GL_COMMUN}
in vec3 vAlb;
in vec3 vPos;
in vec3 vN;
in vec3 vLoc;
in vec3 vNL;
in vec4 vPar;
flat in float vMat;
uniform sampler2D uBruit;
out vec4 oCoul;
${GL_LUMIERES}
// Panneaux (matières 8 et 9) : sol et plafonds en carrés de 1,6 m, parois en plaques de 2,4 × 1,2 m.
// x : creux du joint, y : teinte propre au panneau (-1..1), z : rivet, w : liseré clair au bord du panneau.
vec4 panneaux(vec3 loc, vec3 nl, float dist) {
  vec3 a = abs(nl);
  vec2 taille = vec2(2.4, 1.2), uv;
  float axe = 3.0;
  if (a.y >= a.x && a.y >= a.z) { taille = vec2(1.6); uv = loc.xz; axe = 1.0; }
  else if (a.x >= a.z) { uv = loc.zy; axe = 2.0; }
  else uv = loc.xy;
  vec2 g = uv / taille, id = floor(g), fr = fract(g);
  vec2 bord2 = min(fr, 1.0 - fr) * taille;
  float bord = min(bord2.x, bord2.y);
  float aa = max(fwidth(bord), 0.001) * 1.5;
  float joint = 1.0 - smoothstep(0.012, 0.012 + aa, bord);
  float lisere = 1.0 - smoothstep(0.034, 0.034 + aa, bord) - joint;
  float h = fract(sin(dot(id + vec2(axe * 17.0, axe * 5.0), vec2(12.9898, 78.233))) * 43758.5453);
  float rivet = 1.0 - smoothstep(0.02, 0.02 + aa, length(bord2 - vec2(0.1)));
  float loin = 1.0 - smoothstep(22.0, 55.0, dist);
  return vec4(joint * (1.0 - smoothstep(45.0, 110.0, dist)), h * 2.0 - 1.0, rivet * loin, lisere * loin);
}
void main() {
  if (vPar.z < 0.999) {
    float t = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17.0, vec2(0.06711056, 0.00583715))));
    if (t >= vPar.z) discard;
  }
  vec3 ng = normalize(vN);
  vec3 n = ng;
  vec3 vue = uCam - vPos;
  float dist = length(vue);
  vue /= max(dist, 0.0001);
  int mat = int(vMat + 0.5);
  float e = vPar.w;
  vec3 alb = vAlb * 0.88;

  // --- la matière : rugosité, reflet de face (f0), part métallique, diffusion sous la surface, relief
  float rug = 0.6, f0 = 0.04, metal = 0.0, sous = 0.0;
  if (mat == 1) { rug = 0.95; f0 = 0.02; }
  else if (mat == 2) { rug = 0.42; metal = 0.6; f0 = 0.3; }
  else if (mat == 3) { rug = 0.30; f0 = 0.07; sous = 0.25; }
  else if (mat == 4) { rug = 0.22; f0 = 0.05; sous = 0.55; }
  else if (mat == 5) { rug = 0.08; f0 = 0.14; sous = 0.35; }
  else if (mat == 6) { rug = 0.42; f0 = 0.05; sous = 0.15; }
  else if (mat == 7) { rug = 0.9; f0 = 0.03; }
  else if (mat == 8) { rug = 0.55; f0 = 0.05; }
  else if (mat == 9) { rug = 0.38; metal = 0.6; f0 = 0.3; }

#ifndef SIMPLE
  if (uRegl.z > 0.5 && e < 0.9) {
    // Trois lectures du bruit (une par axe de l'objet), mêlées selon l'orientation de la face.
    vec3 w = abs(vNL);
    w *= w; w *= w;
    w /= w.x + w.y + w.z + 0.0001;
    float fin = mat == 1 || mat == 7 ? 0.21 : mat == 3 || mat == 4 || mat == 6 ? 1.9 : 0.75;
    vec3 q = vLoc * fin;
    vec4 tx = texture(uBruit, q.zy + vec2(0.31, 0.17));
    vec4 ty = texture(uBruit, q.xz + vec2(0.63, 0.49));
    vec4 tz = texture(uBruit, q.xy + vec2(0.11, 0.83));
    vec4 d = tx * w.x + ty * w.y + tz * w.z;
    vec3 pente = w.x * vec3(0.0, tx.b - 0.5, tx.g - 0.5) + w.y * vec3(ty.g - 0.5, 0.0, ty.b - 0.5) + w.z * vec3(tz.g - 0.5, tz.b - 0.5, 0.0);
    float pres = 1.0 - smoothstep(20.0, 60.0, dist);
    float relief = 0.25;
    if (mat == 1) {
      // roche : grandes plages, strates couchées, fissures, grain
      vec3 q2 = vLoc * 0.045;
      vec4 lx = texture(uBruit, q2.zy), ly = texture(uBruit, q2.xz), lz = texture(uBruit, q2.xy);
      float large = lx.r * w.x + ly.r * w.y + lz.r * w.z;
      // relief à grande échelle, encore visible de loin
      vec3 penteL = w.x * vec3(0.0, lx.b - 0.5, lx.g - 0.5) + w.y * vec3(ly.g - 0.5, 0.0, ly.b - 0.5) + w.z * vec3(lz.g - 0.5, lz.b - 0.5, 0.0);
      n = normalize(n - penteL * (2.2 * (1.0 - smoothstep(90.0, 220.0, dist))));
      float strate = sin(vPos.y * 2.3 + large * 9.0 + d.r * 2.5) * 0.5 + 0.5;
      strate = smoothstep(0.25, 0.75, strate) * (1.0 - w.y);
      alb *= 0.62 + 0.55 * large + 0.22 * (d.r - 0.5);
      alb = mix(alb, alb * vec3(0.62, 0.52, 0.50), strate * 0.55);
      alb = mix(alb, alb * vec3(1.22, 1.05, 0.86), smoothstep(0.62, 0.9, large) * 0.5);
      float fiss = (1.0 - smoothstep(0.0, 0.07, d.a)) * pres;
      alb *= 1.0 - 0.55 * fiss;
      // faces tournées vers le haut un peu plus claires (givre de l'espace)
      alb = mix(alb, alb * 1.18, smoothstep(0.55, 0.95, ng.y) * 0.4);
      relief = 1.5 + 2.0 * fiss;
      pente.y += (strate - 0.5) * 0.12;
    } else if (mat == 2 || mat == 9) {
      // métal : usure, rayures plus mates, salissures
      float use = smoothstep(0.45, 0.8, d.r);
      alb *= 0.46 + 0.18 * d.r;
      rug = clamp(rug + 0.10 * use - 0.06 * (1.0 - smoothstep(0.0, 0.08, d.a)), 0.12, 1.0);
      alb = mix(alb, alb * vec3(0.55, 0.42, 0.36), (1.0 - smoothstep(0.0, 0.05, d.a)) * 0.25 * pres);
      relief = 0.35;
      if (mat == 9) {
        // dalles : métal plus égal (le panneau porte la variation), à peine bosselé, rayures fines
        alb = vAlb * 0.88 * (0.56 + 0.08 * d.r);
        relief = 0.05;
        rug = clamp(0.36 + 0.06 * (d.r - 0.5) + 0.12 * (1.0 - smoothstep(0.0, 0.06, d.a)), 0.15, 1.0);
      }
    } else if (mat == 3) {
      // chitine : mouchetures sombres, sillons luisants
      float tache = smoothstep(0.55, 0.8, d.r);
      alb *= 0.72 + 0.5 * d.r;
      alb = mix(alb, alb * 0.45, tache * 0.6);
      rug = clamp(rug + 0.25 * tache, 0.1, 1.0);
      float sillon = 1.0 - smoothstep(0.0, 0.09, d.a);
      alb *= 1.0 - 0.45 * sillon * pres;
      relief = 0.9 + 1.2 * sillon;
    } else if (mat == 4) {
      // chair : veines plus sombres, surface humide et bosselée
      float veine = 1.0 - smoothstep(0.0, 0.10, d.a);
      alb *= 0.85 + 0.3 * d.r;
      alb = mix(alb, alb * vec3(0.55, 0.30, 0.42), veine * 0.6 * pres);
      relief = 0.8;
    } else if (mat == 5) {
      alb *= 0.85 + 0.3 * d.r;
      relief = 0.15;
    } else if (mat == 6) {
      float strie = 1.0 - smoothstep(0.0, 0.12, d.a);
      alb *= 0.82 + 0.3 * d.r;
      alb = mix(alb, alb * vec3(0.6, 0.5, 0.4), strie * 0.5 * pres);
      relief = 0.5;
    } else if (mat == 7) {
      // béton : taches, coulures, éclats
      vec3 q2 = vLoc * 0.05;
      float large = texture(uBruit, q2.zy).r * w.x + texture(uBruit, q2.xz).r * w.y + texture(uBruit, q2.xy).r * w.z;
      alb *= 0.70 + 0.35 * large + 0.2 * (d.r - 0.5);
      float fiss = (1.0 - smoothstep(0.0, 0.045, d.a)) * pres;
      alb *= 1.0 - 0.5 * fiss;
      relief = 0.9 + 1.5 * fiss;
    } else {
      // peinture : grain léger, éclats
      alb *= 0.93 + 0.14 * d.r;
      rug = clamp(rug + 0.3 * (d.r - 0.5), 0.2, 1.0);
      float eclat = (1.0 - smoothstep(0.0, 0.03, d.a)) * smoothstep(0.6, 0.8, d.r) * pres;
      alb = mix(alb, alb * 0.6, eclat * 0.6);
      relief = 0.2;
    }
    n = normalize(n - pente * (relief * pres));
  }
#endif
  float creux = 0.0;
  if (mat >= 8 && e < 0.5) {
    vec4 pn = panneaux(vLoc, vNL, dist);
    alb *= 1.0 + 0.1 * pn.y;
    alb = mix(alb, alb * 1.32 + vec3(0.012), pn.w * 0.4);
    alb = mix(alb, alb * 0.5, pn.z * 0.7);
    rug = mix(rug, 0.22, pn.z);
    alb *= 1.0 - 0.7 * pn.x;
    creux = pn.x;
  }

  // --- la lumière
  float ndv = max(dot(n, vue), 0.0);
  float ndl = dot(n, uSoleilDir);
  float om = ombre(vPos, ng);
  float dif = mix(max(ndl, 0.0), max((ndl + 0.45) / 1.45, 0.0), sous);
  float occ = 1.0;
  vec3 ciel = mix(uAmbSol, uAmbCiel, n.y * 0.5 + 0.5);
  occ -= 0.6 * creux;
  vec3 lum = uSoleilCoul * (dif * om * (1.0 - 0.5 * creux)) + ciel * occ;
  float rasant = 1.0 - ndv;
  lum += uContre * (rasant * rasant * 1.1 * occ);
  // lumière qui traverse les membranes et les cristaux, à contre-jour
  if (sous > 0.0) lum += uSoleilCoul * (sous * 0.35 * pow(max(dot(-vue, uSoleilDir), 0.0), 3.0) * (0.3 + 0.7 * om));

#ifdef SIMPLE
  // qualité 0 : ni reflets ni détail ; le métal garde un peu de lumière diffuse pour ne pas noircir
  metal *= 0.4;
  float brill = 0.0;
  vec3 spec = vec3(0.0), fres = vec3(0.0);
#else
  float a2 = rug * rug;
  float brill = clamp(2.0 / (a2 * a2 + 0.0002) - 2.0, 1.0, 2000.0);
  vec3 F0 = mix(vec3(f0), alb * 0.8, metal);
  vec3 h = normalize(uSoleilDir + vue);
  float ndh = max(dot(n, h), 0.0);
  vec3 fres = F0 + (1.0 - F0) * pow(max(1.0 - dot(h, vue), 0.0), 5.0);
  vec3 spec = uSoleilCoul * fres * (om * max(ndl, 0.0) * min(pow(ndh, brill) * (brill + 2.0) * 0.125, 40.0));
  vec3 fenv = F0 + (max(vec3(1.0 - rug), F0) - F0) * pow(rasant, 5.0);
  spec += reflet(reflect(-vue, n), rug) * fenv * (occ * (0.45 + 0.55 * om));
#endif

  vec3 specL = vec3(0.0), difL = vec3(0.0);
  if (uNbLum > 0) {
    difL = lumieres(vPos, n, vue, brill, specL);
    // tout près d'une lumière forte (bouche du canon), on garde la couleur au lieu de tout blanchir
    difL *= 1.0 / (1.0 + max(difL.r, max(difL.g, difL.b)) * 0.45);
    specL *= 1.0 / (1.0 + max(specL.r, max(specL.g, specL.b)) * 1.2);
    spec += specL * fres;
  }

  vec3 c = alb * (1.0 - metal) * (lum + difL) * (1.0 - e) + spec * (1.0 - e);
#ifdef ANIME
  // contour éclairé des pilotes et des drapeaux : leur silhouette se détache du décor, même sombre
  c += vAlb * (rasant * rasant * rasant * 0.95 * (1.0 - e));
#endif
  // parties lumineuses : plus fortes en HDR, pour que leur halo déborde
  float gain = mix(2.6, 1.0, uRegl.x);
  c += vAlb * ((e * (0.5 + 1.15 * ndv) + vPar.y * 1.3) * gain);
  // éclat (coup reçu, tir) : la surface s'illumine, et ne blanchit tout à fait que pour un éclat entier
  float ec = vPar.x;
  if (uRegl.x > 0.5) c = mix(c, vec3(1.6), ec);
  else c = mix(c * (1.0 + 3.0 * ec), vec3(1.5), ec * ec * ec);
  c = mix(c, couleurBrume(-vue), quantiteBrume(-vue, dist) * (1.0 - 0.55 * e));
  oCoul = vec4(sortie(c, gl_FragCoord.xy), 1.0);
}`;

  const VS_SOL = `
precision highp float;
layout(location=0) in vec2 aCoin;
uniform mat4 uVP;
uniform vec3 uCam;
out vec3 vPos;
void main() {
  vec3 p = vec3(uCam.x + aCoin.x, 0.0, uCam.z + aCoin.y);
  vPos = p;
  gl_Position = uVP * vec4(p, 1.0);
}`;

  const FS_SOL = `
${GL_COMMUN}
in vec3 vPos;
uniform sampler2D uBruit;
out vec4 oCoul;
${GL_LUMIERES}
void main() {
  vec2 p = vPos.xz;
  vec3 vue = uCam - vPos;
  float dist = length(vue);
  vue /= max(dist, 0.0001);
  // Quatre lectures de la même texture de bruit, à des échelles et des angles sans rapport simple.
  vec4 A = texture(uBruit, p * 0.0173 + vec2(0.37, 0.11));
  vec2 pb = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8);
  vec4 B = texture(uBruit, pb * 0.083 + vec2(0.71, 0.29));
  vec2 pc = vec2(p.x * 0.28 + p.y * 0.96, -p.x * 0.96 + p.y * 0.28);
  vec4 C = texture(uBruit, pc * 0.37);
  vec2 pd = vec2(p.x * -0.6 + p.y * 0.8, -p.x * 0.8 - p.y * 0.6);
  vec4 D = texture(uBruit, pd * 1.31 + vec2(0.13, 0.57));

  vec3 rouille = vec3(0.215, 0.074, 0.034);
  vec3 orange = vec3(0.345, 0.135, 0.052);
  vec3 sable = vec3(0.560, 0.300, 0.150);
  vec3 sombre = vec3(0.060, 0.020, 0.014);

  float ton = A.r * 0.62 + B.r * 0.38;
  vec3 c = mix(rouille, orange, smoothstep(0.25, 0.75, ton));
  float plaques = smoothstep(0.52, 0.70, A.r * 0.5 + B.r * 0.5) * (0.55 + 0.45 * smoothstep(0.05, 0.25, B.a));
  c = mix(c, sable, plaques * 0.55);
  float veines = (1.0 - smoothstep(0.0, 0.15, B.a)) * (1.0 - 0.6 * plaques) * smoothstep(0.3, 0.55, A.r) * 0.3;
  float coulees = (1.0 - smoothstep(0.0, 0.06, A.a)) * 0.25;
  float pres = 1.0 - smoothstep(7.0, 22.0, dist);
  float fines = (1.0 - smoothstep(0.015, 0.085, C.a)) * (0.22 + 0.45 * plaques) * pres;
  c = mix(c, sombre, max(max(veines, coulees), fines));
  c *= 0.92 + 0.16 * C.r;
  float cailloux = smoothstep(0.80, 0.86, D.r) * pres;
  c = mix(c, c * 0.55, cailloux * 0.6);
  c *= 0.95 + 0.10 * D.r;

  // Relief : pentes rangées dans les canaux vert et bleu, ramenées dans le repère du monde.
  vec2 ga = A.gb - 0.5, gb = B.gb - 0.5, gc = C.gb - 0.5, gd = D.gb - 0.5;
  vec2 pente = ga * 0.12;
  pente += vec2(gb.x * 0.8 + gb.y * 0.6, -gb.x * 0.6 + gb.y * 0.8) * 0.3;
  pente += vec2(gc.x * 0.28 - gc.y * 0.96, gc.x * 0.96 + gc.y * 0.28) * 0.8;
  pente += vec2(gd.x * -0.6 - gd.y * 0.8, gd.x * 0.8 - gd.y * 0.6) * (0.5 + 2.0 * cailloux);
  vec3 n = normalize(vec3(-pente.x * 1.5, 1.0, -pente.y * 1.5));

  // moitié relief, moitié sol plat : le soleil rasant ne doit pas noircir chaque creux
  float om = ombre(vPos, vec3(0.0, 1.0, 0.0));
  float ecl = max(mix(uSoleilDir.y, dot(n, uSoleilDir), 0.5), 0.0);
  vec3 lum = uSoleilCoul * (ecl * 1.5 * om) + mix(uAmbSol, uAmbCiel, 0.85) * (0.9 + 0.1 * om);
  vec3 alb = c;
  c *= lum;
  // reflet rasant du soleil et du ciel sur les plaques de sable durci
  vec3 specL;
#ifdef SIMPLE
  if (uNbLum > 0) c += alb * lumieres(vPos, n, vue, 0.0, specL) * 3.0;
#else
  float rasant = 1.0 - max(dot(n, vue), 0.0);
  float r2 = rasant * rasant;
  vec3 h = normalize(uSoleilDir + vue);
  c += uSoleilCoul * (om * pow(max(dot(n, h), 0.0), 40.0) * (0.10 + 0.5 * plaques) * max(dot(n, uSoleilDir), 0.0));
  c += reflet(reflect(-vue, n), 0.7) * (r2 * r2 * rasant * (0.10 + 0.25 * plaques));
  if (uNbLum > 0) {
    vec3 difL = lumieres(vPos, n, vue, 24.0, specL);
    c += alb * difL * 3.0 + specL * (0.05 + 0.25 * plaques);
  }
#endif
  c = mix(c, couleurBrume(-vue), quantiteBrume(-vue, dist));
  oCoul = vec4(sortie(c, gl_FragCoord.xy), 1.0);
}`;

  const VS_CIEL = `
precision highp float;
layout(location=0) in vec2 aCoin;
uniform vec3 uAvant, uDroite, uHaut;
out vec3 vDir;
void main() {
  vDir = uAvant + uDroite * aCoin.x + uHaut * aCoin.y;
  gl_Position = vec4(aCoin, 1.0, 1.0);
}`;

  const FS_CIEL = `
${GL_COMMUN}
in vec3 vDir;
uniform vec3 uMont;        // couleur A de la nébuleuse (linéaire)
uniform vec3 uNeb2;        // couleur B de la nébuleuse
uniform vec3 uNebDir;      // axe de la bande lumineuse (perpendiculaire à son plan)
uniform float uNuit;       // force de la nébuleuse
uniform vec4 uAstreP[3];   // direction (unité) et rayon apparent (0 : pas d'astre)
uniform vec3 uAstreR[3];
uniform vec3 uAstreU[3];
uniform vec3 uAstreS[3];
uniform vec4 uAstreC[3];   // couleur principale (linéaire) et sorte : 0 géante à bandes, 1 lune, 2 géante à anneaux
uniform vec3 uAstreD[3];   // couleur secondaire
out vec4 oCoul;
float h11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
vec4 h43(vec3 p) {
  vec4 q = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}
float h21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float bruit2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float bruit3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h43(i).x, h43(i + vec3(1.0, 0.0, 0.0)).x, f.x), mix(h43(i + vec3(0.0, 1.0, 0.0)).x, h43(i + vec3(1.0, 1.0, 0.0)).x, f.x), f.y),
             mix(mix(h43(i + vec3(0.0, 0.0, 1.0)).x, h43(i + vec3(1.0, 0.0, 1.0)).x, f.x), mix(h43(i + vec3(0.0, 1.0, 1.0)).x, h43(i + vec3(1.0, 1.0, 1.0)).x, f.x), f.y), f.z);
}
void main() {
  vec3 d = normalize(vDir);
  float pix = length(fwidth(d)) + 0.00001;
  float hdr = 1.0 - uRegl.x;

  // Fond : noir bleuté, un peu plus clair dans la bande lumineuse.
  float bande = 1.0 - abs(dot(d, uNebDir));
  float b3 = bande * bande * bande;
  vec3 c = mix(uCielHaut, uCielBas, b3);

  // Nébuleuse : deux couleurs mêlées, découpée par des nuages de poussière sombre.
#ifdef SIMPLE
  float n1 = 0.55 + 0.1 * sin(d.x * 3.0 + d.y * 2.0), n2 = 0.5 + 0.2 * sin(d.z * 4.0 - d.y * 3.0);
#else
  vec3 q = d * 2.3;
  float n1 = bruit3(q) * 0.5 + bruit3(q * 2.1 + 3.1) * 0.27 + bruit3(q * 4.3 + 7.7) * 0.15 + bruit3(q * 8.9 + 1.3) * 0.08;
  float n2 = bruit3(q * 1.3 + 11.0) * 0.6 + bruit3(q * 3.7 + 5.0) * 0.4;
#endif
  float voile = smoothstep(0.40, 0.86, n1) * (0.2 + 0.8 * bande * bande);
  vec3 neb = mix(uMont, uNeb2, smoothstep(0.32, 0.68, n2));
  c += neb * (voile * uNuit);
  c *= 1.0 - 0.6 * smoothstep(0.56, 0.80, n2) * voile;
  vec3 fond = c;

  // Étoiles : une grille de petites étoiles nombreuses, une de grosses étoiles rares, plus denses dans la bande.
  for (int k = 0; k < 2; k++) {
    float ech = k == 0 ? 150.0 : 62.0;
    vec3 p = d * ech;
    vec4 r = h43(floor(p) + float(k) * 17.0);
    float seuil = (k == 0 ? 0.78 : 0.94) - 0.12 * bande;
    float b = max(r.w - seuil, 0.0) / (1.0 - seuil);
    float dist = length(fract(p) - (0.25 + 0.5 * r.xyz));
    float s = (1.0 - smoothstep(0.0, (k == 0 ? 0.085 : 0.12) + 0.10 * b, dist)) * b;
    s *= 0.75 + 0.25 * sin(uTemps * (1.3 + r.x * 3.0) + r.y * 40.0);
    c += mix(vec3(0.70, 0.80, 1.0), vec3(1.0, 0.80, 0.60), r.z) * (s * (k == 0 ? 1.1 : 2.4) * (1.0 + hdr * 0.9));
  }

  // Astres : géantes à bandes (avec ou sans anneaux) et lunes, éclairés par l'étoile.
  for (int i = 0; i < 3; i++) {
    float rr = uAstreP[i].w;
    if (rr <= 0.0) continue;
    vec3 P = uAstreP[i].xyz;
    float dz = dot(d, P);
    if (dz < 0.12) continue;
    vec2 qa = vec2(dot(d, uAstreR[i]), dot(d, uAstreU[i])) / (dz * rr);
    float q2 = dot(qa, qa);
    float bord = pix / rr * 1.5;
    vec3 S = uAstreS[i];
    int sorte = int(uAstreC[i].w + 0.5);
    vec3 C1 = uAstreC[i].rgb, C2 = uAstreD[i];
    float rq = sqrt(q2);
    float disque = 1.0 - smoothstep(1.0 - bord, 1.0 + bord, rq);
    // fine atmosphère autour du disque, du côté éclairé
    if (sorte != 1 && rq > 0.98 && rq < 1.12) {
      vec2 dirq = qa / max(rq, 0.0001);
      float cote = smoothstep(-0.3, 0.6, dot(vec3(dirq, 0.0), S));
      c += C2 * ((1.0 - smoothstep(1.0, 1.12, rq)) * cote * 0.35);
    }
    if (disque > 0.0) {
      float z = sqrt(max(1.0 - q2, 0.0));
      vec3 n = vec3(qa, z);
      float jour = smoothstep(-0.12, 0.32, dot(n, S)) * (0.55 + 0.45 * z);
      vec3 teinte;
      if (sorte == 1) {
        vec2 uvl = qa * 2.6 + float(i) * 7.0;
#ifdef SIMPLE
        float mer = 0.5;
#else
        float mer = bruit2(uvl) * 0.6 + bruit2(uvl * 2.3) * 0.3 + bruit2(uvl * 5.1) * 0.1;
#endif
        vec4 t = h43(floor(vec3(qa * 5.0 + 7.0, float(i))));
        float crat = smoothstep(0.32, 0.22, length(fract(qa * 5.0 + 7.0) - 0.5 - (t.xy - 0.5) * 0.4)) * step(0.5, t.z);
        teinte = mix(C2, C1, 0.35 + 0.65 * mer) * (1.0 - 0.22 * crat);
        teinte *= 0.55 + 0.45 * z;
      } else {
        float b = qa.y * 0.914 - qa.x * 0.407;
        float l = qa.x * 0.914 + qa.y * 0.407;
#ifdef SIMPLE
        float tour = 0.75;
#else
        float tour = bruit2(vec2(l * 3.0 + float(i), b * 9.0)) + 0.5 * bruit2(vec2(l * 7.0 + 3.0, b * 21.0));
#endif
        float bandes = sin(b * 10.0 + sin(b * 27.0 + l * 1.3) * 0.5 + sin(l * 3.0) * 0.25 + (tour - 0.75) * 1.6);
        teinte = mix(C1, C2, 0.5 + 0.5 * bandes);
        teinte = mix(teinte, C1 * 0.35, smoothstep(0.55, 0.95, sin(b * 4.3 + 1.0 + (tour - 0.75) * 0.6)) * 0.6);
        teinte *= 0.85 + 0.3 * tour;
        teinte *= 0.45 + 0.55 * z;
        teinte += C2 * (pow(1.0 - z, 3.0) * 0.45);
      }
      vec3 astre = mix(fond * 0.45 + vec3(0.002, 0.002, 0.006), teinte * 1.25, jour);
      c = mix(c, astre, disque);
    }
    if (sorte == 2) {
      vec2 a = vec2(qa.x * 0.914 + qa.y * 0.407, -qa.x * 0.407 + qa.y * 0.914);
      float rho = length(vec2(a.x, a.y / 0.27));
      if (rho > 1.28 && rho < 2.42 && (a.y < 0.0 || q2 > 1.0)) {
        float bz = bord * 3.0;
        float dens = smoothstep(1.28, 1.34 + bz, rho) * (1.0 - smoothstep(2.34 - bz, 2.42, rho));
        dens *= 0.62 + 0.38 * sin(rho * 41.0) * sin(rho * 13.0 + 1.0);
        dens *= 0.8 + 0.2 * sin(rho * 173.0);
        dens *= 1.0 - 0.9 * (smoothstep(1.80, 1.84 + bz, rho) - smoothstep(1.90, 1.94 + bz, rho));
        vec3 Q = vec3(qa, -a.y / 0.27 * 0.963);
        float t = dot(Q, S);
        vec3 perp = Q - S * t;
        float ombreA = t < 0.0 ? smoothstep(0.85, 1.1, length(perp)) : 1.0;
        vec3 anneau = mix(C2 * 1.3, C1 * 1.1, smoothstep(1.4, 2.3, rho));
        anneau = mix(fond * 0.8, anneau * 1.15, 0.15 + 0.85 * ombreA);
        c = mix(c, anneau, dens * 0.8);
      }
    }
  }

  // L'étoile du système et sa lueur.
  float sd = max(dot(d, uSoleilDir), 0.0);
  float sd2 = sd * sd, sd8 = sd2 * sd2 * sd2 * sd2;
  c += uSoleilCiel * (sd8 * 0.10 + pow(sd8, 12.0) * 0.45);
  c += uSoleilCiel * (smoothstep(0.99935, 0.99975, sd) * mix(3.0, 40.0, hdr));
  oCoul = vec4(sortie(c, gl_FragCoord.xy), 1.0);
}`;

  // Décalques, traceurs et particules : dessinés sans tampon de profondeur attaché ; la profondeur de la scène
  // est lue dans sa texture (uProf), ce qui permet aussi d'adoucir les particules là où elles touchent le décor.
  // uDoux : x = 1 quand la texture est lue (0 : test de profondeur ordinaire), y = PROCHE, z = LOIN,
  //         w = 1 quand les couleurs doivent être rendues linéaires (rendu HDR).
  const GL_PROFONDEUR = `
uniform sampler2D uProf;
uniform vec4 uDoux;
float metres(float z) { return uDoux.y * uDoux.z / (uDoux.z - z * (uDoux.z - uDoux.y)); }
float decor() { return metres(texelFetch(uProf, ivec2(gl_FragCoord.xy), 0).r); }`;

  const VS_DECALQUE = `
precision highp float;
layout(location=0) in vec2 aCoin;
layout(location=1) in vec4 iA;
layout(location=2) in vec4 iB;
layout(location=3) in float iGraine;
uniform mat4 uVP;
uniform vec3 uCam;
uniform vec4 uBrume;
uniform vec4 uDoux;
out vec2 vUV;
out vec4 vCoul;
out float vProf;
flat out vec2 vForme;
void main() {
  vec3 p = vec3(iA.x + aCoin.x * iA.z, 0.02, iA.y + aCoin.y * iA.z);
  vUV = aCoin;
  float brume = 1.0 - exp(-distance(p, uCam) * uBrume.w);
  vec3 c = iB.rgb;
  if (uDoux.w > 0.5) c = pow(c, vec3(2.2)) * (1.0 + 1.5 * step(0.35, max(c.r, max(c.g, c.b))));
  vCoul = vec4(c, iB.a * (1.0 - brume));
  vForme = vec2(iA.w, iGraine);
  gl_Position = uVP * vec4(p, 1.0);
  vProf = gl_Position.w;
}`;

  const FS_DECALQUE = `
precision highp float;
in vec2 vUV;
in vec4 vCoul;
in float vProf;
flat in vec2 vForme;
${GL_PROFONDEUR}
out vec4 oCoul;
void main() {
  float r = length(vUV);
  float w = fwidth(r) * 1.5 + 0.004;
  float a;
  if (vForme.x > 0.0) {
    a = smoothstep(vForme.x - w, vForme.x + w, r) * (1.0 - smoothstep(1.0 - 2.0 * w, 1.0, r));
  } else if (vForme.y > 0.0) {
    float ang = atan(vUV.y, vUV.x), g = vForme.y;
    r *= 1.22 + 0.13 * sin(ang * 3.0 + g) + 0.08 * sin(ang * 5.0 - g * 1.7) + 0.05 * sin(ang * 9.0 + g * 3.1);
    a = 1.0 - smoothstep(0.72, 1.0, r);
  } else {
    a = 1.0 - smoothstep(0.45, 1.0, r);
  }
  a *= vCoul.a;
  if (a < 0.003) discard;
  if (uDoux.x > 0.5 && vProf > decor() * 1.0015 + 0.01) discard;
  oCoul = vec4(vCoul.rgb * a, a);
}`;

  const VS_PARTICULE = `
precision highp float;
layout(location=0) in vec2 aCoin;
layout(location=1) in vec4 iPos;
layout(location=2) in vec4 iCoul;
layout(location=3) in vec3 iParam;
uniform mat4 uVP;
uniform vec3 uCam, uDroite, uHaut, uFumee;
uniform vec4 uBrume;
uniform vec4 uDoux;
out vec2 vUV;
out vec4 vCoul;
out float vProf;
flat out vec3 vForme;
void main() {
  vec3 centre = iPos.xyz;
  vec3 vers = uCam - centre;
  float dist = length(vers);
  centre += vers * (iParam.z / max(dist, 0.001));
  float taille = iPos.w * (iParam.z > 0.0 ? 1.0 + min(dist, 60.0) * 0.022 : 1.0);
  vec3 p = centre + (uDroite * aCoin.x + uHaut * aCoin.y) * (taille * 0.5);
  float brume = 1.0 - exp(-dist * uBrume.w);
  vec3 c = iCoul.rgb;
  float a = iCoul.a;
  if (uDoux.w > 0.5) c = pow(c, vec3(2.2)) * (iParam.z > 0.0 ? 0.55 : iParam.x > 0.5 ? 1.35 : 1.0);
  if (iParam.x > 0.5) a *= 1.0 - 0.6 * brume;
  else c = mix(c * uFumee, uBrume.rgb, brume * 0.85);
  vUV = aCoin;
  vCoul = vec4(c, a);
  vForme = vec3(iParam.xy, taille);
  gl_Position = uVP * vec4(p, 1.0);
  vProf = gl_Position.w;
}`;

  const FS_PARTICULE = `
precision highp float;
in vec2 vUV;
in vec4 vCoul;
in float vProf;
flat in vec3 vForme;
${GL_PROFONDEUR}
out vec4 oCoul;
void main() {
  float r2 = dot(vUV, vUV);
  if (r2 >= 1.0) discard;
  float a, blanc = 0.0;
  if (vForme.y > 0.5) {
    float r = sqrt(r2);
    float ang = atan(vUV.y, vUV.x) + vForme.y * 9.0;
    float branches = pow(abs(cos(ang * 2.5)), 10.0) + 0.6 * pow(abs(cos(ang * 3.5 + 1.0)), 16.0);
    a = exp(-r2 * 10.0) + branches * (1.0 - r) * (1.0 - r) * exp(-r2 * 2.0);
    blanc = exp(-r2 * 30.0);
  } else if (vForme.x > 0.5) {
    a = (exp(-r2 * 4.2) - 0.015) * 1.015;
    blanc = exp(-r2 * 26.0) * 0.55;
  } else {
    float k = 1.0 - r2;
    a = k * k;
  }
  a *= vCoul.a;
  if (uDoux.x > 0.5) {
    // particule douce : elle s'efface en approchant du décor au lieu d'être coupée net
    float ecart = decor() - vProf;
    if (ecart <= 0.0) discard;
    a *= clamp(ecart / (0.08 + vForme.z * 0.35), 0.0, 1.0);
  }
  oCoul = vec4(vCoul.rgb * a + vec3(blanc * vCoul.a * (1.0 + 0.6 * uDoux.w)), a * (1.0 - vForme.x));
}`;

  const VS_TRACEUR = `
precision highp float;
layout(location=0) in vec2 aCoin;
layout(location=1) in vec4 iA;
layout(location=2) in vec4 iB;
layout(location=3) in vec3 iCoul;
uniform mat4 uVP;
uniform vec3 uCam;
uniform vec4 uDoux;
out vec2 vUV;
out vec4 vCoul;
out float vProf;
void main() {
  vec3 p = mix(iA.xyz, iB.xyz, aCoin.x);
  vec3 dir = iB.xyz - iA.xyz;
  vec3 cote = cross(dir, uCam - p);
  float l = length(cote);
  cote = l > 0.00001 ? cote / l : vec3(0.0, 1.0, 0.0);
  p += cote * (aCoin.y * iA.w * 0.5);
  vUV = aCoin;
  vec3 c = iCoul;
  if (uDoux.w > 0.5) c = pow(c, vec3(2.2)) * 2.6;
  vCoul = vec4(c, iB.w);
  gl_Position = uVP * vec4(p, 1.0);
  vProf = gl_Position.w;
}`;

  const FS_TRACEUR = `
precision highp float;
in vec2 vUV;
in vec4 vCoul;
in float vProf;
${GL_PROFONDEUR}
out vec4 oCoul;
void main() {
  if (uDoux.x > 0.5 && vProf > decor()) discard;
  float v2 = vUV.y * vUV.y;
  float bouts = smoothstep(0.0, 0.04, vUV.x) * (1.0 - smoothstep(0.985, 1.0, vUV.x));
  float a = (exp(-v2 * 5.0) - 0.0067) * bouts * vCoul.a * (0.45 + 0.55 * vUV.x);
  float coeur = exp(-v2 * 60.0) * bouts * vCoul.a;
  oCoul = vec4(vCoul.rgb * a + vec3(coeur * (0.8 + 2.0 * uDoux.w)), 0.0);
}`;

  // ------------------------------------------------------------------ shaders de l'image finale
  const VS_ECRAN = `
precision highp float;
layout(location=0) in vec2 aCoin;
out vec2 vUV;
void main() {
  vUV = aCoin * 0.5 + 0.5;
  gl_Position = vec4(aCoin, 0.0, 1.0);
}`;

  // Occlusion ambiante : les creux et le pied des objets reçoivent moins de lumière du ciel.
  // uProj : x, y = tangentes du demi-angle de vue (largeur, hauteur), z = PROCHE, w = LOIN.
  const FS_OCCLUSION = `
precision highp float;
in vec2 vUV;
uniform sampler2D uProf;
uniform vec4 uProj;
uniform vec2 uPas;
out vec4 oCoul;
float metres(float z) { return uProj.z * uProj.w / (uProj.w - z * (uProj.w - uProj.z)); }
vec3 pos(vec2 uv) {
  float d = metres(textureLod(uProf, uv, 0.0).r);
  return vec3((uv * 2.0 - 1.0) * uProj.xy * d, d);
}
void main() {
  float z = textureLod(uProf, vUV, 0.0).r;
  if (z >= 0.99995) { oCoul = vec4(1.0); return; }
  vec3 P = pos(vUV);
  if (P.z > 90.0) { oCoul = vec4(1.0); return; }
  vec3 dx1 = pos(vUV + vec2(uPas.x, 0.0)) - P, dx2 = P - pos(vUV - vec2(uPas.x, 0.0));
  vec3 dy1 = pos(vUV + vec2(0.0, uPas.y)) - P, dy2 = P - pos(vUV - vec2(0.0, uPas.y));
  vec3 dx = abs(dx1.z) < abs(dx2.z) ? dx1 : dx2;
  vec3 dy = abs(dy1.z) < abs(dy2.z) ? dy1 : dy2;
  vec3 N = normalize(cross(dx, dy));
  if (N.z > 0.0) N = -N;
  float rayon = 0.75;
  vec2 ech = min(vec2(rayon) / (P.z * uProj.xy) * 0.5, vec2(0.12));
  float tour = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float occ = 0.0;
  for (int i = 0; i < 10; i++) {
    float a = tour + float(i) * 2.3999632, r = sqrt((float(i) + 0.5) / 10.0);
    vec3 v = pos(vUV + vec2(cos(a), sin(a)) * r * ech) - P;
    float d2 = dot(v, v);
    occ += max(dot(v, N) * inversesqrt(d2 + 0.0001) - 0.12, 0.0) / (1.0 + d2 / (rayon * rayon) * 2.0);
  }
  float ao = clamp(1.0 - occ / 10.0 * 2.6, 0.0, 1.0);
  oCoul = vec4(ao, P.z / 100.0, 0.0, 1.0);
}`;

  // Occlusion appliquée à l'image (multiplication), lissée sans baver d'un objet sur l'autre.
  const FS_OCCLUSION_POSE = `
precision highp float;
in vec2 vUV;
uniform sampler2D uOcc;
uniform vec2 uPas;
uniform float uBrumeD;
out vec4 oCoul;
void main() {
  vec2 c = texture(uOcc, vUV).rg;
  float s = 0.0, w = 0.0;
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
    vec2 t = texture(uOcc, vUV + (vec2(float(i), float(j)) - 0.5) * uPas).rg;
    float k = 1.0 / (0.02 + abs(t.g - c.g) * 60.0);
    s += t.r * k; w += k;
  }
  float ao = s / w;
  ao = mix(ao, 1.0, 1.0 - exp(-c.g * 100.0 * uBrumeD * 2.0));
  ao = mix(1.0, ao, 0.85);
  oCoul = vec4(vec3(ao * ao * (3.0 - 2.0 * ao) * 0.35 + ao * 0.65), 1.0);
}`;

  // Halo des lumières fortes : extraction, réductions puis agrandissements successifs.
  const FS_HALO_SEUIL = `
precision highp float;
in vec2 vUV;
uniform sampler2D uImage;
uniform vec2 uPas;
out vec4 oCoul;
vec3 lire(vec2 d) {
  vec3 c = min(texture(uImage, vUV + d * uPas).rgb, vec3(60.0));
  float l = max(c.r, max(c.g, c.b));
  float k = max(l - 0.85, 0.0);
  c *= k / (l + 0.0001) * (k / (k + 0.35) + 0.25);
  return c / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)));
}
void main() {
  vec3 c = lire(vec2(-1.0, -1.0)) + lire(vec2(1.0, -1.0)) + lire(vec2(-1.0, 1.0)) + lire(vec2(1.0, 1.0));
  c *= 0.25;
  oCoul = vec4(c / max(1.0 - dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.02), 1.0);
}`;

  const FS_HALO_REDUIRE = `
precision highp float;
in vec2 vUV;
uniform sampler2D uImage;
uniform vec2 uPas;
out vec4 oCoul;
void main() {
  vec3 c = texture(uImage, vUV).rgb * 4.0;
  c += texture(uImage, vUV + vec2(-1.0, -1.0) * uPas).rgb + texture(uImage, vUV + vec2(1.0, -1.0) * uPas).rgb;
  c += texture(uImage, vUV + vec2(-1.0, 1.0) * uPas).rgb + texture(uImage, vUV + vec2(1.0, 1.0) * uPas).rgb;
  oCoul = vec4(c * 0.125, 1.0);
}`;

  const FS_HALO_AGRANDIR = `
precision highp float;
in vec2 vUV;
uniform sampler2D uImage;
uniform vec2 uPas;
uniform float uForce;
out vec4 oCoul;
void main() {
  vec3 c = texture(uImage, vUV + vec2(-2.0, 0.0) * uPas).rgb + texture(uImage, vUV + vec2(2.0, 0.0) * uPas).rgb;
  c += texture(uImage, vUV + vec2(0.0, -2.0) * uPas).rgb + texture(uImage, vUV + vec2(0.0, 2.0) * uPas).rgb;
  c += (texture(uImage, vUV + vec2(-1.0, -1.0) * uPas).rgb + texture(uImage, vUV + vec2(1.0, -1.0) * uPas).rgb
    + texture(uImage, vUV + vec2(-1.0, 1.0) * uPas).rgb + texture(uImage, vUV + vec2(1.0, 1.0) * uPas).rgb) * 2.0;
  oCoul = vec4(c * (uForce / 12.0), 1.0);
}`;

  // Image finale : halo, exposition, courbe de film, étalonnage, vignette, grain ; la luminance va dans alpha.
  const FS_COMPOSER = `
precision highp float;
in vec2 vUV;
uniform sampler2D uImage, uHalo;
uniform vec4 uPose;       // x : exposition, y : force du halo, z : vignette, w : temps
uniform vec3 uVoile;      // teinte ajoutée aux lumières très fortes (poussière en suspension)
out vec4 oCoul;
vec3 film(vec3 x) {
  // courbe ACES approchée (Narkowicz)
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec3 c = texture(uImage, vUV).rgb;
  vec3 h = texture(uHalo, vUV).rgb;
  c += h * uPose.y;
  c += uVoile * dot(h, vec3(0.3333)) * 0.25;
  c *= uPose.x;
  c = film(c);
  // un peu de contraste et de saturation, ombres légèrement froides
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.10);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.20);
  c += vec3(-0.004, 0.0, 0.010) * (1.0 - l);
  c = pow(max(c, 0.0), vec3(0.4545));
  vec2 q = vUV - 0.5;
  c *= 1.0 - uPose.z * smoothstep(0.25, 0.95, dot(q, q) * 2.0);
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uPose.w) * 61.0, vec2(0.06711056, 0.00583715))));
  c += (g - 0.5) * (0.022 * (1.0 - 0.6 * l));
  c = clamp(c, 0.0, 1.0);
  oCoul = vec4(c, dot(c, vec3(0.299, 0.587, 0.114)));
}`;

  // Anticrénelage FXAA (luminance lue dans alpha, ou calculée si uLuma = 0).
  const FS_LISSAGE = `
precision highp float;
in vec2 vUV;
uniform sampler2D uImage;
uniform vec2 uPas;
uniform float uLuma;
out vec4 oCoul;
float lu(vec4 c) { return uLuma > 0.5 ? c.a : dot(c.rgb, vec3(0.299, 0.587, 0.114)); }
// image sans composition (qualité simple) : un peu de contraste et la vignette des autres qualités
vec3 fini(vec3 c) {
  if (uLuma > 0.5) return c;
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
  vec2 q = vUV - 0.5;
  return c * (1.0 - 0.3 * smoothstep(0.25, 0.95, dot(q, q) * 2.0));
}
void main() {
  vec4 M = texture(uImage, vUV);
  float lM = lu(M);
  float lNO = lu(texture(uImage, vUV + vec2(-1.0, -1.0) * uPas)), lNE = lu(texture(uImage, vUV + vec2(1.0, -1.0) * uPas));
  float lSO = lu(texture(uImage, vUV + vec2(-1.0, 1.0) * uPas)), lSE = lu(texture(uImage, vUV + vec2(1.0, 1.0) * uPas));
  float lMin = min(lM, min(min(lNO, lNE), min(lSO, lSE)));
  float lMax = max(lM, max(max(lNO, lNE), max(lSO, lSE)));
  if (lMax - lMin < max(0.03, lMax * 0.10)) { oCoul = vec4(fini(M.rgb), 1.0); return; }
  vec2 dir = vec2(-((lNO + lNE) - (lSO + lSE)), (lNO + lSO) - (lNE + lSE));
  float red = max((lNO + lNE + lSO + lSE) * 0.03125, 0.0078125);
  float inv = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
  dir = clamp(dir * inv, vec2(-8.0), vec2(8.0)) * uPas;
  vec3 A = 0.5 * (texture(uImage, vUV + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uImage, vUV + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec4 b1 = texture(uImage, vUV + dir * -0.5), b2 = texture(uImage, vUV + dir * 0.5);
  vec3 B = A * 0.5 + 0.25 * (b1.rgb + b2.rgb);
  float lB = uLuma > 0.5 ? (lu(texture(uImage, vUV + dir * (1.0 / 3.0 - 0.5))) + lu(texture(uImage, vUV + dir * (2.0 / 3.0 - 0.5)))) * 0.25 + 0.25 * (b1.a + b2.a)
    : dot(B, vec3(0.299, 0.587, 0.114));
  oCoul = vec4(fini(lB < lMin || lB > lMax ? A : B), 1.0);
}`;

  // ------------------------------------------------------------------ géométrie par le code
  function hachage(x, y, z, s) {
    let h = (Math.round(x * 4096) * 374761393 + Math.round(y * 4096) * 668265263 + Math.round(z * 4096) * 1274126177 + s * 974711) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // Matières (voir FS_MAILLAGE) : nom → numéro.
  const MATIERES = { peinture: 0, roche: 1, metal: 2, chitine: 3, chair: 4, cristal: 5, os: 6, beton: 7, coque: 8, dalle: 9 };
  // Modèles Kenney : matière d'après le nom (le reste : peinture).
  function matiereModele(nom) {
    if (/^(rock|rocks|meteor|crater)/.test(nom)) return 1;
    if (/^(blaster|grenade|turret|craft|rover|satellite|chimney|machine|barrel|st-container|st-computer)/.test(nom)) return 2;
    if (/^bones/.test(nom)) return 6;
    if (/^(st-wall|platform)/.test(nom)) return 7;
    return 0;
  }

  class Geo {
    constructor(fabrique) {
      this._fabrique = fabrique;
      this._pos = []; this._nor = []; this._col = []; this._ani = []; this._idx = [];
      this._pile = [];
      this._mat = mat.identite();
      this._c = [0.5, 0.5, 0.5];
      this._e = 0;
      this._bruit = 0;
      this._anim = null;
      this._anime = false;
      this._lueurs = [];
      this._m = 0;            // matière des sommets émis ensuite
      this._fin = 1;          // finesse : multiplie le nombre de facettes des formes rondes
      this._cosLisse = 2;     // lissage des normales : cosinus de l'angle maximal entre deux faces (2 = facettes)
      this._seuils = [];
    }

    // --- état
    couleur(r, v, b) { this._c = [r, v, b]; return this; }
    emissif(e) { this._e = e === undefined ? 1 : e; return this; }
    bruit(a) { this._bruit = a || 0; return this; }
    matiere(m) { this._m = MATIERES[m] === undefined ? (m | 0) : MATIERES[m]; return this; }
    finesse(k) { this._fin = k > 0 ? k : 1; return this; }
    lisser(degres) { this._cosLisse = degres > 0 ? Math.cos((degres * Math.PI) / 180) : 2; return this; }

    // --- repère
    pousser() { this._pile.push(new Float32Array(this._mat)); return this; }
    depiler() { if (this._pile.length) this._mat = this._pile.pop(); return this; }
    _appliquer(m) { mat.mul(this._mat, this._mat, m); return this; }
    deplacer(x, y, z) { return this._appliquer(mat.translation(null, x, y, z)); }
    tournerX(a) { return this._appliquer(mat.rotX(null, a)); }
    tournerY(a) { return this._appliquer(mat.rotY(null, a)); }
    tournerZ(a) { return this._appliquer(mat.rotZ(null, a)); }
    echelle(sx, sy, sz) { return this._appliquer(mat.echelle(null, sx, sy, sz)); }
    symetrie(fn) {
      this.pousser(); fn(1); this.depiler();
      this.pousser(); this.echelle(-1, 1, 1); fn(-1); this.depiler();
      return this;
    }
    _brut(p) {
      const m = this._mat, x = p[0], y = p[1], z = p[2];
      return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
    }
    _dir(p) {
      const m = this._mat, x = p[0], y = p[1], z = p[2];
      return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
    }
    _pt(p) {
      const b = this._bruit;
      if (!b) return this._brut(p);
      return this._brut([
        p[0] + (hachage(p[0], p[1], p[2], 1) - 0.5) * 2 * b,
        p[1] + (hachage(p[0], p[1], p[2], 2) - 0.5) * 2 * b,
        p[2] + (hachage(p[0], p[1], p[2], 3) - 0.5) * 2 * b,
      ]);
    }
    _signe() {
      const m = this._mat;
      const d = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
      return d < 0 ? -1 : 1;
    }
    _taille() {
      const m = this._mat;
      const d = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
      return Math.cbrt(Math.abs(d));
    }

    // --- animation
    fixe() { this._anim = null; return this; }
    patte(pivot, pied, phase, balance, lever, freq) {
      const p = this._brut(pivot), f = this._brut(pied);
      let hx = f[0] - p[0], hz = f[2] - p[2];
      const l = Math.hypot(hx, hz) || 1;
      hx /= l; hz /= l;
      this._anim = { mode: 1, p, a: [-hz, 0, hx], phase: phase || 0, y: (hx < 0 ? 1 : -1) * (balance === undefined ? 0.4 : balance), l: lever === undefined ? 0.45 : lever, f: freq || 1 };
      this._anime = true;
      return this;
    }
    balancier(pivot, axe, phase, angle, freq, libre, angleY) {
      const s = this._signe();
      const a = this._dir(axe), l = Math.hypot(a[0], a[1], a[2]) || 1;
      this._anim = { mode: libre ? 5 : 2, p: this._brut(pivot), a: [(a[0] / l) * s, (a[1] / l) * s, (a[2] / l) * s], phase: phase || 0, y: (angleY || 0) * s, l: angle || 0, f: freq || 1 };
      this._anime = true;
      return this;
    }
    glissement(axe, phase, distance, freq) {
      const a = this._dir(axe), l = Math.hypot(a[0], a[1], a[2]) || 1;
      const t = this._taille();
      this._anim = { mode: 3, p: [0, 0, 0], a: [a[0] / l, a[1] / l, a[2] / l], phase: phase || 0, y: 0, l: (distance || 0) * t, f: freq || 1 };
      this._anime = true;
      return this;
    }
    pulsation(pivot, phase, taux, freq) {
      this._anim = { mode: 4, p: this._brut(pivot), a: [0, 1, 0], phase: phase || 0, y: 0, l: taux || 0, f: freq || 1 };
      this._anime = true;
      return this;
    }

    // --- émission d'une face (points déjà dans le repère du modèle)
    _face(T, f, dedans, deuxFaces) {
      const n = f.length;
      let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
      for (let i = 0; i < n; i++) {
        const a = T[f[i]], b = T[f[(i + 1) % n]];
        nx += (a[1] - b[1]) * (a[2] + b[2]);
        ny += (a[2] - b[2]) * (a[0] + b[0]);
        nz += (a[0] - b[0]) * (a[1] + b[1]);
        cx += a[0]; cy += a[1]; cz += a[2];
      }
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-10) return;
      nx /= l; ny /= l; nz /= l; cx /= n; cy /= n; cz /= n;
      let ordre = f;
      if (dedans && nx * (cx - dedans[0]) + ny * (cy - dedans[1]) + nz * (cz - dedans[2]) < 0) {
        ordre = f.slice().reverse(); nx = -nx; ny = -ny; nz = -nz;
      }
      this._sommets(T, ordre, nx, ny, nz);
      if (deuxFaces) this._sommets(T, ordre.slice().reverse(), -nx, -ny, -nz);
    }
    _sommets(T, ordre, nx, ny, nz) {
      const base = this._pos.length / 3, an = this._anim, c = this._c;
      for (let i = 0; i < ordre.length; i++) {
        const p = T[ordre[i]];
        this._pos.push(p[0], p[1], p[2]);
        this._nor.push(nx, ny, nz, this._e);
        this._col.push(c[0], c[1], c[2], (an ? an.mode : 0) + 16 * this._m);
        this._seuils.push(this._cosLisse);
        if (an) this._ani.push(an.p[0], an.p[1], an.p[2], an.a[0], an.a[1], an.a[2], an.phase, an.y, an.l, an.f);
        else this._ani.push(0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
      }
      for (let i = 1; i + 1 < ordre.length; i++) this._idx.push(base, base + i, base + i + 1);
    }
    // points locaux, faces (listes d'indices), dedans : rien (centre des points), un point local, ou un par face
    _emettre(pts, faces, dedans) {
      const T = pts.map((p) => this._pt(p));
      let centre = null;
      const parFace = dedans && Array.isArray(dedans[0]);
      if (!dedans) {
        centre = [0, 0, 0];
        for (const p of T) { centre[0] += p[0]; centre[1] += p[1]; centre[2] += p[2]; }
        centre = centre.map((v) => v / T.length);
      } else if (!parFace) centre = this._brut(dedans);
      faces.forEach((f, k) => this._face(T, f, parFace ? this._brut(dedans[k]) : centre, false));
      return this;
    }

    // --- formes
    boite(lx, ly, lz, fx, fz) {
      const x = lx / 2, y = ly / 2, z = lz / 2, a = x * (fx === undefined ? 1 : fx), b = z * (fz === undefined ? 1 : fz);
      return this._emettre(
        [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b]],
        [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]);
    }
    cylindre(r1, r2, h, n) {
      n = Math.max(3, Math.round((n || 8) * this._fin));
      const pts = [], faces = [];
      const anneau = (r, y) => {
        const d = pts.length;
        if (r <= 0) { pts.push([0, y, 0]); return [d]; }
        const l = [];
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([Math.cos(a) * r, y, Math.sin(a) * r]); l.push(d + i); }
        return l;
      };
      const A = anneau(r1, 0), B = anneau(r2, h);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (A.length > 1 && B.length > 1) faces.push([A[i], A[j], B[j], B[i]]);
        else if (A.length > 1) faces.push([A[i], A[j], B[0]]);
        else if (B.length > 1) faces.push([A[0], B[j], B[i]]);
      }
      if (A.length > 1) faces.push(A.slice());
      if (B.length > 1) faces.push(B.slice());
      return this._emettre(pts, faces, [0, h / 2, 0]);
    }
    cone(r, h, n) { return this.cylindre(r, 0, h, n); }
    pyramide(lx, lz, h) {
      const x = lx / 2, z = lz / 2;
      return this._emettre([[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [0, h, 0]],
        [[0, 1, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], [0, h * 0.3, 0]);
    }
    ellipsoide(rx, ry, rz, n, m, bas, haut) {
      n = Math.max(3, Math.round((n || 8) * this._fin)); m = Math.max(1, Math.round((m || 5) * this._fin));
      const l0 = Math.asin(Math.max(-1, bas === undefined ? -1 : bas)), l1 = Math.asin(Math.min(1, haut === undefined ? 1 : haut));
      const pts = [], anneaux = [], faces = [];
      for (let j = 0; j <= m; j++) {
        const lat = l0 + ((l1 - l0) * j) / m, y = Math.sin(lat), r = Math.cos(lat), d = pts.length;
        if (r < 1e-6) { pts.push([0, ry * y, 0]); anneaux.push([d]); continue; }
        const l = [];
        const dec = (j % 2) * 0.5;
        for (let i = 0; i < n; i++) { const a = ((i + dec) / n) * Math.PI * 2; pts.push([rx * r * Math.cos(a), ry * y, rz * r * Math.sin(a)]); l.push(d + i); }
        anneaux.push(l);
      }
      for (let j = 0; j < m; j++) {
        const A = anneaux[j], B = anneaux[j + 1];
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n;
          if (A.length > 1 && B.length > 1) {
            // anneaux décalés d'un demi-pas : deux triangles par case, pour un aspect taillé
            if (j % 2 === 0) { faces.push([A[i], A[k], B[i]]); faces.push([A[k], B[k], B[i]]); }
            else { faces.push([A[i], B[k], B[i]]); faces.push([A[i], A[k], B[k]]); }
          } else if (A.length > 1) faces.push([A[i], A[k], B[0]]);
          else if (B.length > 1) faces.push([A[0], B[k], B[i]]);
        }
      }
      if (anneaux[0].length > 1) faces.push(anneaux[0].slice());
      if (anneaux[m].length > 1) faces.push(anneaux[m].slice());
      return this._emettre(pts, faces, [0, (ry * (Math.sin(l0) + Math.sin(l1))) / 2, 0]);
    }
    sphere(r, n, m) { return this.ellipsoide(r, r, r, n, m); }
    prisme(contour, ep) {
      const n = contour.length, z = ep / 2;
      let aire = 0;
      for (let i = 0; i < n; i++) { const a = contour[i], b = contour[(i + 1) % n]; aire += a[0] * b[1] - b[0] * a[1]; }
      const c = aire < 0 ? contour.slice().reverse() : contour.slice();
      const pts = [], faces = [], dedans = [];
      for (const p of c) pts.push([p[0], p[1], -z]);
      for (const p of c) pts.push([p[0], p[1], z]);
      // découpe en triangles (oreilles), polygone concave permis
      const reste = c.map((_, i) => i);
      const croix = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      let garde = 0;
      while (reste.length > 3 && garde++ < 1000) {
        let coupe = false;
        for (let i = 0; i < reste.length; i++) {
          const ia = reste[(i + reste.length - 1) % reste.length], ib = reste[i], ic = reste[(i + 1) % reste.length];
          const a = c[ia], b = c[ib], d = c[ic];
          if (croix(a, b, d) <= 1e-12) continue;
          let libre = true;
          for (const k of reste) {
            if (k === ia || k === ib || k === ic) continue;
            const p = c[k];
            if (croix(a, b, p) >= 0 && croix(b, d, p) >= 0 && croix(d, a, p) >= 0) { libre = false; break; }
          }
          if (!libre) continue;
          faces.push([ia, ib, ic]); dedans.push([(a[0] + b[0] + d[0]) / 3, (a[1] + b[1] + d[1]) / 3, 0]);
          faces.push([ia + n, ib + n, ic + n]); dedans.push([(a[0] + b[0] + d[0]) / 3, (a[1] + b[1] + d[1]) / 3, 0]);
          reste.splice(i, 1); coupe = true; break;
        }
        if (!coupe) break;
      }
      if (reste.length === 3) {
        const a = c[reste[0]], b = c[reste[1]], d = c[reste[2]];
        const g = [(a[0] + b[0] + d[0]) / 3, (a[1] + b[1] + d[1]) / 3, 0];
        faces.push(reste.slice()); dedans.push(g);
        faces.push(reste.map((k) => k + n)); dedans.push(g);
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = c[i], b = c[j];
        const ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1;
        faces.push([i, j, j + n, i + n]);
        dedans.push([(a[0] + b[0]) / 2 - (ey / l) * 1e-3, (a[1] + b[1]) / 2 + (ex / l) * 1e-3, 0]);
      }
      return this._emettre(pts, faces, dedans);
    }
    tube(points, rayons, n, aplati, ref) {
      n = Math.max(3, Math.round((n || 5) * this._fin));
      if (aplati === undefined) aplati = 1;
      const np = points.length;
      const R = (i) => (typeof rayons === 'number' ? rayons : rayons[Math.min(i, rayons.length - 1)]);
      const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const norme = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
      const vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const pts = [], anneaux = [], faces = [], dedans = [];
      let v = null;
      for (let i = 0; i < np; i++) {
        const t = norme(sous(points[Math.min(i + 1, np - 1)], points[Math.max(i - 1, 0)]));
        if (!v) {
          let base = ref || (Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
          const k = scal(base, t);
          v = norme(sous(base, [t[0] * k, t[1] * k, t[2] * k]));
        } else {
          const k = scal(v, t);
          v = norme(sous(v, [t[0] * k, t[1] * k, t[2] * k]));
        }
        const u = vect(t, v), r = R(i), p = points[i], d = pts.length;
        if (r <= 0) { pts.push(p.slice()); anneaux.push([d]); continue; }
        const l = [];
        for (let k = 0; k < n; k++) {
          const a = ((k + 0.5) / n) * Math.PI * 2, ca = Math.cos(a) * r, sa = Math.sin(a) * r * aplati;
          pts.push([p[0] + u[0] * ca + v[0] * sa, p[1] + u[1] * ca + v[1] * sa, p[2] + u[2] * ca + v[2] * sa]);
          l.push(d + k);
        }
        anneaux.push(l);
      }
      for (let i = 0; i + 1 < np; i++) {
        const A = anneaux[i], B = anneaux[i + 1];
        const mi = [(points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2, (points[i][2] + points[i + 1][2]) / 2];
        for (let k = 0; k < n; k++) {
          const j = (k + 1) % n;
          if (A.length > 1 && B.length > 1) faces.push([A[k], A[j], B[j], B[k]]);
          else if (A.length > 1) faces.push([A[k], A[j], B[0]]);
          else if (B.length > 1) faces.push([A[0], B[j], B[k]]);
          else continue;
          dedans.push(mi);
        }
      }
      const vers = (a, b) => [a[0] + (b[0] - a[0]) * 0.05, a[1] + (b[1] - a[1]) * 0.05, a[2] + (b[2] - a[2]) * 0.05];
      if (anneaux[0].length > 1) { faces.push(anneaux[0].slice()); dedans.push(vers(points[0], points[1])); }
      if (anneaux[np - 1].length > 1) { faces.push(anneaux[np - 1].slice()); dedans.push(vers(points[np - 1], points[np - 2])); }
      return this._emettre(pts, faces, dedans);
    }
    segment(a, b, r1, r2, n) { return this.tube([a, b], [r1, r2 === undefined ? r1 : r2], n || 5); }
    pointe(a, b, r, n) { return this.tube([a, b], [r, 0], n || 4); }
    face(points, dedans, deuxFaces) {
      const T = points.map((p) => this._pt(p));
      this._face(T, T.map((_, i) => i), dedans ? this._brut(dedans) : null, !!deuxFaces);
      return this;
    }
    lueur(x, y, z, taille, r, v, b, alpha) {
      const p = this._brut([x, y, z]);
      this._lueurs.push(p[0], p[1], p[2], taille * this._taille(), r, v, b, alpha === undefined ? 0.5 : alpha);
      return this;
    }
    // Surface libre : points [[x, y, z], …], triangles [[a, b, c], …] (faces vues de l'extérieur dans le sens
    // direct), couleurs facultatives [[r, v, b], …] par point ; normales lissées sur toute la surface.
    libre(points, tris, couleurs) {
      const T = points.map((p) => this._brut(p)), N = T.map(() => [0, 0, 0]);
      const signe = this._signe();
      for (const t of tris) {
        const a = T[t[0]], b = T[t[1]], c = T[t[2]];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const nx = (uy * vz - uz * vy) * signe, ny = (uz * vx - ux * vz) * signe, nz = (ux * vy - uy * vx) * signe;
        for (const k of t) { N[k][0] += nx; N[k][1] += ny; N[k][2] += nz; }
      }
      const base = this._pos.length / 3, an = this._anim;
      for (let i = 0; i < T.length; i++) {
        const p = T[i], n = N[i], l = Math.hypot(n[0], n[1], n[2]) || 1, c = (couleurs && couleurs[i]) || this._c;
        this._pos.push(p[0], p[1], p[2]);
        this._nor.push(n[0] / l, n[1] / l, n[2] / l, this._e);
        this._col.push(c[0], c[1], c[2], (an ? an.mode : 0) + 16 * this._m);
        this._seuils.push(2);
        if (an) this._ani.push(an.p[0], an.p[1], an.p[2], an.a[0], an.a[1], an.a[2], an.phase, an.y, an.l, an.f);
        else this._ani.push(0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
      }
      for (const t of tris) {
        if (signe > 0) this._idx.push(base + t[0], base + t[1], base + t[2]);
        else this._idx.push(base + t[0], base + t[2], base + t[1]);
      }
      return this;
    }
    // Normales lissées : en un même point, les faces dont l'angle est sous le seuil partagent leur normale.
    _lisserNormales() {
      const ns = this._pos.length / 3, S = this._seuils, P = this._pos, N = this._nor;
      const cases = new Map();
      for (let i = 0; i < ns; i++) {
        if (S[i] > 1) continue;
        const cle = Math.round(P[i * 3] * 4000) + ',' + Math.round(P[i * 3 + 1] * 4000) + ',' + Math.round(P[i * 3 + 2] * 4000);
        const l = cases.get(cle);
        if (l) l.push(i); else cases.set(cle, [i]);
      }
      const R = new Float32Array(ns * 3);
      for (const l of cases.values()) {
        if (l.length < 2) continue;
        for (const i of l) {
          let x = 0, y = 0, z = 0;
          for (const j of l) {
            if (N[i * 4] * N[j * 4] + N[i * 4 + 1] * N[j * 4 + 1] + N[i * 4 + 2] * N[j * 4 + 2] >= S[i]) { x += N[j * 4]; y += N[j * 4 + 1]; z += N[j * 4 + 2]; }
          }
          const d = Math.hypot(x, y, z);
          if (d > 1e-6) { R[i * 3] = x / d; R[i * 3 + 1] = y / d; R[i * 3 + 2] = z / d; }
        }
      }
      for (let i = 0; i < ns; i++) {
        if (R[i * 3] || R[i * 3 + 1] || R[i * 3 + 2]) { N[i * 4] = R[i * 3]; N[i * 4 + 1] = R[i * 3 + 1]; N[i * 4 + 2] = R[i * 3 + 2]; }
      }
    }
    triangles() { return this._idx.length / 3; }

    maillage() {
      this._lisserNormales();
      const ns = this._pos.length / 3, anime = this._anime, pas = anime ? 52 : 20;
      const tampon = new ArrayBuffer(ns * pas);
      const F = new Float32Array(tampon), I8 = new Int8Array(tampon), U8 = new Uint8Array(tampon);
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      const oct = (v) => Math.max(-127, Math.min(127, Math.round(v * 127)));
      for (let i = 0; i < ns; i++) {
        const o = i * pas, f = o / 4;
        for (let k = 0; k < 3; k++) {
          const v = this._pos[i * 3 + k];
          F[f + k] = v;
          if (v < min[k]) min[k] = v;
          if (v > max[k]) max[k] = v;
          I8[o + 12 + k] = oct(this._nor[i * 4 + k]);
          U8[o + 16 + k] = Math.max(0, Math.min(255, Math.round(this._col[i * 4 + k] * 255)));
        }
        I8[o + 15] = oct(this._nor[i * 4 + 3]);
        U8[o + 19] = this._col[i * 4 + 3];
        if (anime) {
          const a = i * 10;
          F[f + 5] = this._ani[a]; F[f + 6] = this._ani[a + 1]; F[f + 7] = this._ani[a + 2];
          I8[o + 32] = oct(this._ani[a + 3]); I8[o + 33] = oct(this._ani[a + 4]); I8[o + 34] = oct(this._ani[a + 5]);
          F[f + 9] = this._ani[a + 6]; F[f + 10] = this._ani[a + 7]; F[f + 11] = this._ani[a + 8]; F[f + 12] = this._ani[a + 9];
        }
      }
      if (!ns) { min.fill(0); max.fill(0); }
      const indices = ns > 65535 ? new Uint32Array(this._idx) : new Uint16Array(this._idx);
      return this._fabrique({ sommets: tampon, indices, anime, min, max, lueurs: this._lueurs.length ? new Float32Array(this._lueurs) : null, nom: '' });
    }
  }

  // ------------------------------------------------------------------ texture de bruit du sol
  // Rouge : hauteur (bruit de valeur en octaves) ; vert, bleu : ses pentes ; alpha : fissures (cellules).
  function fabriquerBruit(N) {
    const H = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
    const hz = (x, y, s) => {
      let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
    // bruit de valeur en six octaves, qui se répète sans couture (tables de hasard par octave)
    const X0 = new Int32Array(N), X1 = new Int32Array(N), FX = new Float32Array(N);
    let amp = 1, tot = 0;
    for (let o = 0, f = 4; o < 6; o++, f *= 2, amp *= 0.5) {
      const T = new Float32Array(f * f);
      for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) T[j * f + i] = hz(i, j, o + 1);
      const pas = f / N;
      for (let x = 0; x < N; x++) {
        const u = x * pas, xi = Math.floor(u), t = u - xi;
        FX[x] = t * t * (3 - 2 * t); X0[x] = xi % f; X1[x] = (xi + 1) % f;
      }
      for (let y = 0; y < N; y++) {
        const v = y * pas, yi = Math.floor(v), t = v - yi, fy = t * t * (3 - 2 * t);
        const r0 = (yi % f) * f, r1 = ((yi + 1) % f) * f, ligne = y * N;
        for (let x = 0; x < N; x++) {
          const fx = FX[x], p = T[r0 + X0[x]], q = T[r1 + X0[x]];
          const haut = p + (T[r0 + X1[x]] - p) * fx, bas = q + (T[r1 + X1[x]] - q) * fx;
          H[ligne + x] += (haut + (bas - haut) * fy) * amp;
        }
      }
      tot += amp;
    }
    // cellules (fissures) : écart entre les deux germes les plus proches
    const G = 9, PX = new Float32Array(G * G), PY = new Float32Array(G * G);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { PX[j * G + i] = 0.15 + 0.7 * hz(i, j, 21); PY[j * G + i] = 0.15 + 0.7 * hz(i, j, 22); }
    const oct = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = (x / N) * G, py = (y / N) * G, cx = Math.floor(px), cy = Math.floor(py);
      let f1 = 99, f2 = 99;
      for (let j = -1; j <= 1; j++) {
        const gy = cy + j, wy = ((gy % G) + G) % G;
        for (let i = -1; i <= 1; i++) {
          const gx = cx + i, k = wy * G + ((gx % G) + G) % G;
          const dx = gx + PX[k] - px, dy = gy + PY[k] - py, dd = dx * dx + dy * dy;
          if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
        }
      }
      const o = (y * N + x) * 4, h = H[y * N + x] / tot;
      const hx = (H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)]) / tot;
      const hy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) / tot;
      // contraste étiré : le bruit en octaves reste groupé autour de 0,5 ; pentes pour une texture de 512
      d[o] = oct(((h - 0.5) * 1.8 + 0.5) * 255);
      d[o + 1] = oct((0.5 + hx * 18) * 255);
      d[o + 2] = oct((0.5 + hy * 18) * 255);
      d[o + 3] = oct((Math.sqrt(f2) - Math.sqrt(f1)) * 1.5 * 255);
    }
    return d;
  }

  function versOctets(b64) {
    const s = atob(b64), n = s.length, o = new Uint8Array(n);
    for (let i = 0; i < n; i++) o[i] = s.charCodeAt(i);
    return o;
  }

  // ------------------------------------------------------------------ le moteur
  function creer(canvas, options) {
    options = options || {};
    let gl = null;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: false, antialias: false, depth: true, stencil: false,
        premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance',
      });
    } catch (e) { gl = null; }
    if (!gl) return null;

    const donnees = options.modeles || null;
    let octetsS = null, octetsI = null;
    const cacheModeles = new Map();
    const maillages = [];           // tous les maillages vivants (pour recréer après une perte de contexte)
    let perdu = false, detruit = false;
    let bruitSol = null;            // gardé pour le retour d'un contexte perdu
    let P = null;                   // programmes et objets WebGL
    let niveau = options.qualite === undefined ? 2 : Math.max(0, Math.min(2, options.qualite | 0));
    let hdrPossible = false;        // le rendu HDR demande EXT_color_buffer_float
    const mOmbre = new Float32Array(16);   // monde -> carte d'ombre du soleil
    const EXPOSITION = 0.9, FORCE_HALO = 0.45;
    let expo = EXPOSITION;          // exposition de l'image en cours (l'affiche peut la relever)
    // Volume couvert par la carte d'ombre : l'esplanade, la façade et les parois du canyon.
    let BOITE_OMBRE = [-40, -12, -40, 40, 24, 40];

    // --- ambiance
    const A = {
      cielHaut: [0.09, 0.07, 0.25], cielBas: [0.93, 0.47, 0.36], brume: [0.80, 0.44, 0.33], densiteBrume: 0.012,
      soleilDir: [-0.84, 0.50, 0.21], soleilCouleur: [1.0, 0.74, 0.50],
      ambianteCiel: [0.36, 0.38, 0.60], ambianteSol: [0.44, 0.26, 0.18], nuit: 0,
      neb1: [0.5, 0.2, 0.6], neb2: [0.1, 0.3, 0.6], nebDir: [0.3, 0.8, 0.5], nebForce: 0.5,
    };
    // Astres du ciel : [x, y, z, rayon apparent, sorte (0 bandes, 1 lune, 2 anneaux), couleur 1 (sRGB), couleur 2 (sRGB)].
    let ASTRES = [[0.36, 0.44, 0.82, 0.165, 2, [0.62, 0.55, 0.42], [0.25, 0.45, 0.55]], [-0.50, 0.60, 0.62, 0.030, 1, [0.6, 0.5, 0.45], [0.3, 0.28, 0.3]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]];
    const E = {                    // valeurs dérivées (linéaires, nuit comprise)
      cielHaut: new Float32Array(3), cielBas: new Float32Array(3), brume: new Float32Array(3), mont: new Float32Array(3),
      soleilDir: new Float32Array(3), soleil: new Float32Array(3), soleilCiel: new Float32Array(3),
      ambCiel: new Float32Array(3), ambSol: new Float32Array(3), contre: new Float32Array(3),
      brumeEcran: new Float32Array(3), fumee: new Float32Array(3), fumeeClaire: new Float32Array(3),
      astreP: new Float32Array(12), astreR: new Float32Array(9), astreU: new Float32Array(9), astreS: new Float32Array(9),
      astreC: new Float32Array(12), astreD: new Float32Array(9), neb2: new Float32Array(3), nebDir: new Float32Array(3),
    };

    function calculerAmbiance() {
      const n = Math.max(0, Math.min(1, A.nuit));
      for (let k = 0; k < 3; k++) {
        const froid = [0.010, 0.014, 0.036][k];
        E.cielHaut[k] = lin(A.cielHaut[k]) * (1 - 0.78 * n);
        E.cielBas[k] = lin(A.cielBas[k]) * (1 - 0.86 * n) + froid * n;
        E.brume[k] = lin(A.brume[k]) * (1 - 0.88 * n) + froid * 0.9 * n;
        E.soleil[k] = lin(A.soleilCouleur[k]) * 2.1 * (1 - 0.90 * n);
        E.soleilCiel[k] = lin(A.soleilCouleur[k]) * (1 - 0.92 * n);
        E.ambCiel[k] = lin(A.ambianteCiel[k]) * 1.25 * (1 - 0.72 * n) + [0.012, 0.018, 0.042][k] * n;
        E.ambSol[k] = lin(A.ambianteSol[k]) * 1.25 * (1 - 0.82 * n) + froid * 0.4 * n;
        E.contre[k] = (E.cielBas[k] * 0.55 + E.cielHaut[k] * 0.3) * 0.9 + [0.01, 0.014, 0.03][k] * n;
        E.mont[k] = lin(A.neb1[k]);
        E.neb2[k] = lin(A.neb2[k]);
        E.brumeEcran[k] = versEcran(E.brume[k]);
        E.fumee[k] = 1 - 0.72 * n;
        // fumée et poussière en rendu HDR : éclairées par le soleil et le ciel du moment
        E.fumeeClaire[k] = (E.soleil[k] * 0.42 + E.ambCiel[k] * 0.9 + E.ambSol[k] * 0.5) * 1.15;
      }
      let l = Math.hypot(A.soleilDir[0], A.soleilDir[1], A.soleilDir[2]) || 1;
      for (let k = 0; k < 3; k++) E.soleilDir[k] = A.soleilDir[k] / l;
      l = Math.hypot(A.nebDir[0], A.nebDir[1], A.nebDir[2]) || 1;
      for (let k = 0; k < 3; k++) E.nebDir[k] = A.nebDir[k] / l;
      for (let i = 0; i < 3; i++) {
        const a = ASTRES[i] || [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]];
        for (let k = 0; k < 3; k++) { E.astreC[i * 4 + k] = lin(a[5][k]); E.astreD[i * 3 + k] = lin(a[6][k]); }
        E.astreC[i * 4 + 3] = a[4];
        l = Math.hypot(a[0], a[1], a[2]);
        const px = a[0] / l, py = a[1] / l, pz = a[2] / l;
        // droite = haut du monde x direction, puis haut = direction x droite (repère vu depuis le sol)
        let rx = pz, ry = 0, rz = -px;
        let lr = Math.hypot(rx, rz);
        if (lr < 1e-4) { rx = 1; rz = 0; lr = 1; }
        rx /= lr; rz /= lr;
        const ux = py * rz - pz * ry, uy = pz * rx - px * rz, uz = px * ry - py * rx;
        E.astreP[i * 4] = px; E.astreP[i * 4 + 1] = py; E.astreP[i * 4 + 2] = pz; E.astreP[i * 4 + 3] = a[3];
        E.astreR[i * 3] = rx; E.astreR[i * 3 + 1] = ry; E.astreR[i * 3 + 2] = rz;
        E.astreU[i * 3] = ux; E.astreU[i * 3 + 1] = uy; E.astreU[i * 3 + 2] = uz;
        const s = E.soleilDir;
        E.astreS[i * 3] = s[0] * rx + s[1] * ry + s[2] * rz;
        E.astreS[i * 3 + 1] = s[0] * ux + s[1] * uy + s[2] * uz;
        E.astreS[i * 3 + 2] = -(s[0] * px + s[1] * py + s[2] * pz);
      }
      // Carte d'ombre : vue droite (sans perspective) depuis le soleil, ajustée à la boîte de la scène.
      const sx = E.soleilDir[0], sy = E.soleilDir[1], sz = E.soleilDir[2];
      let rx = sz, rz = -sx;
      const lr = Math.hypot(rx, rz) || 1; rx /= lr; rz /= lr;
      const ux = sy * rz, uy = sz * rx - sx * rz, uz = -sy * rx;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity, c0 = Infinity, c1 = -Infinity;
      for (let k = 0; k < 8; k++) {
        const x = BOITE_OMBRE[k & 1 ? 3 : 0], y = BOITE_OMBRE[k & 2 ? 4 : 1], z = BOITE_OMBRE[k & 4 ? 5 : 2];
        const a = rx * x + rz * z, b = ux * x + uy * y + uz * z, c = sx * x + sy * y + sz * z;
        if (a < a0) a0 = a; if (a > a1) a1 = a;
        if (b < b0) b0 = b; if (b > b1) b1 = b;
        if (c < c0) c0 = c; if (c > c1) c1 = c;
      }
      const ka = 2 / (a1 - a0), kb = 2 / (b1 - b0), kc = -2 / (c1 - c0);
      mOmbre[0] = rx * ka; mOmbre[4] = 0; mOmbre[8] = rz * ka; mOmbre[12] = -(a0 + a1) / (a1 - a0);
      mOmbre[1] = ux * kb; mOmbre[5] = uy * kb; mOmbre[9] = uz * kb; mOmbre[13] = -(b0 + b1) / (b1 - b0);
      mOmbre[2] = sx * kc; mOmbre[6] = sy * kc; mOmbre[10] = sz * kc; mOmbre[14] = (2 * c1) / (c1 - c0) - 1;
      mOmbre[3] = 0; mOmbre[7] = 0; mOmbre[11] = 0; mOmbre[15] = 1;
    }
    function ambiance(o) {
      if (o && o.astres) ASTRES = o.astres.map((a) => [a[0], a[1], a[2], a[3], a[4], a[5].slice(0, 3), a[6].slice(0, 3)]);
      if (o && o.boite) BOITE_OMBRE = o.boite.slice(0, 6);
      if (o) for (const k in o) if (k in A && o[k] !== undefined) A[k] = typeof o[k] === 'number' ? o[k] : [o[k][0], o[k][1], o[k][2]];
      calculerAmbiance();
    }

    // --- état d'une image
    let largeurCss = canvas.clientWidth || 300, hauteurCss = canvas.clientHeight || 150;
    let camX = 0, camY = 1.6, camZ = 0, temps = 0, tempsPrec = -1, fov = 70;
    let avX = 0, avY = 0, avZ = 1, drX = 1, drY = 0, drZ = 0, haX = 0, haY = 1, haZ = 0;
    const mVue = new Float32Array(16), mProj = new Float32Array(16), mVP = new Float32Array(16);
    const mProjArme = new Float32Array(16), mVPArme = new Float32Array(16), mCam = new Float32Array(16), mTmp = new Float32Array(16);
    const utilises = [];
    let nbUtilises = 0;
    const lumPos = new Float32Array(MAX_LUMIERES * 4), lumCoul = new Float32Array(MAX_LUMIERES * 3);
    let nbLum = 0;
    const st = { instances: 0, appels: 0, particules: 0 };

    // particules : x y z vx vy vz age vie t0 t1 r v b a gravite additif
    const NPC = 16;
    const part = new Float32Array(MAX_PARTICULES * NPC);
    let nbPart = 0, tourPart = 0;
    const tamponP = new Float32Array((MAX_HALOS + MAX_PARTICULES) * NP);
    let nbHalos = 0;
    // traceurs : x1 y1 z1 x2 y2 z2 largeur r v b age vie
    const NTC = 12;
    const trac = new Float32Array(MAX_TRACEURS * NTC);
    let nbTrac = 0, tourTrac = 0;
    const tamponT = new Float32Array(MAX_TRACEURS * NT);
    // taches : x z rayon r v b a naissance vie graine
    const NTA = 10;
    const taches = new Float32Array(MAX_TACHES * NTA);
    let nbTaches = 0, tourTaches = 0;
    const tamponD = new Float32Array((MAX_TACHES + MAX_DECALQUES) * ND);
    let nbDecalques = 0;
    // arme
    const armes = [];
    for (let i = 0; i < MAX_ARMES; i++) armes.push({ m: null, inst: new Float32Array(NI) });
    let nbArmes = 0;
    const eclairs = new Float32Array(MAX_ECLAIRS * NP);
    let nbEclairs = 0;

    // --- maillages
    function fabrique(d) {
      const m = {
        nom: d.nom || '', min: d.min, max: d.max, anime: !!d.anime, lueurs: d.lueurs || null,
        triangles: d.indices.length / 3, rayon: 0,
        _s: d.sommets, _i: d.indices, _pas: d.anime ? 52 : 20,
        inst: new Float32Array(NI * 4), n: 0, _cap: 0, vao: null, vbo: null, ibo: null, ivbo: null, _mort: false,
      };
      let r = 0;
      for (let k = 0; k < 8; k++) {
        const x = k & 1 ? m.max[0] : m.min[0], y = k & 2 ? m.max[1] : m.min[1], z = k & 4 ? m.max[2] : m.min[2];
        r = Math.max(r, Math.hypot(x, y, z));
      }
      m.rayon = r * (m.anime ? 1.25 : 1);
      maillages.push(m);
      if (!perdu) televerser(m);
      return m;
    }
    function televerser(m) {
      m.vao = gl.createVertexArray();
      gl.bindVertexArray(m.vao);
      m.vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, m._s, gl.STATIC_DRAW);
      const pas = m._pas;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, pas, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, pas, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, pas, 16);
      if (m.anime) {
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, pas, 20);
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.BYTE, true, pas, 32);
        gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, pas, 36);
      }
      m.ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m._i, gl.STATIC_DRAW);
      m.ivbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, m.ivbo);
      m._cap = m.inst.length;
      gl.bufferData(gl.ARRAY_BUFFER, m._cap * 4, gl.DYNAMIC_DRAW);
      for (let k = 0; k < 5; k++) {
        gl.enableVertexAttribArray(6 + k);
        gl.vertexAttribPointer(6 + k, 4, gl.FLOAT, false, NI * 4, k * 16);
        gl.vertexAttribDivisor(6 + k, 1);
      }
      gl.bindVertexArray(null);
    }
    function liberer(m) {
      if (!m || m._mort) return;
      m._mort = true;
      const i = maillages.indexOf(m);
      if (i >= 0) maillages.splice(i, 1);
      if (!perdu && m.vao) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vbo); gl.deleteBuffer(m.ibo); gl.deleteBuffer(m.ivbo); }
      m.vao = null; m.n = 0;
      for (const [nom, v] of cacheModeles) if (v === m) cacheModeles.delete(nom);
    }
    function modele(nom) {
      if (cacheModeles.has(nom)) return cacheModeles.get(nom);
      const info = donnees && donnees.modeles && donnees.modeles[nom];
      if (!info) return null;
      if (!octetsS) { octetsS = versOctets(donnees.sommets); octetsI = versOctets(donnees.indices); }
      const ns = info.v[1], ni = info.i[1], matiere = matiereModele(nom);
      const src = new DataView(octetsS.buffer, octetsS.byteOffset + info.v[0] * 12, ns * 12);
      const tampon = new ArrayBuffer(ns * 20);
      const F = new Float32Array(tampon), U8 = new Uint8Array(tampon);
      for (let i = 0; i < ns; i++) {
        const o = i * 12, c = i * 20;
        for (let k = 0; k < 3; k++) {
          F[i * 5 + k] = info.min[k] + ((src.getInt16(o + k * 2, true) + 32768) / 65535) * (info.max[k] - info.min[k]);
          U8[c + 12 + k] = src.getUint8(o + 6 + k);
          U8[c + 16 + k] = src.getUint8(o + 9 + k);
        }
        U8[c + 15] = 0; U8[c + 19] = matiere * 16;
      }
      const isrc = new DataView(octetsI.buffer, octetsI.byteOffset + info.i[0] * 2, ni * 2);
      const indices = new Uint16Array(ni);
      for (let i = 0; i < ni; i++) indices[i] = isrc.getUint16(i * 2, true);
      const m = fabrique({ sommets: tampon, indices, anime: false, min: info.min.slice(), max: info.max.slice(), lueurs: null, nom });
      cacheModeles.set(nom, m);
      return m;
    }

    // --- objets WebGL
    const PROGRAMMES = ['maillage', 'maillageAnime', 'sol', 'ciel', 'decalque', 'particule', 'traceur', 'profondeur', 'profondeurAnime',
      'occlusion', 'occlusionPose', 'haloSeuil', 'haloReduire', 'haloAgrandir', 'composer', 'lissage'];
    function programme(vs, fs, define) {
      const tete = '#version 300 es\n' + (define ? '#define ' + define + '\n' : '');
      const p = gl.createProgram();
      let ok = true;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, tete + src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) { ok = false; ADV_GL.erreur = gl.getShaderInfoLog(s); }
        gl.attachShader(p, s);
        gl.deleteShader(s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { ok = false; ADV_GL.erreur = ADV_GL.erreur || gl.getProgramInfoLog(p); }
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) | 0;
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        if (info) u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name);
      }
      return { p, u, ok };
    }
    function vaoInstances(tampon, attributs, pas) {
      // quad commun (emplacement 0) + attributs par instance
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, P.quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
      let dec = 0;
      attributs.forEach((taille, k) => {
        gl.enableVertexAttribArray(1 + k);
        gl.vertexAttribPointer(1 + k, taille, gl.FLOAT, false, pas * 4, dec * 4);
        gl.vertexAttribDivisor(1 + k, 1);
        dec += taille;
      });
      gl.bindVertexArray(null);
      return vao;
    }
    function initGL() {
      P = {};
      P.maillage = programme(VS_MAILLAGE, FS_MAILLAGE, '');
      P.maillageAnime = programme(VS_MAILLAGE, FS_MAILLAGE, 'ANIME');
      P.sol = programme(VS_SOL, FS_SOL, '');
      P.ciel = programme(VS_CIEL, FS_CIEL, '');
      P.decalque = programme(VS_DECALQUE, FS_DECALQUE, '');
      P.particule = programme(VS_PARTICULE, FS_PARTICULE, '');
      P.traceur = programme(VS_TRACEUR, FS_TRACEUR, '');
      P.profondeur = programme(VS_MAILLAGE, FS_PROFONDEUR, 'PROFONDEUR');
      P.profondeurAnime = programme(VS_MAILLAGE, FS_PROFONDEUR, 'PROFONDEUR\n#define ANIME');
      P.occlusion = programme(VS_ECRAN, FS_OCCLUSION, '');
      P.occlusionPose = programme(VS_ECRAN, FS_OCCLUSION_POSE, '');
      P.haloSeuil = programme(VS_ECRAN, FS_HALO_SEUIL, '');
      P.haloReduire = programme(VS_ECRAN, FS_HALO_REDUIRE, '');
      P.haloAgrandir = programme(VS_ECRAN, FS_HALO_AGRANDIR, '');
      P.composer = programme(VS_ECRAN, FS_COMPOSER, '');
      P.lissage = programme(VS_ECRAN, FS_LISSAGE, '');
      let ok = true;
      for (const k of PROGRAMMES) ok = ok && P[k].ok;
      // images à grande plage de lumière : extension complète, ou sa version « demi-flottants » (bien des téléphones)
      hdrPossible = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      // rendu calculé par le processeur (pas de carte graphique) : le jeu choisit alors la qualité simple
      let nomCarte = '';
      try {
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        nomCarte = String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
      } catch (e) { nomCarte = ''; }
      moteur.logiciel = /swiftshader|llvmpipe|software|softpipe/i.test(nomCarte);
      C = null; ciblesRefusees = false;
      // carte d'ombre vide (tout est éclairé) : le shader a toujours une texture à lire
      P.ombreVide = texture2D(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, 1, 1, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);

      // quad -1..1 (particules, décalques) et 0..1 x -1..1 (traceurs)
      P.quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, P.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      P.quadT = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, P.quadT);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);

      // ciel : un grand triangle
      P.cielVao = gl.createVertexArray();
      gl.bindVertexArray(P.cielVao);
      P.cielVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, P.cielVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      // sol : anneaux de plus en plus larges autour de la caméra
      const sv = [0, 0], si = [];
      const SECTEURS = 24, rayons = [];
      for (let r = 0.75; r < 3200; r *= 1.55) rayons.push(r);
      rayons.forEach((r) => { for (let s = 0; s < SECTEURS; s++) { const a = (s / SECTEURS) * Math.PI * 2; sv.push(Math.cos(a) * r, Math.sin(a) * r); } });
      for (let s = 0; s < SECTEURS; s++) si.push(0, 1 + s, 1 + ((s + 1) % SECTEURS));
      for (let k = 0; k + 1 < rayons.length; k++) for (let s = 0; s < SECTEURS; s++) {
        const a = 1 + k * SECTEURS + s, b = 1 + k * SECTEURS + ((s + 1) % SECTEURS), c = a + SECTEURS, d = b + SECTEURS;
        si.push(a, c, b, b, c, d);
      }
      P.solVao = gl.createVertexArray();
      gl.bindVertexArray(P.solVao);
      P.solVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, P.solVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sv), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      P.solIbo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, P.solIbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(si), gl.STATIC_DRAW);
      P.solNb = si.length;
      gl.bindVertexArray(null);

      // texture de bruit
      P.bruit = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, P.bruit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, bruitSol || (bruitSol = fabriquerBruit(512)));
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1));

      // tampons dynamiques
      P.partVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, P.partVbo);
      gl.bufferData(gl.ARRAY_BUFFER, tamponP.byteLength, gl.DYNAMIC_DRAW);
      P.partVao = vaoInstances(P.partVbo, [4, 4, 3], NP);
      P.decVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, P.decVbo);
      gl.bufferData(gl.ARRAY_BUFFER, tamponD.byteLength, gl.DYNAMIC_DRAW);
      P.decVao = vaoInstances(P.decVbo, [4, 4, 1], ND);
      P.tracVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, P.tracVbo);
      gl.bufferData(gl.ARRAY_BUFFER, tamponT.byteLength, gl.DYNAMIC_DRAW);
      P.tracVao = gl.createVertexArray();
      gl.bindVertexArray(P.tracVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, P.quadT);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, P.tracVbo);
      [[1, 4, 0], [2, 4, 4], [3, 3, 8]].forEach(([loc, taille, dec]) => {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, taille, gl.FLOAT, false, NT * 4, dec * 4);
        gl.vertexAttribDivisor(loc, 1);
      });
      gl.bindVertexArray(null);

      for (const m of maillages) televerser(m);
      return ok;
    }

    // --- perte de contexte
    function surPerte(e) { e.preventDefault(); perdu = true; moteur.perdu = true; }
    function surRetour() {
      if (detruit) return;
      perdu = false; moteur.perdu = false;
      initGL();
      redimensionner(largeurCss, hauteurCss, dprCourant);
    }
    canvas.addEventListener('webglcontextlost', surPerte, false);
    canvas.addEventListener('webglcontextrestored', surRetour, false);

    let dprCourant = 1;
    function redimensionner(l, h, dpr) {
      largeurCss = Math.max(1, l); hauteurCss = Math.max(1, h); dprCourant = dpr || 1;
      const w = Math.max(1, Math.round(largeurCss * dprCourant)), hh = Math.max(1, Math.round(hauteurCss * dprCourant));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== hh) canvas.height = hh;
    }

    // --- image
    function debut(c) {
      c = c || {};
      camX = c.x || 0; camY = c.y === undefined ? 1.6 : c.y; camZ = c.z || 0;
      fov = c.fov || 70;
      expo = c.exposition || EXPOSITION;
      const t = c.temps || 0;
      let dt = tempsPrec < 0 ? 0 : t - tempsPrec;
      if (dt < 0) dt = 0; else if (dt > 0.1) dt = 0.1;
      tempsPrec = t; temps = t;
      let lacet = c.lacet || 0, tangage = c.tangage || 0, roulis = 0;
      const s = c.secousse || 0;
      if (s > 0) {
        lacet += s * 0.022 * Math.sin(t * 83.1);
        tangage += s * 0.018 * Math.sin(t * 97.3 + 1.3);
        roulis = s * 0.014 * Math.sin(t * 71.7 + 2.1);
        camY += s * 0.03 * Math.sin(t * 113.0);
      }
      const cl = Math.cos(lacet), sl = Math.sin(lacet), ct = Math.cos(tangage), stn = Math.sin(tangage);
      avX = sl * ct; avY = stn; avZ = cl * ct;
      let rx = cl, ry = 0, rz = -sl;
      let ux = -sl * stn, uy = ct, uz = -cl * stn;
      if (roulis) {
        const cr = Math.cos(roulis), sr = Math.sin(roulis);
        const nrx = rx * cr + ux * sr, nry = ry * cr + uy * sr, nrz = rz * cr + uz * sr;
        ux = ux * cr - rx * sr; uy = uy * cr - ry * sr; uz = uz * cr - rz * sr;
        rx = nrx; ry = nry; rz = nrz;
      }
      drX = rx; drY = ry; drZ = rz; haX = ux; haY = uy; haZ = uz;
      mVue[0] = rx; mVue[4] = ry; mVue[8] = rz; mVue[12] = -(rx * camX + ry * camY + rz * camZ);
      mVue[1] = ux; mVue[5] = uy; mVue[9] = uz; mVue[13] = -(ux * camX + uy * camY + uz * camZ);
      mVue[2] = -avX; mVue[6] = -avY; mVue[10] = -avZ; mVue[14] = avX * camX + avY * camY + avZ * camZ;
      mVue[3] = 0; mVue[7] = 0; mVue[11] = 0; mVue[15] = 1;
      const aspect = canvas.width / Math.max(1, canvas.height);
      perspective(mProj, fov, aspect, PROCHE, LOIN);
      mat.mul(mVP, mProj, mVue);
      perspective(mProjArme, FOV_ARME, aspect, 0.02, 30);
      mat.mul(mVPArme, mProjArme, mVue);
      // repère de la caméra vers le monde (colonnes : droite, haut, avant, position)
      mCam[0] = rx; mCam[1] = ry; mCam[2] = rz; mCam[3] = 0;
      mCam[4] = ux; mCam[5] = uy; mCam[6] = uz; mCam[7] = 0;
      mCam[8] = avX; mCam[9] = avY; mCam[10] = avZ; mCam[11] = 0;
      mCam[12] = camX; mCam[13] = camY; mCam[14] = camZ; mCam[15] = 1;

      for (let i = 0; i < nbUtilises; i++) { utilises[i].n = 0; utilises[i] = null; }
      nbUtilises = 0; nbLum = 0; nbHalos = 0; nbDecalques = 0; nbArmes = 0; nbEclairs = 0;

      // avance des particules
      if (dt > 0) {
        let i = 0;
        while (i < nbPart) {
          const o = i * NPC;
          const age = part[o + 6] + dt;
          if (age >= part[o + 7]) {
            nbPart--;
            if (i !== nbPart) part.copyWithin(o, nbPart * NPC, nbPart * NPC + NPC);
            continue;
          }
          part[o + 6] = age;
          const g = part[o + 14];
          part[o + 4] -= g * dt;
          part[o] += part[o + 3] * dt; part[o + 1] += part[o + 4] * dt; part[o + 2] += part[o + 5] * dt;
          if (g > 0 && part[o + 1] < SOL_PART && part[o + 4] < 0) {
            part[o + 1] = SOL_PART; part[o + 4] *= -0.35; part[o + 3] *= 0.6; part[o + 5] *= 0.6;
          }
          i++;
        }
        i = 0;
        while (i < nbTrac) {
          const o = i * NTC;
          trac[o + 10] += dt;
          if (trac[o + 10] >= trac[o + 11]) {
            nbTrac--;
            if (i !== nbTrac) trac.copyWithin(o, nbTrac * NTC, nbTrac * NTC + NTC);
            continue;
          }
          i++;
        }
      }
    }

    function agrandir(m) {
      const a = new Float32Array(m.inst.length * 2);
      a.set(m.inst);
      m.inst = a;
    }
    function halo(x, y, z, taille, r, v, b, alpha, biais) {
      if (nbHalos >= MAX_HALOS) return;
      const o = nbHalos++ * NP;
      tamponP[o] = x; tamponP[o + 1] = y; tamponP[o + 2] = z; tamponP[o + 3] = taille;
      tamponP[o + 4] = r; tamponP[o + 5] = v; tamponP[o + 6] = b; tamponP[o + 7] = alpha;
      tamponP[o + 8] = 1; tamponP[o + 9] = 0; tamponP[o + 10] = biais;
    }
    function lueurs(m, o, fondu) {
      const a = m.inst, L = m.lueurs;
      const ech = Math.hypot(a[o], a[o + 4], a[o + 8]);
      for (let k = 0; k < L.length; k += 8) {
        const x = L[k], y = L[k + 1], z = L[k + 2];
        halo(a[o] * x + a[o + 1] * y + a[o + 2] * z + a[o + 3], a[o + 4] * x + a[o + 5] * y + a[o + 6] * z + a[o + 7],
          a[o + 8] * x + a[o + 9] * y + a[o + 10] * z + a[o + 11], L[k + 3] * ech, L[k + 4], L[k + 5], L[k + 6], L[k + 7] * fondu, L[k + 3] * ech * 0.3);
      }
    }
    function poser(m, x, y, z, lacet, echelle, tr, tv, tb, eclat, marche, ampli, emissif, fondu) {
      if (!m || m._mort) return;
      const s = echelle === undefined ? 1 : echelle;
      if (fondu === undefined) fondu = 1;
      if (fondu <= 0) return;
      const derriere = (x - camX) * avX + (y - camY) * avY + (z - camZ) * avZ + m.rayon * s;
      if (derriere < (moteur.ombres ? -32 : 0)) return;
      const o = m.n * NI;
      if (o + NI > m.inst.length) agrandir(m);
      if (m.n === 0) utilises[nbUtilises++] = m;
      m.n++;
      const a = m.inst, c = Math.cos(lacet || 0) * s, sn = Math.sin(lacet || 0) * s;
      a[o] = c; a[o + 1] = 0; a[o + 2] = sn; a[o + 3] = x;
      a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = y;
      a[o + 8] = -sn; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = z;
      a[o + 12] = tr === undefined ? 1 : tr; a[o + 13] = tv === undefined ? 1 : tv; a[o + 14] = tb === undefined ? 1 : tb;
      a[o + 15] = eclat || 0; a[o + 16] = marche || 0; a[o + 17] = ampli || 0; a[o + 18] = emissif || 0; a[o + 19] = fondu;
      if (m.lueurs) lueurs(m, o, fondu);
    }
    function ecrireMat(a, o, M, tr, tv, tb, eclat, marche, ampli, emissif, fondu) {
      a[o] = M[0]; a[o + 1] = M[4]; a[o + 2] = M[8]; a[o + 3] = M[12];
      a[o + 4] = M[1]; a[o + 5] = M[5]; a[o + 6] = M[9]; a[o + 7] = M[13];
      a[o + 8] = M[2]; a[o + 9] = M[6]; a[o + 10] = M[10]; a[o + 11] = M[14];
      a[o + 12] = tr === undefined ? 1 : tr; a[o + 13] = tv === undefined ? 1 : tv; a[o + 14] = tb === undefined ? 1 : tb;
      a[o + 15] = eclat || 0; a[o + 16] = marche || 0; a[o + 17] = ampli || 0; a[o + 18] = emissif || 0; a[o + 19] = fondu;
    }
    function poserMat(m, M, tr, tv, tb, eclat, marche, ampli, emissif, fondu) {
      if (!m || m._mort) return;
      if (fondu === undefined) fondu = 1;
      if (fondu <= 0) return;
      const ech = Math.max(Math.hypot(M[0], M[1], M[2]), Math.hypot(M[4], M[5], M[6]), Math.hypot(M[8], M[9], M[10]));
      const derriere = (M[12] - camX) * avX + (M[13] - camY) * avY + (M[14] - camZ) * avZ + m.rayon * ech;
      if (derriere < (moteur.ombres ? -32 : 0)) return;
      const o = m.n * NI;
      if (o + NI > m.inst.length) agrandir(m);
      if (m.n === 0) utilises[nbUtilises++] = m;
      m.n++;
      ecrireMat(m.inst, o, M, tr, tv, tb, eclat, marche, ampli, emissif, fondu);
      if (m.lueurs) lueurs(m, o, fondu);
    }

    function decalque(x, z, rayon, interieur, r, v, b, alpha) {
      if (nbDecalques >= MAX_DECALQUES) return;
      const o = (MAX_TACHES + nbDecalques++) * ND;
      tamponD[o] = x; tamponD[o + 1] = z; tamponD[o + 2] = rayon; tamponD[o + 3] = interieur;
      tamponD[o + 4] = r; tamponD[o + 5] = v; tamponD[o + 6] = b; tamponD[o + 7] = alpha === undefined ? 1 : alpha;
      tamponD[o + 8] = 0;
    }
    function disque(x, z, rayon, r, v, b, alpha) { decalque(x, z, rayon, 0, r, v, b, alpha); }
    function anneau(x, z, rayon, epaisseur, r, v, b, alpha) {
      if (rayon <= 0) return;
      decalque(x, z, rayon, Math.max(0.001, Math.min(0.999, 1 - epaisseur / rayon)), r, v, b, alpha);
    }
    function tache(x, z, rayon, r, v, b, alpha, vie) {
      let i;
      if (nbTaches < MAX_TACHES) i = nbTaches++;
      else { i = tourTaches; tourTaches = (tourTaches + 1) % MAX_TACHES; }
      const o = i * NTA;
      taches[o] = x; taches[o + 1] = z; taches[o + 2] = rayon; taches[o + 3] = r; taches[o + 4] = v; taches[o + 5] = b;
      taches[o + 6] = alpha === undefined ? 1 : alpha; taches[o + 7] = temps; taches[o + 8] = vie || 10;
      taches[o + 9] = 0.5 + ((x * 12.9898 + z * 78.233 + temps * 3.7) % 6.28 + 6.28) % 6.28;
    }
    function particule(x, y, z, vx, vy, vz, vie, taille0, taille1, r, v, b, alpha, gravite, additif) {
      let i;
      if (nbPart < MAX_PARTICULES) i = nbPart++;
      else { i = tourPart; tourPart = (tourPart + 1) % MAX_PARTICULES; }
      const o = i * NPC;
      part[o] = x; part[o + 1] = y; part[o + 2] = z; part[o + 3] = vx; part[o + 4] = vy; part[o + 5] = vz;
      part[o + 6] = 0; part[o + 7] = vie > 0 ? vie : 0.01; part[o + 8] = taille0; part[o + 9] = taille1;
      part[o + 10] = r; part[o + 11] = v; part[o + 12] = b; part[o + 13] = alpha === undefined ? 1 : alpha;
      part[o + 14] = gravite || 0; part[o + 15] = additif ? 1 : 0;
    }
    function traceur(x1, y1, z1, x2, y2, z2, largeur, r, v, b, vie) {
      let i;
      if (nbTrac < MAX_TRACEURS) i = nbTrac++;
      else { i = tourTrac; tourTrac = (tourTrac + 1) % MAX_TRACEURS; }
      const o = i * NTC;
      trac[o] = x1; trac[o + 1] = y1; trac[o + 2] = z1; trac[o + 3] = x2; trac[o + 4] = y2; trac[o + 5] = z2;
      trac[o + 6] = largeur; trac[o + 7] = r; trac[o + 8] = v; trac[o + 9] = b; trac[o + 10] = 0; trac[o + 11] = vie > 0 ? vie : 0.01;
    }
    function lumiere(x, y, z, r, v, b, rayon) {
      if (nbLum >= MAX_LUMIERES || !(rayon > 0)) return;
      const i = nbLum++;
      lumPos[i * 4] = x; lumPos[i * 4 + 1] = y; lumPos[i * 4 + 2] = z; lumPos[i * 4 + 3] = 1 / (rayon * rayon);
      lumCoul[i * 3] = lin(r) * 2.2; lumCoul[i * 3 + 1] = lin(v) * 2.2; lumCoul[i * 3 + 2] = lin(b) * 2.2;
    }
    function vueArme(m, M, eclat, tr, tv, tb) {
      if (!m || m._mort || nbArmes >= MAX_ARMES) return;
      const a = armes[nbArmes++];
      a.m = m;
      mat.mul(mTmp, mCam, M);
      ecrireMat(a.inst, 0, mTmp, tr, tv, tb, eclat || 0, 0, 0, 0, 1);
    }
    function eclairArme(x, y, z, taille, r, v, b, alpha) {
      if (nbEclairs >= MAX_ECLAIRS) return;
      const o = nbEclairs++ * NP;
      eclairs[o] = mCam[0] * x + mCam[4] * y + mCam[8] * z + mCam[12];
      eclairs[o + 1] = mCam[1] * x + mCam[5] * y + mCam[9] * z + mCam[13];
      eclairs[o + 2] = mCam[2] * x + mCam[6] * y + mCam[10] * z + mCam[14];
      eclairs[o + 3] = taille;
      eclairs[o + 4] = r; eclairs[o + 5] = v; eclairs[o + 6] = b; eclairs[o + 7] = alpha === undefined ? 1 : alpha;
      eclairs[o + 8] = 1; eclairs[o + 9] = 0.55 + 0.4 * (((temps * 37.7 + nbEclairs * 0.37) % 1 + 1) % 1); eclairs[o + 10] = 0;
    }
    function projeter(x, y, z, sortie) {
      sortie = sortie || [0, 0, 0];
      const w = mVP[3] * x + mVP[7] * y + mVP[11] * z + mVP[15];
      const k = w !== 0 ? 1 / Math.abs(w) : 0;
      sortie[0] = ((mVP[0] * x + mVP[4] * y + mVP[8] * z + mVP[12]) * k * 0.5 + 0.5) * largeurCss;
      sortie[1] = (0.5 - (mVP[1] * x + mVP[5] * y + mVP[9] * z + mVP[13]) * k * 0.5) * hauteurCss;
      sortie[2] = w;
      return sortie;
    }

    // --- cibles de rendu (créées à la demande, refaites quand la taille ou la qualité change)
    // scène : couleur (HDR si possible) + profondeur en texture ; ombre : carte de profondeur vue du soleil ;
    // occ : occlusion ambiante à demi-taille ; halo : pyramide de lueurs ; ecran : image finale avant lissage.
    let C = null, ciblesRefusees = false;
    function texture2D(interne, format, type, w, h, filtre) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, interne, w, h, 0, format, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtre);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtre);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function cible(tex, prof) {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      if (tex) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
      if (prof) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, prof, 0);
      return f;
    }
    function libererCibles() {
      if (!C) return;
      if (!perdu) {
        for (const t of C.textures) gl.deleteTexture(t);
        for (const f of C.fbos) gl.deleteFramebuffer(f);
      }
      C = null;
    }
    function preparerCibles(W, H) {
      if (ciblesRefusees) return null;
      const n = hdrPossible ? niveau : 0;
      if (C && C.W === W && C.H === H && C.niveau === n) return C;
      libererCibles();
      const c = { W, H, niveau: n, hdr: n >= 1, textures: [], fbos: [], halo: [], ombre: null, occ: null, ecran: null };
      const T = (interne, format, type, w, h, filtre) => { const t = texture2D(interne, format, type, w, h, filtre); c.textures.push(t); return t; };
      const F = (tex, prof) => { const f = cible(tex, prof); c.fbos.push(f); return f; };
      c.coul = c.hdr ? T(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, W, H, gl.LINEAR) : T(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, W, H, gl.LINEAR);
      c.prof = T(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, W, H, gl.NEAREST);
      c.fboA = F(c.coul, c.prof);
      const complet = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE || gl.isContextLost();
      c.fboB = F(c.coul, null);
      if (!complet) {
        C = c; libererCibles();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        // image HDR refusée : on réessaie en qualité simple ; refusée aussi : dessin direct dans la toile, comme avant
        if (c.hdr) { hdrPossible = false; return preparerCibles(W, H); }
        ciblesRefusees = true; moteur.ombres = false;
        return null;
      }
      if (c.hdr) {
        c.ecran = T(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, W, H, gl.LINEAR);
        c.ecranFbo = F(c.ecran, null);
        let w = W, h = H;
        for (let i = 0; i < 6; i++) {
          w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
          const t = T(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, w, h, gl.LINEAR);
          c.halo.push({ t, f: F(t, null), w, h });
          if (w < 12 || h < 12) break;
        }
        const taille = n >= 2 ? 2048 : 1024;
        const t = T(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, taille, taille, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
        c.ombre = { t, f: F(null, t), taille };
        if (n >= 2) {
          const w2 = Math.max(1, W >> 1), h2 = Math.max(1, H >> 1);
          const o = T(gl.RG16F, gl.RG, gl.HALF_FLOAT, w2, h2, gl.LINEAR);
          c.occ = { t: o, f: F(o, null), w: w2, h: h2 };
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      C = c;
      moteur.ombres = !!c.ombre;
      return C;
    }

    // Qualité 0 : variantes simples des shaders de la scène, compilées la première fois qu'elles servent.
    function simples() {
      if (!P.simple) {
        P.simple = {
          maillage: programme(VS_MAILLAGE, FS_MAILLAGE, 'SIMPLE'), maillageAnime: programme(VS_MAILLAGE, FS_MAILLAGE, 'SIMPLE\n#define ANIME'),
          sol: programme(VS_SOL, FS_SOL, 'SIMPLE'), ciel: programme(VS_CIEL, FS_CIEL, 'SIMPLE'),
        };
        if (!(P.simple.maillage.ok && P.simple.maillageAnime.ok && P.simple.sol.ok && P.simple.ciel.ok)) P.simple = P;
      }
      return P.simple;
    }
    function reglerScene(pr, vp, densite, lin, ombres) {
      const u = pr.u;
      gl.useProgram(pr.p);
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniform3f(u.uCam, camX, camY, camZ);
      gl.uniform1f(u.uTemps, temps);
      gl.uniform3fv(u.uSoleilDir, E.soleilDir);
      gl.uniform3fv(u.uSoleilCoul, E.soleil);
      gl.uniform3fv(u.uSoleilCiel, E.soleilCiel);
      gl.uniform3fv(u.uAmbCiel, E.ambCiel);
      gl.uniform3fv(u.uAmbSol, E.ambSol);
      gl.uniform3fv(u.uContre, E.contre);
      gl.uniform3fv(u.uCielHaut, E.cielHaut);
      gl.uniform3fv(u.uCielBas, E.cielBas);
      gl.uniform4f(u.uBrume, E.brume[0], E.brume[1], E.brume[2], densite);
      gl.uniform4f(u.uRegl, lin ? 0 : 1, ombres ? (niveau >= 2 ? 2 : 1) : 0, niveau >= 1 ? 1 : 0, ombres ? 1 / ombres.taille : 1);
      gl.uniformMatrix4fv(u.uOmbreVP, false, mOmbre);
      gl.uniform1i(u.uBruit, 0);
      gl.uniform1i(u.uOmbre, 1);
      gl.uniform1i(u.uNbLum, nbLum);
      if (nbLum) { gl.uniform4fv(u.uLum, lumPos); gl.uniform3fv(u.uLumCoul, lumCoul); }
    }
    let numImage = 0;
    function dessinerInstances(m, donnees, n) {
      gl.bindVertexArray(m.vao);
      // les instances d'un maillage ne sont envoyées qu'une fois par image (ombres puis scène)
      if (donnees !== m.inst || m._image !== numImage) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.ivbo);
        if (donnees.length > m._cap) { m._cap = donnees.length; gl.bufferData(gl.ARRAY_BUFFER, m._cap * 4, gl.DYNAMIC_DRAW); }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, donnees, 0, n * NI);
        m._image = donnees === m.inst ? numImage : -1;
      }
      gl.drawElementsInstanced(gl.TRIANGLES, m._i.length, m._i.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0, n);
      st.appels++;
    }
    function pleinEcran(pr) {
      gl.useProgram(pr.p);
      gl.bindVertexArray(P.cielVao);
      return pr.u;
    }
    function texUnite(unite, t) { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); }

    function fin() {
      st.instances = 0; st.appels = 0; st.particules = nbPart;
      if (perdu || detruit || !P) return;
      numImage++;
      const W = canvas.width, H = canvas.height;
      const c = preparerCibles(W, H);
      const lin = !!(c && c.hdr), ombres = c ? c.ombre : null;
      const S = lin ? P : simples();          // shaders de la scène
      const th = Math.tan((fov * Math.PI) / 360), ta = th * (W / Math.max(1, H));

      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);

      // 0. carte d'ombre : la scène vue du soleil (profondeur seule)
      if (ombres) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, ombres.f);
        gl.viewport(0, 0, ombres.taille, ombres.taille);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.5, 3);
        for (let passe = 0; passe < 2; passe++) {
          const pr = passe ? P.profondeurAnime : P.profondeur;
          let pret = false;
          for (let i = 0; i < nbUtilises; i++) {
            const m = utilises[i];
            if (m.anime !== (passe === 1) || !m.n || !m.vao || m.sansOmbre) continue;
            if (!pret) { gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u.uVP, false, mOmbre); gl.uniform1f(pr.u.uTemps, temps); pret = true; }
            dessinerInstances(m, m.inst, m.n);
          }
        }
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }

      // 1. la scène
      gl.bindFramebuffer(gl.FRAMEBUFFER, c ? c.fboA : null);
      gl.viewport(0, 0, W, H);
      const fondClair = lin ? E.brume : E.brumeEcran;
      gl.clearColor(fondClair[0], fondClair[1], fondClair[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.frontFace(gl.CW);
      texUnite(1, ombres ? ombres.t : P.ombreVide);
      texUnite(2, P.bruit);
      texUnite(0, P.bruit);

      // maillages, un appel par maillage, les fixes puis les animés
      for (let passe = 0; passe < 2; passe++) {
        let pret = false;
        for (let i = 0; i < nbUtilises; i++) {
          const m = utilises[i];
          if (m.anime !== (passe === 1) || !m.n || !m.vao) continue;
          if (!pret) { reglerScene(passe ? S.maillageAnime : S.maillage, mVP, A.densiteBrume, lin, ombres); pret = true; }
          dessinerInstances(m, m.inst, m.n);
          st.instances += m.n;
        }
      }

      gl.disable(gl.CULL_FACE);

      // ciel, au fond
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      reglerScene(S.ciel, mVP, A.densiteBrume, lin, null);
      let u = S.ciel.u;
      gl.uniform3f(u.uAvant, avX, avY, avZ);
      gl.uniform3f(u.uDroite, drX * ta, drY * ta, drZ * ta);
      gl.uniform3f(u.uHaut, haX * th, haY * th, haZ * th);
      gl.uniform3fv(u.uMont, E.mont);
      gl.uniform1f(u.uNuit, A.nebForce);
      gl.uniform3fv(u.uNeb2, E.neb2);
      gl.uniform3fv(u.uNebDir, E.nebDir);
      gl.uniform4fv(u.uAstreC, E.astreC);
      gl.uniform3fv(u.uAstreD, E.astreD);
      gl.uniform4fv(u.uAstreP, E.astreP);
      gl.uniform3fv(u.uAstreR, E.astreR);
      gl.uniform3fv(u.uAstreU, E.astreU);
      gl.uniform3fv(u.uAstreS, E.astreS);
      gl.bindVertexArray(P.cielVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      st.appels++;

      // 2. occlusion ambiante, calculée à demi-taille puis multipliée dans l'image
      if (c && c.occ) {
        gl.disable(gl.DEPTH_TEST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, c.occ.f);
        gl.viewport(0, 0, c.occ.w, c.occ.h);
        texUnite(2, c.prof);
        u = pleinEcran(P.occlusion);
        gl.uniform1i(u.uProf, 2);
        gl.uniform4f(u.uProj, ta, th, PROCHE, LOIN);
        gl.uniform2f(u.uPas, 1 / W, 1 / H);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, c.fboB);
        gl.viewport(0, 0, W, H);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.DST_COLOR, gl.ZERO);
        texUnite(3, c.occ.t);
        u = pleinEcran(P.occlusionPose);
        gl.uniform1i(u.uOcc, 3);
        gl.uniform2f(u.uPas, 1 / c.occ.w, 1 / c.occ.h);
        gl.uniform1f(u.uBrumeD, A.densiteBrume);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        st.appels += 2;
        gl.enable(gl.DEPTH_TEST);
      }

      // 3. ce qui est transparent : sans tampon de profondeur attaché, la profondeur de la scène est lue en texture
      if (c) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, c.fboB);
        gl.disable(gl.DEPTH_TEST);
        texUnite(2, c.prof);
      }
      const doux = c ? 1 : 0, clair = lin ? 1 : 0;
      const brumeP = lin ? E.brume : E.brumeEcran;

      // taches, disques et anneaux du sol
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      let nt = 0;
      for (let i = nbTaches - 1; i >= 0; i--) {
        const o = i * NTA, age = temps - taches[o + 7], vie = taches[o + 8];
        if (age >= vie || age < 0) continue;
        const k = age / vie, q = (MAX_TACHES - ++nt) * ND;
        tamponD[q] = taches[o]; tamponD[q + 1] = taches[o + 1];
        tamponD[q + 2] = taches[o + 2] * (0.55 + 0.45 * Math.min(1, age * 2.5));
        tamponD[q + 3] = 0;
        tamponD[q + 4] = taches[o + 3]; tamponD[q + 5] = taches[o + 4]; tamponD[q + 6] = taches[o + 5];
        tamponD[q + 7] = taches[o + 6] * (1 - k * k);
        tamponD[q + 8] = taches[o + 9];
      }
      if (nt + nbDecalques > 0) {
        u = P.decalque.u;
        gl.useProgram(P.decalque.p);
        gl.uniformMatrix4fv(u.uVP, false, mVP);
        gl.uniform3f(u.uCam, camX, camY, camZ);
        gl.uniform4f(u.uBrume, 0, 0, 0, A.densiteBrume);
        gl.uniform1i(u.uProf, 2);
        gl.uniform4f(u.uDoux, doux, PROCHE, LOIN, clair);
        gl.bindVertexArray(P.decVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, P.decVbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, tamponD, (MAX_TACHES - nt) * ND, (nt + nbDecalques) * ND);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nt + nbDecalques);
        st.appels++;
      }

      // traceurs
      if (nbTrac > 0) {
        for (let i = 0; i < nbTrac; i++) {
          const o = i * NTC, q = i * NT;
          tamponT[q] = trac[o]; tamponT[q + 1] = trac[o + 1]; tamponT[q + 2] = trac[o + 2]; tamponT[q + 3] = trac[o + 6];
          tamponT[q + 4] = trac[o + 3]; tamponT[q + 5] = trac[o + 4]; tamponT[q + 6] = trac[o + 5];
          tamponT[q + 7] = 1 - trac[o + 10] / trac[o + 11];
          tamponT[q + 8] = trac[o + 7]; tamponT[q + 9] = trac[o + 8]; tamponT[q + 10] = trac[o + 9];
        }
        u = P.traceur.u;
        gl.useProgram(P.traceur.p);
        gl.uniformMatrix4fv(u.uVP, false, mVP);
        gl.uniform3f(u.uCam, camX, camY, camZ);
        gl.uniform1i(u.uProf, 2);
        gl.uniform4f(u.uDoux, doux, PROCHE, LOIN, clair);
        gl.bindVertexArray(P.tracVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, P.tracVbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, tamponT, 0, nbTrac * NT);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nbTrac);
        st.appels++;
      }

      // halos puis particules, d'un seul appel
      let q = nbHalos * NP;
      for (let i = 0; i < nbPart; i++, q += NP) {
        const o = i * NPC, k = part[o + 6] / part[o + 7], add = part[o + 15];
        tamponP[q] = part[o]; tamponP[q + 1] = part[o + 1]; tamponP[q + 2] = part[o + 2];
        tamponP[q + 3] = part[o + 8] + (part[o + 9] - part[o + 8]) * k;
        tamponP[q + 4] = part[o + 10]; tamponP[q + 5] = part[o + 11]; tamponP[q + 6] = part[o + 12];
        tamponP[q + 7] = part[o + 13] * (add ? 1 - k : (1 - k) * Math.min(1, k * 10));
        tamponP[q + 8] = add; tamponP[q + 9] = 0; tamponP[q + 10] = 0;
      }
      u = P.particule.u;
      gl.useProgram(P.particule.p);
      gl.uniform3f(u.uCam, camX, camY, camZ);
      gl.uniform3f(u.uDroite, drX, drY, drZ);
      gl.uniform3f(u.uHaut, haX, haY, haZ);
      gl.uniform3fv(u.uFumee, lin ? E.fumeeClaire : E.fumee);
      gl.uniform4f(u.uBrume, brumeP[0], brumeP[1], brumeP[2], A.densiteBrume);
      gl.uniform1i(u.uProf, 2);
      gl.uniform4f(u.uDoux, doux, PROCHE, LOIN, clair);
      gl.bindVertexArray(P.partVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, P.partVbo);
      if (nbHalos + nbPart > 0) {
        gl.uniformMatrix4fv(u.uVP, false, mVP);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, tamponP, 0, (nbHalos + nbPart) * NP);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nbHalos + nbPart);
        st.appels++;
      }

      // 4. arme en vue subjective, par-dessus le monde
      if (nbArmes > 0 || nbEclairs > 0) {
        if (c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.fboA); texUnite(2, P.bruit); }
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.depthFunc(gl.LESS);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.CULL_FACE);
        for (let i = 0; i < nbArmes; i++) {
          const a = armes[i];
          if (!a.m.vao) continue;
          reglerScene(a.m.anime ? S.maillageAnime : S.maillage, mVPArme, 0, lin, ombres);
          dessinerInstances(a.m, a.inst, 1);
          st.instances++;
        }
        if (nbEclairs > 0) {
          gl.disable(gl.CULL_FACE);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          gl.useProgram(P.particule.p);
          gl.uniformMatrix4fv(u.uVP, false, mVPArme);
          gl.uniform4f(u.uBrume, 0, 0, 0, 0);
          gl.uniform4f(u.uDoux, 0, PROCHE, LOIN, clair);
          gl.bindVertexArray(P.partVao);
          gl.bindBuffer(gl.ARRAY_BUFFER, P.partVbo);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, eclairs, 0, nbEclairs * NP);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nbEclairs);
          st.appels++;
        }
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);

      // 5. l'image finale : halo des lumières fortes, courbe de film, anticrénelage
      if (c) {
        gl.disable(gl.DEPTH_TEST);
        texUnite(2, P.bruit);
        let source = c.coul, luma = 0;
        if (lin) {
          const Hh = c.halo;
          gl.bindFramebuffer(gl.FRAMEBUFFER, Hh[0].f);
          gl.viewport(0, 0, Hh[0].w, Hh[0].h);
          texUnite(3, c.coul);
          u = pleinEcran(P.haloSeuil);
          gl.uniform1i(u.uImage, 3);
          gl.uniform2f(u.uPas, 0.5 / Hh[0].w, 0.5 / Hh[0].h);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          u = pleinEcran(P.haloReduire);
          gl.uniform1i(u.uImage, 3);
          for (let i = 1; i < Hh.length; i++) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, Hh[i].f);
            gl.viewport(0, 0, Hh[i].w, Hh[i].h);
            texUnite(3, Hh[i - 1].t);
            gl.uniform2f(u.uPas, 1 / Hh[i - 1].w, 1 / Hh[i - 1].h);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE);
          u = pleinEcran(P.haloAgrandir);
          gl.uniform1i(u.uImage, 3);
          gl.uniform1f(u.uForce, 1);
          for (let i = Hh.length - 1; i >= 1; i--) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, Hh[i - 1].f);
            gl.viewport(0, 0, Hh[i - 1].w, Hh[i - 1].h);
            texUnite(3, Hh[i].t);
            gl.uniform2f(u.uPas, 0.5 / Hh[i].w, 0.5 / Hh[i].h);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          gl.disable(gl.BLEND);
          gl.bindFramebuffer(gl.FRAMEBUFFER, c.ecranFbo);
          gl.viewport(0, 0, W, H);
          texUnite(3, c.coul);
          texUnite(4, Hh[0].t);
          u = pleinEcran(P.composer);
          gl.uniform1i(u.uImage, 3);
          gl.uniform1i(u.uHalo, 4);
          gl.uniform4f(u.uPose, expo, FORCE_HALO / Hh.length, 0.34, temps);
          gl.uniform3fv(u.uVoile, E.brume);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          st.appels += 2 + Hh.length * 2;
          source = c.ecran; luma = 1;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, W, H);
        texUnite(3, source);
        u = pleinEcran(P.lissage);
        gl.uniform1i(u.uImage, 3);
        gl.uniform2f(u.uPas, 1 / W, 1 / H);
        gl.uniform1f(u.uLuma, luma);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        st.appels++;
        texUnite(3, null);
        texUnite(4, null);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.bindVertexArray(null);
    }

    // Qualité : 0 = simple (ni ombres ni HDR), 1 = ombres, matières, halo, 2 = le tout avec occlusion ambiante.
    function qualite(n) {
      if (n !== undefined) niveau = Math.max(0, Math.min(2, n | 0));
      return hdrPossible ? niveau : 0;
    }

    function vider() { nbPart = 0; nbTrac = 0; nbTaches = 0; tourPart = tourTrac = tourTaches = 0; }
    function detruire() {
      if (detruit) return;
      detruit = true;
      canvas.removeEventListener('webglcontextlost', surPerte, false);
      canvas.removeEventListener('webglcontextrestored', surRetour, false);
      if (!perdu && P) {
        for (const m of maillages) { if (m.vao) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vbo); gl.deleteBuffer(m.ibo); gl.deleteBuffer(m.ivbo); m.vao = null; } }
        for (const k of PROGRAMMES) gl.deleteProgram(P[k].p);
        if (P.simple && P.simple !== P) for (const k in P.simple) gl.deleteProgram(P.simple[k].p);
        libererCibles();
        gl.deleteTexture(P.ombreVide);
        for (const k of ['quad', 'quadT', 'cielVbo', 'solVbo', 'solIbo', 'partVbo', 'decVbo', 'tracVbo']) gl.deleteBuffer(P[k]);
        for (const k of ['cielVao', 'solVao', 'partVao', 'decVao', 'tracVao']) gl.deleteVertexArray(P[k]);
        gl.deleteTexture(P.bruit);
      }
      maillages.length = 0; cacheModeles.clear(); P = null;
    }

    const moteur = {
      mat, perdu: false, ombres: false, logiciel: false, qualite,
      redimensionner, modele, geo: () => new Geo(fabrique), ambiance, debut, poser, poserMat,
      disque, anneau, tache, particule, traceur, lumiere, vueArme, eclairArme, projeter, fin,
      stats: () => st, liberer, vider, detruire,
    };

    calculerAmbiance();
    if (gl.isContextLost()) { perdu = true; moteur.perdu = true; }
    else if (!initGL()) { detruire(); return null; }
    redimensionner(largeurCss, hauteurCss, 1);
    return moteur;
  }

  const ADV_GL = { creer, mat, erreur: '' };
  window.ADV_GL = ADV_GL;
})();
