/*
 * Casse en Douce : moteur de rendu 3D (WebGL2, sans bibliothèque) -> window.CED_GL
 *
 * Pensé pour des intérieurs de nuit :
 *   - la lumière fixe (plafonniers, lune, réverbères, creux) est « cuite » par la carte graphique au chargement du lieu, avec ses ombres
 *     (M.cuire) : une carte de lumière pour les sols, murs et plafonds, une case par sommet pour les meubles. Les lampes d'une pièce restent
 *     multipliées par un réglage par lot (interrupteur, veilleuse, coupure de courant) ;
 *   - les lumières mobiles (lampes torches, caméras) sont calculées à chaque point, avec une ombre portée des murs (une ligne de distances par
 *     lumière, calculée par le jeu) et, en haute qualité, l'ombre des meubles pour les deux plus proches ;
 *   - les matières ont du relief, des reflets et de la rugosité (matieres.js) ; les détails peints viennent d'un atlas (images.js) ;
 *   - l'image est dessinée en grande plage de lumière, puis reçoit l'occlusion ambiante, le halo des lumières et une courbe de film.
 *
 * Niveaux de qualité (M.qualite(n)) : 2 ordinateur, 1 téléphone (sans occlusion d'écran ni ombres de meubles mobiles), 0 simple (dessin direct
 * dans la toile, sans relief) : option « Qualité : basse », carte graphique absente (M.logiciel) ou rendu hors écran refusé.
 *
 * REPÈRE : x vers l'est, y vers le haut, z vers le sud (le y de la simulation) ; mètres.
 *
 * const moteur = CED_GL.creer(canvas);          // null sans WebGL2
 *   moteur.taille(largeurCss, hauteurCss, dpr)
 *   const g = moteur.geo();                      // constructeur de géométrie (geo.js)
 *   const lot = moteur.lot(g);                   // envoyé à la carte graphique ; moteur.liberer(lot)
 *   moteur.cuire(plan)                           // lumière fixe d'un lieu -> texture (lot.cuisson = …)
 *   moteur.debut({ x, y, z, lacet, tangage, fov, temps, brume: [r, v, b], densite, ciel })
 *   moteur.lumiere(x, y, z, dx, dy, dz, cosCone, portee, r, v, b, ombre, sol)   // ombre : Float32Array(128) de distances, ou null
 *   moteur.dessinerLot(lot, lampe)               // lampe : 0 à 1 (lampes de la pièce) ; lot.lampes : Float32Array [x, y, z, force]…
 *   moteur.maille(lot, matrice, o)               // objet mobile ; o : { amb, lampes, lampe, teinte, em, plus }
 *   moteur.boite(m, r, v, b, lr, lv, lb, emissif, matiere), moteur.cylindre(m, …), moteur.boule(m, …)   // formes simples, par paquets
 *   moteur.dessinerLotVerre(lot)                 // vitres d'un lot (après tout le reste)
 *   moteur.vitre(a, b, c, d, n, eclat)           // vitre mobile (quatre points, normale)
 *   moteur.tache(x, y, z, rx, rz, angle, force)  // ombre douce posée au sol
 *   moteur.voile(points, r, v, b, a)             // triangles lumineux [x, y, z, …] ajoutés à l'image (cônes, lasers)
 *   moteur.halo(x, y, z, taille, r, v, b, a)     // lueur ronde tournée vers la caméra
 *   moteur.fin()
 *   moteur.projeter(x, y, z, sortie) -> sortie [px, py, profondeur] (pixels CSS ; profondeur > 0 : devant)
 */
(function () {
  'use strict';

  var MAX_LUM = 6, OMBRE_N = 128, MAX_INST = 4096, MAX_VOILE = 6000, MAX_HALO = 600, MAX_LAMPES = 4, MAX_VITRE = 400, MAX_TACHE = 120;
  var LUNE = [-0.45, 0.5, -0.74], RUE = [0.62, 0.52, 0.59];        // directions vers la lune, vers l'éclairage de la rue
  function norme(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
  LUNE = norme(LUNE); RUE = norme(RUE);

  // --- matrices (colonnes d'abord) ---
  var mat = {
    identite: function (o) { o = o || new Float32Array(16); o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
    mul: function (o, a, b) {
      var r = new Float32Array(16);
      for (var c = 0; c < 4; c++) for (var l = 0; l < 4; l++) r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3];
      o.set(r); return o;
    },
    perspective: function (o, fovY, aspect, pres, loin) {
      var f = 1 / Math.tan(fovY / 2);
      o.fill(0); o[0] = f / aspect; o[5] = f; o[10] = (loin + pres) / (pres - loin); o[11] = -1; o[14] = 2 * loin * pres / (pres - loin);
      return o;
    },
    // vue d'une caméra en (x, y, z) qui regarde vers (sin lacet, tangage, −cos lacet)… : lacet 0 = vers −z (nord), positif vers l'est
    vue: function (o, x, y, z, lacet, tangage) {
      var cy = Math.cos(lacet), sy = Math.sin(lacet), cp = Math.cos(tangage), sp = Math.sin(tangage);
      // avant f, droite d, haut h
      var fx = sy * cp, fy = sp, fz = -cy * cp;
      var dx = cy, dy = 0, dz = sy;
      var hx = dy * fz - dz * fy, hy = dz * fx - dx * fz, hz = dx * fy - dy * fx;
      o[0] = dx; o[4] = dy; o[8] = dz; o[12] = -(dx * x + dy * y + dz * z);
      o[1] = hx; o[5] = hy; o[9] = hz; o[13] = -(hx * x + hy * y + hz * z);
      o[2] = -fx; o[6] = -fy; o[10] = -fz; o[14] = fx * x + fy * y + fz * z;
      o[3] = 0; o[7] = 0; o[11] = 0; o[15] = 1;
      return o;
    },
    // cube unité centré -> boîte de taille (sx, sy, sz) en (x, y, z), tournée de lacet autour de y puis penchée (tangage autour de x local)
    trs: function (o, x, y, z, lacet, sx, sy, sz, tangage, roulis) {
      var c = Math.cos(lacet || 0), s = Math.sin(lacet || 0);
      var cp = Math.cos(tangage || 0), sp = Math.sin(tangage || 0), cr = Math.cos(roulis || 0), sr = Math.sin(roulis || 0);
      // R = Ry(lacet) * Rx(tangage) * Rz(roulis)
      var r00 = c * cr + s * sp * sr, r01 = -c * sr + s * sp * cr, r02 = s * cp;
      var r10 = cp * sr, r11 = cp * cr, r12 = -sp;
      var r20 = -s * cr + c * sp * sr, r21 = s * sr + c * sp * cr, r22 = c * cp;
      o[0] = r00 * sx; o[1] = r10 * sx; o[2] = r20 * sx; o[3] = 0;
      o[4] = r01 * sy; o[5] = r11 * sy; o[6] = r21 * sy; o[7] = 0;
      o[8] = r02 * sz; o[9] = r12 * sz; o[10] = r22 * sz; o[11] = 0;
      o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
      return o;
    },
  };

  // --- shaders ---
  var ENT = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DArray;\n';
  var VARY = ' vec3 vP; XX vec3 vN; XX vec4 vC; XX vec3 vA; XX vec4 vLm; XX vec2 vUV; XX vec2 vUV2; flat XX vec2 vF;';
  var DECODE = 'vec4 deco(vec4 e){ return vec4(e.r * e.r * 2.0, e.g * e.g, e.b, e.a * e.a * 2.0); }\n';
  // sommets des lieux (cuits) : la case de lumière est lue ici pour les meubles, dans le fragment pour les sols, murs et plafonds
  var VS_FIXE = ENT + 'uniform mat4 uVP; uniform sampler2D uLM; uniform float uCuit; uniform vec2 uLMt;\n' +
    'layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aA; layout(location=4) in vec4 aL; layout(location=5) in vec2 aUV; layout(location=6) in vec2 aQ;\n' +
    'out' + VARY.replace(/XX/g, 'out') + '\n' + DECODE +
    'void main(){ vP = aP; vN = aN.xyz; vC = aC; vA = aA.rgb * 2.0; vUV = aUV; vF = vec2(aN.w, floor(aA.a * 255.0 + 0.5)); vUV2 = vec2(0.0); vLm = vec4(aL.r * 2.0, 0.0, 1.0, 0.0);\n' +
    '  if (uCuit > 0.5) { vec2 q = aQ / 8.0; vUV2 = q / uLMt; if (aN.w < 0.5) vLm = deco(texelFetch(uLM, ivec2(q), 0)); } else vF.x = 0.0;\n' +
    '  gl_Position = uVP * vec4(aP, 1.0); }';
  // objets mobiles : une matrice, une lumière ambiante
  var VS_OBJ = ENT + 'uniform mat4 uVP; uniform mat4 uM; uniform vec3 uAmb; uniform vec4 uTeinte; uniform float uPlus;\n' +
    'layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aA; layout(location=5) in vec2 aUV;\n' +
    'out' + VARY.replace(/XX/g, 'out') + '\n' +
    'void main(){ vec4 p = uM * vec4(aP, 1.0); vP = p.xyz; vN = mat3(uM) * aN.xyz; vC = vec4(aN.w > 0.5 ? uTeinte.rgb * aC.rgb : aC.rgb, min(1.0, aC.a + uTeinte.a)); vA = uAmb; vUV = aUV; vUV2 = vec2(0.0); vF = vec2(uPlus, floor(aA.a * 255.0 + 0.5)); vLm = vec4(1.0, 0.0, 1.0, 0.0); gl_Position = uVP * p; }';
  // formes simples par paquets
  var VS_INST = ENT + 'uniform mat4 uVP;\n' +
    'layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec4 iC; layout(location=5) in vec4 iCol; layout(location=6) in vec4 iLum;\n' +
    'out' + VARY.replace(/XX/g, 'out') + '\n' +
    'void main(){ vec4 p = vec4(aP, 1.0); vP = vec3(dot(iA, p), dot(iB, p), dot(iC, p)); vec3 t = vec3(length(vec3(iA.x, iB.x, iC.x)), length(vec3(iA.y, iB.y, iC.y)), length(vec3(iA.z, iB.z, iC.z)));\n' +
    '  vec3 n = aN / max(t, vec3(0.0001)); vN = normalize(vec3(dot(iA.xyz / t, n * t), dot(iB.xyz / t, n * t), dot(iC.xyz / t, n * t))); vec3 q = aP * t; vUV = abs(aN.y) > 0.7 ? q.xz : abs(aN.x) > abs(aN.z) ? q.zy : q.xy;\n' +
    '  vC = iCol; vA = iLum.rgb * 2.0; vLm = vec4(0.0, 0.0, 1.0, 0.0); vUV2 = vec2(0.0); vF = vec2(0.0, floor(iLum.a * 255.0 + 0.5)); gl_Position = uVP * vec4(vP, 1.0); }';

  // Une même fonction de lumière pour la cuisson et pour les objets mobiles : force d'une lampe en un point.
  var LAMPE = 'float lampeEn(vec3 d, float r2, vec3 N, float f){ return f * 7.6 * max(dot(N, d), 0.0) / (r2 + 1.0) * smoothstep(60.0, 36.0, r2) * mix(0.1, 1.0, smoothstep(-0.5, 0.3, d.y)); }\n';
  var TON = 'vec3 ton(vec3 c){ c = max(c, vec3(0.0)); float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 1.12); c = max(c, vec3(0.0)); c = c * (1.0 + c * 0.08) / (c + 0.52) * 1.36; return pow(clamp(c, 0.0, 1.0), vec3(0.4545)); }\n';
  function fragment(defs) {
    return ENT + defs.map(function (d) { return '#define ' + d + '\n'; }).join('') +
    'in' + VARY.replace(/XX/g, 'in') + '\n' + [
    'uniform vec3 uCam; uniform vec3 uBrume; uniform float uDens; uniform float uT; uniform float uAlerte; uniform float uLampe; uniform vec3 uTL; uniform float uNiv;',
    'uniform sampler2DArray uMA; uniform sampler2DArray uMB; uniform sampler2D uAt; uniform sampler2D uLM; uniform float uTa[48];',
    'uniform int uNA; uniform vec4 uLa[' + MAX_LAMPES + '];',
    'uniform int uNL; uniform vec4 uLP[' + MAX_LUM + ']; uniform vec4 uLD[' + MAX_LUM + ']; uniform vec4 uLC[' + MAX_LUM + ']; uniform float uLY[' + MAX_LUM + ']; uniform sampler2D uOmb;',
    '#ifdef OMBRES', 'uniform mat4 uOV[2]; uniform highp sampler2D uO0; uniform highp sampler2D uO1; uniform int uNO;', '#endif',
    'layout(location=0) out vec4 oC;',
    DECODE, LAMPE,
    '#ifdef DIRECT', TON, '#endif',
    'const vec3 LUNE = vec3(' + LUNE.map(function (v) { return v.toFixed(4); }).join(',') + '), RUE = vec3(' + RUE.map(function (v) { return v.toFixed(4); }).join(',') + '), CLE = vec3(0.5963, 0.5366, 0.5963);',
    'float forme(vec3 N){ return 0.74 + 0.2 * N.y + 0.34 * max(dot(N, CLE), 0.0) + 0.06 * N.x; }',
    'float ggx(float nh, float lh, float r){ float a = r * r; a *= a; float d = nh * nh * (a - 1.0) + 1.0; return a / (12.6 * d * d * max(lh * lh, 0.1) * (r + 0.5)); }',
    '#ifdef OMBRES',
    'float ombreMeuble(highp sampler2D t, mat4 v, vec3 P){ vec4 q = v * vec4(P, 1.0); if (q.w < 0.05) return 1.0; vec3 c = q.xyz / q.w * 0.5 + 0.5; if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0) return 1.0; float s = 0.0, b = 0.0006; vec2 e = vec2(1.0 / 1024.0); for (int i = 0; i < 5; i++) { vec2 o = i == 0 ? vec2(0.0) : i == 1 ? vec2(1.4, 0.6) : i == 2 ? vec2(-0.6, 1.4) : i == 3 ? vec2(-1.4, -0.6) : vec2(0.6, -1.4); s += step(c.z - b, texture(t, c.xy + o * e).r); } return s * 0.2; }',
    '#endif',
    'void main(){',
    '  float mt = vF.y; vec3 dv = vP - uCam; float dist = length(dv); vec3 V = -dv / max(dist, 0.001); vec3 Ng = normalize(vN), N = Ng;',
    '  vec3 alb = vC.rgb * vC.rgb; float em = vC.a, rug = 0.6, met = 0.0, aoT = 1.0;',
    '  float couche = min(mt, 47.0), tk = uTa[int(couche)]; vec2 uv = vUV / tk; bool eau = mt > 16.5 && mt < 17.5;',
    '  vec4 a = texture(uMA, vec3(uv, couche)), im = texture(uAt, vUV);',
    '#ifndef SIMPLE',
    '  vec4 b = eau ? (texture(uMB, vec3(vUV * 0.35 + vec2(uT * 0.018, uT * 0.011), 4.0)) + texture(uMB, vec3(vUV * 0.21 - vec2(uT * 0.013, -uT * 0.016), 4.0))) * 0.5 : texture(uMB, vec3(uv, couche));',
    '#endif',
    '  if (mt < 99.5) {',
    '    alb *= a.rgb * 2.0; rug = a.a;',
    '#ifndef SIMPLE',
    '    met = b.a; aoT = b.b;',
    '    vec2 n2 = (b.rg * 2.0 - 1.0); if (eau) { n2 *= 0.9; met = 0.0; aoT = 1.0; }',
    '    vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 d1 = dFdx(vUV), d2 = dFdy(vUV); vec3 p2 = cross(dp2, Ng), p1 = cross(Ng, dp1);',
    '    vec3 T = p2 * d1.x + p1 * d2.x, B = p2 * d1.y + p1 * d2.y; float iv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-14));',
    '    N = normalize(Ng * sqrt(max(0.05, 1.0 - dot(n2, n2))) + (T * n2.x + B * n2.y) * iv);',
    '#endif',
    '    if (eau) { alb = vec3(0.004, 0.02, 0.03); rug = 0.07; }',
    '  } else if (mt < 199.5) { if (mt > 100.5 && mt < 101.5 && im.a < 0.45) discard; alb = im.rgb * im.rgb * alb; rug = mt > 102.5 ? 0.22 : mt > 101.5 ? 0.12 : 0.62; if (mt > 101.5 && mt < 102.5) em = max(em, 0.25); }',
    '#if !defined(OBJ) && !defined(SIMPLE)', '  if (vF.x > 0.5 && !eau) rug = max(rug, 0.4);', '#endif',                   // sols, murs, plafonds : reflets larges et doux
    '  vec4 lmF = deco(texture(uLM, vUV2)); vec4 lm = vF.x > 0.5 ? lmF : vLm;',
    '#ifdef OBJ', '  lm = vLm;', '#endif',
    '  float ao = lm.b * aoT; vec3 F0 = mix(vec3(0.04), alb, met); float nv = max(dot(N, V), 0.0); vec3 sp = vec3(0.0); float lampe = lm.r * uLampe, niv = 0.0;',
    '#ifndef SIMPLE',
    '  float g0 = 0.0, g1 = 0.0;',
    '  for (int i = 0; i < ' + MAX_LAMPES + '; i++) {',
    '    if (i >= uNA) break;',
    '    vec3 l = uLa[i].xyz - vP; float r2 = dot(l, l); l *= inversesqrt(r2); float w = uLa[i].w / (r2 + 1.0);',
    '    g0 += w * (max(dot(Ng, l), 0.0) + 0.32); g1 += w * (max(dot(N, l), 0.0) + 0.32); niv += w;',
    '    vec3 h = normalize(l + V); float nl = max(dot(N, l), 0.0); sp += w * nl * ggx(max(dot(N, h), 0.0), max(dot(l, h), 0.0), max(rug, 0.2));',
    '  }',
    '#endif',
    '#ifdef OBJ',
    '  lampe = 0.0; for (int i = 0; i < ' + MAX_LAMPES + '; i++) { if (i >= uNA) break; vec3 l = uLa[i].xyz - vP; float r2 = dot(l, l); lampe += lampeEn(l * inversesqrt(r2), r2, N, uLa[i].w); } lampe += uNiv * 0.3; lampe *= 1.2 / (1.0 + lampe * 0.55) * uLampe;',
    '#elif !defined(SIMPLE)',
    '  if (g0 > 0.0001) lampe *= clamp(g1 / g0, 0.4, 1.6); lampe *= mix(1.0, ao, 0.6);',
    '#endif',
    '  vec3 dif = vA * ao * forme(N) + uTL * lampe;',
    '  float rl = clamp((dot(N, LUNE) + 0.08) / max(dot(Ng, LUNE) + 0.08, 0.1), 0.3, 1.8), rr = clamp((dot(N, RUE) + 0.08) / max(dot(Ng, RUE) + 0.08, 0.1), 0.3, 1.8);',
    '  vec3 cl = vec3(0.30, 0.42, 0.66) * 1.25 * lm.g, cr = vec3(1.0, 0.62, 0.28) * lm.a; dif += cl * rl + cr * rr;',
    '  vec3 s2 = vec3(0.0);',
    '#ifndef SIMPLE',
    '  sp *= uTL * 3.2 * uLampe * clamp(lm.r * 2.5, 0.0, 1.0) * smoothstep(-0.7, -0.4, Ng.y); sp = sp / (1.0 + sp * 0.35);',
    '  { vec3 h = normalize(LUNE + V); s2 += cl * 1.5 * max(dot(N, LUNE), 0.0) * ggx(max(dot(N, h), 0.0), max(dot(LUNE, h), 0.0), max(rug, 0.12)); }',
    '#endif',
    '  for (int i = 0; i < ' + MAX_LUM + '; i++) {',
    '    if (i >= uNL) break;',
    '    vec3 d = vP - uLP[i].xyz; float r = length(d), portee = uLP[i].w, hy = vP.y - uLY[i];',
    '    if (r > portee || hy < -0.35 || hy > 3.0) continue;',               // même étage seulement
    '    vec3 dn = d / max(r, 0.001); float cone = 1.0;',
    '    if (uLD[i].w > -1.5) { float q = dot(dn, uLD[i].xyz); cone = smoothstep(uLD[i].w, mix(uLD[i].w, 1.0, 0.4), q); cone = cone * 0.72 + 0.28 * smoothstep(mix(uLD[i].w, 1.0, 0.55), 1.0, q) * cone + 0.16 * smoothstep(0.03, 0.0, abs(q - mix(uLD[i].w, 1.0, 0.36))) * cone; }',
    '    if (cone <= 0.0) continue;',
    '    float att = 1.0 - r / portee; att *= att; att *= 1.0 + 1.6 / (1.0 + r * r * 0.35);',
    '    float nl = max(dot(N, -dn), 0.0), omb = 1.0;',
    '    if (uLC[i].a >= 0.0) { float u = atan(d.z, d.x) * 0.15915494 + 0.5; float sd = texture(uOmb, vec2(u, (uLC[i].a + 0.5) / ' + MAX_LUM + '.0)).r * 20.0; omb = 1.0 - smoothstep(sd + 0.12, sd + 0.6, length(d.xz)); }',
    '#ifdef OMBRES',
    '    if (i < uNO) omb *= i == 0 ? ombreMeuble(uO0, uOV[0], vP + Ng * 0.012) : ombreMeuble(uO1, uOV[1], vP + Ng * 0.012);',
    '#endif',
    '    vec3 e = uLC[i].rgb * (cone * att * omb); dif += e * (nl * 0.92 + 0.08 * aoT);',
    '#ifndef SIMPLE',
    '    vec3 h = normalize(V - dn); s2 += e * nl * ggx(max(dot(N, h), 0.0), max(dot(-dn, h), 0.0), max(rug, 0.09)) * 2.2;',
    '#endif',
    '  }',
    '#ifdef SIMPLE',
    '  vec3 col = alb * dif;',
    '#else',
    // environnement : pas d'image de reflet, un dégradé tiré de la lumière du lieu
    '  vec3 R = reflect(-V, N); float ha = smoothstep(-0.35, 0.95, R.y), ban = smoothstep(0.12, 0.0, abs(R.y - 0.28)) * 0.5;',
    '  vec3 env = vA * ao * (0.5 + 0.9 * ha + ban) + uTL * uLampe * clamp(niv * 5.0, 0.0, 0.7) * (0.25 + 0.75 * ha + ban) * mix(0.35, 1.0, clamp(lm.r * 2.0, 0.0, 1.0)) * ao;',
    '  if (eau) env += vec3(0.02, 0.03, 0.055) * (1.0 - ha) + cl * 0.15;',
    '  vec3 F = F0 + (max(vec3(1.0 - rug), F0) - F0) * pow(1.0 - nv, 5.0);',
    '  vec3 ecl = (sp + s2) * mix(vec3(0.04), alb, met) * 6.3; ecl /= 1.0 + max(ecl.r, max(ecl.g, ecl.b)) * 0.4;',   // éclats bornés
    '  vec3 col = alb * (1.0 - met * 0.82) * dif + env * F * (1.15 - 0.6 * rug) + ecl;',
    '#endif',
    '  col += alb * em * 2.4 * (mt > 199.5 ? uLampe : 1.0);',                 // émissif (matière ≥ 200 : ampoule, suit la lampe de la pièce)
    '#ifdef OBJ', '  col += vF.x * (0.22 * pow(1.0 - nv, 2.5) + 0.05) * vec3(1.0, 0.82, 0.45);', '#endif',
    '  col = mix(col, uBrume, 1.0 - exp(-dist * uDens));',
    '  col += uAlerte * vec3(0.05, 0.0, 0.0);',
    '#ifdef DIRECT', '  oC = vec4(ton(col), 1.0);', '#else', '  oC = vec4(min(col, vec3(40.0)), 1.0);', '#endif',
    '}',
  ].join('\n');
  }
  // vitres : reflet du lieu, reflets des lampes, teinte légère (couleur déjà multipliée par l'opacité)
  function fragmentVerre(defs) {
    return ENT + defs.map(function (d) { return '#define ' + d + '\n'; }).join('') + [
    'in vec3 vP; in vec3 vN; in vec4 vK;',
    'uniform vec3 uCam; uniform vec3 uTL; uniform float uLampe; uniform int uNA; uniform vec4 uLa[' + MAX_LAMPES + ']; uniform int uNL; uniform vec4 uLP[' + MAX_LUM + ']; uniform vec4 uLC[' + MAX_LUM + '];',
    'layout(location=0) out vec4 oC;',
    '#ifdef DIRECT', TON, '#endif',
    'void main(){ vec3 V = normalize(uCam - vP), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; float nv = dot(N, V), F = 0.05 + 0.75 * pow(1.0 - nv, 4.0); vec3 R = reflect(-V, N);',
    '  vec3 c = vK.rgb * (0.45 + 0.9 * smoothstep(-0.3, 0.9, R.y)) * F * 1.3 + vec3(0.010, 0.016, 0.024); float st = smoothstep(0.02, 0.0, abs(fract((vP.x + vP.z) * 0.31 + vP.y * 0.23) - 0.5) - 0.03) * 0.5; c += vK.rgb * st * 0.10;',
    '  for (int i = 0; i < ' + MAX_LAMPES + '; i++) { if (i >= uNA) break; vec3 l = uLa[i].xyz - vP; float r2 = dot(l, l); c += uTL * uLampe * uLa[i].w * 5.0 / (r2 + 1.0) * pow(max(dot(R, l * inversesqrt(r2)), 0.0), 260.0); }',
    '  for (int i = 0; i < ' + MAX_LUM + '; i++) { if (i >= uNL) break; vec3 l = uLP[i].xyz - vP; float r2 = dot(l, l); c += uLC[i].rgb * 1.6 / (r2 * 0.3 + 1.0) * pow(max(dot(R, l * inversesqrt(r2)), 0.0), 320.0); }',
    '  float al = clamp(0.05 + F * 0.7, 0.0, 0.8); c += vK.a * vec3(0.25, 0.2, 0.08);',
    '#ifdef DIRECT', '  oC = vec4(ton(c) * 0.8, al);', '#else', '  oC = vec4(c, al);', '#endif', '}',
  ].join('\n');
  }
  var VS_VERRE_FIXE = ENT + 'uniform mat4 uVP; layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=3) in vec4 aA; out vec3 vP; out vec3 vN; out vec4 vK;\nvoid main(){ vP = aP; vN = aN.xyz; vK = vec4(aA.rgb * 2.0, 0.0); gl_Position = uVP * vec4(aP, 1.0); }';
  var VS_VERRE = ENT + 'uniform mat4 uVP; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aK; out vec3 vP; out vec3 vN; out vec4 vK;\nvoid main(){ vP = aP; vN = aN; vK = aK; gl_Position = uVP * vec4(aP, 1.0); }';
  var VS_VOILE = ENT + 'uniform mat4 uVP;\nlayout(location=0) in vec3 aP; layout(location=1) in vec4 aC;\nout vec4 vC;\nvoid main(){ vC = aC; gl_Position = uVP * vec4(aP, 1.0); }';
  var FS_VOILE = ENT + 'in vec4 vC; out vec4 oC;\nvoid main(){ oC = vec4(vC.rgb * vC.rgb * 1.2 + vC.rgb * 0.12, 1.0); }';
  var VS_HALO = ENT + 'uniform mat4 uVP; uniform vec3 uD; uniform vec3 uH;\nlayout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec2 aQ;\nout vec4 vC; out vec2 vQ;\nvoid main(){ vC = aC; vQ = aQ; vec3 p = aP.xyz + (uD * aQ.x + uH * aQ.y) * aP.w; gl_Position = uVP * vec4(p, 1.0); }';
  var FS_HALO = ENT + 'in vec4 vC; in vec2 vQ; out vec4 oC;\nvoid main(){ float d = 1.0 - length(vQ); if (d <= 0.0) discard; oC = vec4(vC.rgb * vC.a * d * d * d * 0.9, 1.0); }';
  // ombre douce au sol (personnages, objets) : assombrit ce qui est dessous
  var FS_TACHE = ENT + 'in vec4 vC; in vec2 vQ; out vec4 oC;\nvoid main(){ float d = length(vQ); if (d >= 1.0) discard; d = 1.0 - d; oC = vec4(0.0, 0.0, 0.0, vC.a * d * d * (3.0 - 2.0 * d)); }';
  var VS_TACHE = ENT + 'uniform mat4 uVP;\nlayout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec2 aQ;\nout vec4 vC; out vec2 vQ;\nvoid main(){ vC = aC; vQ = aQ; gl_Position = uVP * vec4(aP.xyz, 1.0); }';
  var VS_CIEL = ENT + 'layout(location=0) in vec2 aP; out vec2 vU;\nvoid main(){ vU = aP; gl_Position = vec4(aP, 0.9999, 1.0); }';
  var FS_CIEL = [
    'in vec2 vU; out vec4 oC;',
    'uniform vec3 uAv; uniform vec3 uDr; uniform vec3 uHt; uniform vec2 uFov; uniform vec3 uLune; uniform float uT; uniform vec3 uHorizon; uniform sampler2DArray uMA;',
    'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float bv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.0), f.x), f.y); }',
    'float nue(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += bv(p) * a; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }',
    'void main(){',
    '  vec3 d = normalize(uAv + uDr * vU.x * uFov.x + uHt * vU.y * uFov.y); float h = clamp(d.y, -0.2, 1.0);',
    '  vec3 c = mix(uHorizon + vec3(0.022, 0.014, 0.012) * smoothstep(0.35, 0.0, h), vec3(0.0035, 0.006, 0.02), pow(max(h, 0.0), 0.5));',
    '  if (d.y < 0.0) c = mix(uHorizon, vec3(0.003, 0.004, 0.008), clamp(-d.y * 6.0, 0.0, 1.0));',
    '  vec2 s = vec2(atan(d.z, d.x) * 40.0, d.y * 60.0); vec2 si = floor(s); float e = h21(si), nu = 0.0;',
    // nuages : bruit en cinq octaves, déformé et étiré vers l'horizon, éclairé par la lune
    '  float l = dot(d, normalize(uLune));',
    '  vec2 q = d.xz / (max(d.y, 0.02) + 0.22); float n1 = 0.0; if (d.y > 0.0) { q = q * 1.5 + uT * 0.006; n1 = nue(q + 0.9 * vec2(bv(q * 1.1 + 4.0), bv(q * 1.1 + 19.0))); } nu = smoothstep(0.46, 0.74, n1) * smoothstep(0.0, 0.14, d.y);',
    '  if (e > 0.965 && d.y > 0.02) { vec2 f = fract(s) - 0.5 - (vec2(h21(si + 3.0), h21(si + 7.0)) - 0.5) * 0.6; float tw = 0.6 + 0.4 * sin(uT * (1.0 + e * 4.0) + e * 90.0); c += vec3(0.9, 0.95, 1.0) * smoothstep(0.09, 0.0, length(f)) * tw * (e - 0.965) * 30.0 * (1.0 - nu); }',
    '  float dq = smoothstep(0.9986, 0.9991, l); vec2 mq = vec2(dot(d, normalize(cross(uLune, vec3(0, 1, 0)))), d.y) * 18.0;',
    '  c = mix(c, vec3(0.026, 0.036, 0.062) * (0.75 + n1) + vec3(0.30, 0.34, 0.44) * pow(max(l, 0.0), 10.0) * (0.25 + n1 * 0.5), nu * 0.8);',
    '  c += vec3(0.95, 0.95, 0.86) * 1.5 * dq * (0.55 + 0.75 * texture(uMA, vec3(mq * 0.5, 4.0)).g) * (1.0 - nu * 0.8) + vec3(0.25, 0.3, 0.4) * pow(max(l, 0.0), 90.0) * 0.5 + vec3(0.06, 0.08, 0.13) * pow(max(l, 0.0), 6.0);',
  ].join('\n');

  // --- cuisson : ombre (profondeur vue de la lumière), puis lumière déposée dans la carte ---
  var VS_PROF = ENT + 'uniform mat4 uVP; uniform mat4 uM; layout(location=0) in vec3 aP;\nvoid main(){ gl_Position = uVP * (uM * vec4(aP, 1.0)); }';
  var FS_PROF = ENT + 'out vec4 oC;\nvoid main(){ oC = vec4(1.0); }';
  var VS_CUIT = ENT + 'uniform vec2 uT; layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=6) in vec2 aQ; layout(location=7) in vec4 aB;\nout vec3 vP; out vec3 vN; flat out float vB; out vec3 vK;\nvoid main(){ vP = aP; vN = aN.xyz; vB = aB.x; vK = aB.yzw; gl_PointSize = 1.0; gl_Position = vec4(aQ / 8.0 / uT * 2.0 - 1.0, 0.0, 1.0); if (aB.x < -0.5 && aN.w > 0.5) gl_Position = vec4(3.0, 3.0, 3.0, 1.0); }';
  var FS_CUIT = ENT + [
    'in vec3 vP; in vec3 vN; flat in float vB; in vec3 vK;',
    'uniform int uType; uniform vec3 uPos; uniform float uF; uniform mat4 uVP; uniform highp sampler2D uPr; uniform float uTail; uniform vec2 uPl; uniform float uRay;',
    'layout(location=0) out vec4 oC;', LAMPE,
    'float al(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }',
    'float lin(float z){ z = z * 2.0 - 1.0; return 2.0 * uPl.x * uPl.y / (uPl.y + uPl.x - z * (uPl.y - uPl.x)); }',
    'vec2 sp(int i, float n){ float f = float(i); return vec2(cos(f * 2.4), sin(f * 2.4)) * sqrt((f + 0.5) / n); }',
    'void main(){',
    '  vec3 N = normalize(vN);',
    // creux : coins des murs, du sol et du plafond
    '  if (uType == 3) { float o = 1.0; int b = int(vB + 0.5); float c = 5.5; if ((b & 1) > 0) o *= 1.0 - 0.42 * exp(-vK.x * c); if ((b & 2) > 0) o *= 1.0 - 0.42 * exp(-(1.0 - vK.x) * c); if ((b & 4) > 0) o *= 1.0 - 0.42 * exp(-vK.y * c); if ((b & 8) > 0) o *= 1.0 - 0.42 * exp(-(vK.z - vK.y) * c); oC = vec4(0.0, 0.0, 1.0 - o, 0.0); return; }',
    '  float pt = vB < -0.5 ? 1.0 : 0.0; vec3 P = vP + N * mix(0.018, 0.03, pt); float vis = 0.0; float a = al(floor(vP * 37.0)) * 6.2832; mat2 ro = mat2(cos(a), sin(a), -sin(a), cos(a));',
    '  if (uType == 2) {',
    '    float nl = dot(N, uPos); if (nl <= 0.0) { oC = vec4(0.0, uF > 1.5 ? max(nl + 0.5, 0.0) * 0.4 : 0.0, 0.0, 0.0); return; } vec4 q = uVP * vec4(P, 1.0); vec3 c = q.xyz * 0.5 + 0.5; float b = 0.0004;',
    '    for (int i = 0; i < 12; i++) { vec2 s = c.xy + ro * sp(i, 12.0) * uTail; vis += (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0) ? 1.0 : step(c.z - b, texture(uPr, s).r); }',
    '    vis /= 12.0; oC = uF > 1.5 ? vec4(vis * nl, nl, 0.0, 0.0) : uF > 0.5 ? vec4(0.0, 0.0, vis * nl * 0.7, 0.0) : vec4(0.0, vis * nl, 0.0, 0.0); return;',
    '  }',
    '  vec3 d = uPos - vP; float r2 = dot(d, d), r = sqrt(r2); d /= r; vec4 q = uVP * vec4(P, 1.0);',
    '  if (q.w < 0.05) vis = 1.0; else {',
    '    vec2 c = q.xy / q.w * 0.5 + 0.5; float dz = q.w - 0.03 - 0.012 * q.w;',
    '    if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0) vis = 1.0; else {',
    '      float bl = 0.0, nb = 0.0, k = uTail / q.w; for (int i = 0; i < 8; i++) { float z = lin(texture(uPr, c + ro * sp(i, 8.0) * k).r); if (z < dz) { bl += z; nb += 1.0; } }',
    '      if (nb < 0.5) vis = 1.0; else { bl /= nb; float e = clamp(k * (dz - bl) / bl * 1.4, 0.0012, k * 1.6); for (int i = 0; i < 16; i++) vis += step(dz, lin(texture(uPr, c + ro * sp(i, 16.0) * e).r)); vis /= 16.0; }',
    '    }',
    '  }',
    '  vis = mix(vis, max(vis, 0.22), pt); if (uType == 0) { float l = lampeEn(d, r2, N, uF) * vis; if (uRay < 0.5) l += uF * 0.8 / (r2 * 0.22 + 1.6) * (0.72 + 0.28 * dot(N, d)); oC = uRay > 0.5 ? vec4(0.0, 0.0, l, 0.0) : vec4(l, 0.0, 0.0, 0.0); }',
    '  else { float w = (max(dot(N, d), 0.0) * 0.9 + 0.1) / (1.0 + r2 * 0.22); oC = vec4(w * vis, w, 0.0, 0.0); }',
    '}',
  ].join('\n');
  var VS_PLEIN = ENT + 'layout(location=0) in vec2 aP; out vec2 vU;\nvoid main(){ vU = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }';
  var FS_FINCUIT = ENT + 'uniform sampler2D uA; uniform sampler2D uB; out vec4 oC;\nvoid main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(uA, p, 0), b = texelFetch(uB, p, 0); float ao = b.y > 0.0001 ? mix(0.2, 1.0, smoothstep(0.0, 0.92, b.x / b.y)) : 1.0; ao *= 1.0 - b.z; a.x *= 1.2 / (1.0 + a.x * 0.55); oC = vec4(sqrt(clamp(a.x * 0.5, 0.0, 1.0)), sqrt(clamp(a.y, 0.0, 1.0)), ao, sqrt(clamp(a.z * 0.5, 0.0, 1.0))); }';

  // --- image finale ---
  var FS_BAS = ENT + 'uniform sampler2D uI; uniform vec2 uE; uniform float uSeuil; in vec2 vU; out vec4 oC;\nvec3 l(vec2 o){ return min(texture(uI, vU + o * uE).rgb, vec3(12.0)); }\nvoid main(){ vec3 c = l(vec2(0)) * 0.25 + (l(vec2(1, 1)) + l(vec2(-1, 1)) + l(vec2(1, -1)) + l(vec2(-1, -1))) * 0.125 + (l(vec2(1.8, 0)) + l(vec2(-1.8, 0)) + l(vec2(0, 1.8)) + l(vec2(0, -1.8))) * 0.0625; if (uSeuil > 0.0) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(uSeuil, uSeuil * 2.6, m); } oC = vec4(c, 1.0); }';
  var FS_HAUT = ENT + 'uniform sampler2D uI; uniform vec2 uE; in vec2 vU; out vec4 oC;\nvoid main(){ vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uI, vU + vec2(x, y) * uE * 1.3).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); oC = vec4(c / 16.0, 1.0); }';
  var LINEAIRE = 'float z(vec2 u){ float d = texture(uPr, u).r * 2.0 - 1.0; return 2.0 * uPl.x * uPl.y / (uPl.y + uPl.x - d * (uPl.y - uPl.x)); }\n';
  var FS_AO = ENT + [
    'uniform highp sampler2D uPr; uniform vec2 uE; uniform vec2 uF; uniform vec2 uPl; in vec2 vU; out vec4 oC;', LINEAIRE,
    'vec3 p(vec2 u){ float d = z(u); return vec3((u * 2.0 - 1.0) * uF * d, -d); }',
    'void main(){ vec3 P = p(vU); if (-P.z > 40.0) { oC = vec4(1.0); return; }',
    '  vec3 r = p(vU + vec2(uE.x, 0)) - P, l = P - p(vU - vec2(uE.x, 0)), h = p(vU + vec2(0, uE.y)) - P, b = P - p(vU - vec2(0, uE.y)); vec3 dx = abs(r.z) < abs(l.z) ? r : l, dy = abs(h.z) < abs(b.z) ? h : b; vec3 N = normalize(cross(dx, dy));',
    '  float a = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) * 6.2832, o = 0.0, ray = 0.42; vec2 e = ray / (uF * -P.z) * 0.5; e = min(e, vec2(0.14));',
    '  for (int i = 0; i < 9; i++) { float f = (float(i) + 0.6) / 9.0, t = a + float(i) * 2.4; vec3 q = p(vU + vec2(cos(t), sin(t)) * f * e) - P; float d2 = dot(q, q), v = dot(q, N) - 0.012 - 0.002 * -P.z; o += max(0.0, v) / (d2 + 0.012) * smoothstep(ray * ray * 1.6, 0.0, d2); }',
    '  oC = vec4(clamp(1.0 - o * 0.07, 0.0, 1.0)); }',
  ].join('\n');
  var FS_FLOU = ENT + 'uniform sampler2D uI; uniform highp sampler2D uPr; uniform vec2 uE; uniform vec2 uPl; in vec2 vU; out vec4 oC;\n' + LINEAIRE + 'void main(){ float z0 = z(vU), s = 0.0, w = 0.0; for (int i = -2; i <= 2; i++) { vec2 u = vU + uE * float(i) * 1.2; float k = exp(-float(i * i) * 0.2) * step(abs(z(u) - z0), 0.03 * z0 + 0.03); s += texture(uI, u).r * k; w += k; } oC = vec4(s / max(w, 0.001)); }';
  // anticrénelage de l'image finie, quand la carte graphique ne le fait pas elle-même
  var FS_LISSE = ENT + [
    'uniform sampler2D uI; uniform vec2 uE; in vec2 vU; out vec4 oC;', 'float l(vec2 o){ return dot(texture(uI, vU + o * uE).rgb, vec3(0.299, 0.587, 0.114)); }',
    'void main(){ vec3 c = texture(uI, vU).rgb; float a = l(vec2(-1, -1)), b = l(vec2(1, -1)), d = l(vec2(-1, 1)), e = l(vec2(1, 1)), m = dot(c, vec3(0.299, 0.587, 0.114)); float mn = min(m, min(min(a, b), min(d, e))), mx = max(m, max(max(a, b), max(d, e)));',
    '  if (mx - mn < max(0.02, mx * 0.09)) { oC = vec4(c, 1.0); return; }',
    '  vec2 g = vec2(-((a + b) - (d + e)), (a + d) - (b + e)); float r = max((a + b + d + e) * 0.03125, 0.0078125); g = clamp(g / (min(abs(g.x), abs(g.y)) + r), -8.0, 8.0) * uE;',
    '  vec3 A = 0.5 * (texture(uI, vU + g * (1.0 / 3.0 - 0.5)).rgb + texture(uI, vU + g * (2.0 / 3.0 - 0.5)).rgb), B = A * 0.5 + 0.25 * (texture(uI, vU - g * 0.5).rgb + texture(uI, vU + g * 0.5).rgb); float lb = dot(B, vec3(0.299, 0.587, 0.114)); oC = vec4(lb < mn || lb > mx ? A : B, 1.0); }',
  ].join('\n');
  function fragmentFin(ao) {
    return ENT + (ao ? '#define AO\n' : '') + [
    'uniform sampler2D uI; uniform sampler2D uHa; uniform sampler2D uAO; uniform float uT; uniform float uForce; in vec2 vU; out vec4 oC;', TON,
    'void main(){ vec3 c = texture(uI, vU).rgb;',
    '#ifdef AO', '  float o = texture(uAO, vU).r; float lu = dot(c, vec3(0.33)); c *= mix(o, 1.0, clamp(lu * 0.45 - 0.1, 0.0, 0.75));', '#endif',
    '  c += texture(uHa, vU).rgb * uForce; vec2 q = vU - 0.5; c *= 1.0 - dot(q, q) * 0.42; c = ton(c);',
    '  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uT * 7.0) * 60.0, vec2(0.06711056, 0.00583715)))) - 0.5; c += g * (0.010 + 0.012 * (1.0 - c.g)); oC = vec4(c, 1.0); }',
  ].join('\n');
  }

  // Programmes : lancer() compile sans attendre (plusieurs à la fois), finir() lit le résultat.
  function lancer(gl, vs, fs, noms) {
    var p = gl.createProgram(), S = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p);
    return { p: p, u: null, s: S, noms: noms };
  }
  function finir(gl, P) {
    if (!P || P.u) return P;
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { window.CED_GL.erreur = [gl.getProgramInfoLog(P.p), gl.getShaderInfoLog(P.s[0]), gl.getShaderInfoLog(P.s[1])].join('\n').slice(0, 1500); return null; }
    P.s.forEach(function (s) { gl.deleteShader(s); });
    P.u = {}; P.noms.forEach(function (n) { P.u[n] = gl.getUniformLocation(P.p, n); });
    return P;
  }

  // Dépose la lumière fixe d'un lieu dans une texture. ctx : outils du moteur ; plan : voir M.cuire.
  function cuisiner(ctx, plan) {
    var gl = ctx.gl, l = plan.l, h = plan.h, haut = ctx.niveau === 2, S1 = haut ? 768 : 512, S2 = Math.min(haut ? 4096 : 2048, ctx.texMax), S3 = 256;
    var pC = ctx.pC, pF = ctx.pF, pP = ctx.pProf;
    if (!pC || !pF) return null;
    var t1 = ctx.texture2D(l, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST), t2 = ctx.texture2D(l, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST);
    var f1 = ctx.cadre(t1); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    var f2 = ctx.cadre(t2); gl.clear(gl.COLOR_BUFFER_BIT);
    function carteProf(S) { var t = ctx.texture2D(S, S, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST); return { t: t, f: ctx.cadre(null, t), S: S }; }
    var pr = carteProf(S1), pv = carteProf(S3), pd = carteProf(S2);
    // sommets des sols, murs et plafonds : 14 flottants (position 3, normale 4, case × 8 2, bord u v haut 4, libre)
    var vao = gl.createVertexArray(), vb = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, plan.faces, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 4, 12], [6, 2, 28], [7, 4, 36]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 56, a[2]); });
    gl.bindVertexArray(null);
    gl.disable(gl.CULL_FACE);
    var V = new Float32Array(16), Pp = new Float32Array(16), VPl = new Float32Array(16), ident = mat.identite();
    function profondeur(carte, lots) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, carte.f); gl.viewport(0, 0, carte.S, carte.S); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(pP.p); gl.uniformMatrix4fv(pP.u.uVP, false, VPl); gl.uniformMatrix4fv(pP.u.uM, false, ident);
      for (var i = 0; i < lots.length; i++) if (lots[i] && lots[i].n) { gl.bindVertexArray(lots[i].vao); gl.drawElements(gl.TRIANGLES, lots[i].n, lots[i].type, 0); }
    }
    function deposer(f, carte, type, pos, force, tail, pieces, ray) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, l, h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(pC.p); gl.uniform2f(pC.u.uT, l, h); gl.uniform1i(pC.u.uType, type); gl.uniform3f(pC.u.uPos, pos[0], pos[1], pos[2]); gl.uniform1f(pC.u.uF, force); gl.uniform1f(pC.u.uTail, tail); gl.uniform1f(pC.u.uRay, ray ? 1 : 0);
      gl.uniform2f(pC.u.uPl, 0.05, 14); gl.uniformMatrix4fv(pC.u.uVP, false, VPl);
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, carte ? carte.t : ctx.texVide); gl.uniform1i(pC.u.uPr, 7);
      for (var i = 0; i < pieces.length; i++) {
        var q = pieces[i];
        if (q.fn) { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, q.f0, q.fn); }
        if (type !== 3) for (var j = 0; j < q.lots.length; j++) if (q.lots[j]) { gl.bindVertexArray(q.lots[j].vao); gl.vertexAttrib4f(7, -1, 0, 0, 0); gl.drawArrays(gl.POINTS, 0, q.lots[j].sommets); }
      }
    }
    function versLeBas(x, y, z) { mat.perspective(Pp, 2.48, 1, 0.05, 14); mat.vue(V, x, y, z, 0, -1.5707963); mat.mul(VPl, Pp, V); }
    function directionnelle(d, marge) {
      // cadre orthographique qui contient le lieu, vu de la direction d
      var lac = Math.atan2(-d[0], d[2]), tan = -Math.asin(d[1]), mn = plan.min, mx = plan.max, c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
      mat.vue(V, c[0], c[1], c[2], lac, tan);
      var a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
      for (var i = 0; i < 8; i++) { var x = i & 1 ? mx[0] : mn[0], y = i & 2 ? mx[1] : mn[1], z = i & 4 ? mx[2] : mn[2]; for (var k = 0; k < 3; k++) { var v = V[k] * x + V[4 + k] * y + V[8 + k] * z + V[12 + k]; a[k] = Math.min(a[k], v); b[k] = Math.max(b[k], v); } }
      var lx = b[0] - a[0] + marge, ly = b[1] - a[1] + marge, lz = b[2] - a[2] + 2;
      Pp.fill(0); Pp[0] = 2 / lx; Pp[5] = 2 / ly; Pp[10] = -2 / lz; Pp[12] = -(a[0] + b[0]) / lx; Pp[13] = -(a[1] + b[1]) / ly; Pp[14] = (a[2] + b[2]) / lz; Pp[15] = 1;
      mat.mul(VPl, Pp, V);
      return 1 / Math.max(lx, ly);
    }
    var i, j, q, ech;
    for (i = 0; i < plan.pieces.length; i++) {
      q = plan.pieces[i];
      for (j = 0; j < q.lampes.length; j++) { var La = q.lampes[j]; versLeBas(La[0], La[1], La[2]); profondeur(pr, q.opaques); deposer(f1, pr, 0, La, La[3], 0.045, [q], La[4]); }
      for (j = 0; j < q.virtuelles.length; j++) { var Vi = q.virtuelles[j]; versLeBas(Vi[0], Vi[1], Vi[2]); profondeur(pv, q.opaques); deposer(f2, pv, 1, Vi, 1, 0.1, [q]); }
    }
    deposer(f2, null, 3, [0, 0, 0], 0, 0, plan.pieces);                       // coins
    // lune partout ; lueur de la rue par les fenêtres seulement ; ciel (creux) dehors
    ech = directionnelle(LUNE, 2); profondeur(pd, plan.lots); deposer(f1, pd, 2, LUNE, 0, 0.05 * ech, plan.pieces);
    var dedans = plan.pieces.filter(function (p) { return !p.dehors; }), dehors = plan.pieces.filter(function (p) { return p.dehors; });
    if (plan.rue) { ech = directionnelle(RUE, 2); profondeur(pd, plan.lots); deposer(f1, pd, 2, RUE, 1, 0.07 * ech, dedans); }
    for (i = 0; i < 14; i++) {
      var an = i * 2.39996, yy = 0.25 + 0.72 * (i + 0.5) / 14, rr = Math.sqrt(1 - yy * yy), D = norme([Math.cos(an) * rr, yy, Math.sin(an) * rr]);
      ech = directionnelle(D, 2); profondeur(pd, plan.lots); deposer(f2, pd, 2, D, 2, 0.25 * ech, dehors);
    }
    // mise au format
    var tf = ctx.texture2D(l, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), ff = ctx.cadre(tf);
    gl.disable(gl.BLEND);
    ctx.passe(pF, ff, l, h, ['uA', t1, 'uB', t2]); ctx.tirer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    [f1, f2, ff, pr.f, pv.f, pd.f].forEach(function (f) { gl.deleteFramebuffer(f); }); [t1, t2, pr.t, pv.t, pd.t].forEach(function (t) { gl.deleteTexture(t); });
    gl.deleteVertexArray(vao); gl.deleteBuffer(vb);
    gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST);
    return { t: tf, l: l, h: h };
  }

  function creer(canvas, options) {
    options = options || {};
    var gl = null, Geo = window.CED_GEO.Geo, OCT = window.CED_GEO.OCT, MAT = window.CED_MATIERES, IMG = window.CED_IMAGES;
    try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!options.capture }); } catch (e) { gl = null; }
    if (!gl) return null;
    var M = { gl: gl, mat: mat, perdu: false, lumMax: MAX_LUM, niveau: 0, lissage: 4, logiciel: false, nom: '' };   // lissage : 4 (matériel) ou 0 (image finie)
    try { var dbg = gl.getExtension('WEBGL_debug_renderer_info'); M.nom = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch (e) { M.nom = ''; }
    M.logiciel = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(M.nom);
    var flottant = !!gl.getExtension('EXT_color_buffer_float'), texMax = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    M.hdr = flottant && !M.logiciel;
    var voulu = options.qualite === undefined ? 2 : options.qualite;
    if (!M.hdr) voulu = 0;

    var U_MONDE = ['uVP', 'uM', 'uAmb', 'uTeinte', 'uPlus', 'uLM', 'uCuit', 'uLMt', 'uCam', 'uBrume', 'uDens', 'uT', 'uAlerte', 'uLampe', 'uTL', 'uNiv', 'uMA', 'uMB', 'uAt', 'uTa', 'uNA', 'uLa', 'uNL', 'uLP', 'uLD', 'uLC', 'uLY', 'uOmb', 'uOV', 'uO0', 'uO1', 'uNO'];
    var U_VERRE = ['uVP', 'uCam', 'uTL', 'uLampe', 'uNA', 'uLa', 'uNL', 'uLP', 'uLC'];
    function prog(v, f, n) { return finir(gl, lancer(gl, v, f, n)); }
    // jeux de programmes par niveau de qualité, fabriqués à la demande
    var jeux = [null, null, null];
    function lancerJeu(q) {
      var d = q === 0 ? ['SIMPLE', 'DIRECT'] : q === 2 ? ['OMBRES'] : [];
      var J = { fixe: lancer(gl, VS_FIXE, fragment(d), U_MONDE), obj: lancer(gl, VS_OBJ, fragment(d.concat('OBJ')), U_MONDE), inst: lancer(gl, VS_INST, fragment(d), U_MONDE),
        verreFixe: lancer(gl, VS_VERRE_FIXE, fragmentVerre(d), U_VERRE), verre: lancer(gl, VS_VERRE, fragmentVerre(d), U_VERRE),
        ciel: lancer(gl, VS_CIEL, ENT + FS_CIEL.replace('void main(){', (q === 0 ? TON : '') + 'void main(){') + (q === 0 ? '\n  oC = vec4(ton(c), 1.0);\n}' : '\n  oC = vec4(c, 1.0);\n}'), ['uAv', 'uDr', 'uHt', 'uFov', 'uLune', 'uT', 'uHorizon', 'uMA']) };
      return J;
    }
    function jeu(q) {
      if (jeux[q] && jeux[q].pret) return jeux[q];
      var J = jeux[q] || lancerJeu(q);
      for (var k in J) if (k !== 'pret' && !finir(gl, J[k])) { jeux[q] = null; return null; }
      J.pret = true; jeux[q] = J;
      return J;
    }
    gl.getExtension('KHR_parallel_shader_compile');
    jeux[voulu] = lancerJeu(voulu);
    var pMat = MAT.lancer(gl, lancer), pVoile = lancer(gl, VS_VOILE, FS_VOILE, ['uVP']), pHalo = lancer(gl, VS_HALO, FS_HALO, ['uVP', 'uD', 'uH']), pTache = lancer(gl, VS_TACHE, FS_TACHE, ['uVP']), pProf = lancer(gl, VS_PROF, FS_PROF, ['uVP', 'uM']);
    var pCuisson = flottant && !M.logiciel ? [lancer(gl, VS_CUIT, FS_CUIT, ['uT', 'uType', 'uPos', 'uF', 'uVP', 'uPr', 'uTail', 'uPl', 'uRay']), lancer(gl, VS_PLEIN, FS_FINCUIT, ['uA', 'uB'])] : null;
    var pPost = voulu ? lancerFin() : null;
    // pendant que la carte graphique compile, on peint les images
    var toile = IMG.peindre(Math.min(texMax, M.logiciel ? 1024 : voulu === 2 ? 4096 : 2048));
    var P = jeu(voulu);
    if (!P && voulu) { voulu = 0; P = jeu(0); }
    if (!P || ![pVoile, pHalo, pTache, pProf].every(function (p) { return finir(gl, p); })) return null;
    M.niveau = voulu;

    // matières en relief et images peintes
    var cote = M.logiciel ? 64 : voulu === 2 ? 512 : voulu === 1 ? 256 : 128;
    var matieres = MAT.fabriquer(gl, pMat.map(function (p) { return finir(gl, p); }), cote);
    if (!matieres) return null;
    var texImg = gl.createTexture();
    (function () {
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texImg);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, toile);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      var an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    })();
    var texVide = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texVide); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 255, 0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    var W = 1, H = 1, dprCourant = 1;
    var VP = new Float32Array(16), Vue = new Float32Array(16), Proj = new Float32Array(16), PRES = 0.07, LOIN = 220;
    var cam = { x: 0, y: 0, z: 0, lacet: 0, tangage: 0, fov: 1.2 };
    var av = [0, 0, -1], dr = [1, 0, 0], ht = [0, 1, 0];
    var temps = 0, brume = [0.02, 0.03, 0.06], densite = 0.02, alerte = 0;

    // lumières mobiles
    var nLum = 0, LP = new Float32Array(MAX_LUM * 4), LD = new Float32Array(MAX_LUM * 4), LC = new Float32Array(MAX_LUM * 4), LY = new Float32Array(MAX_LUM);
    var ombres = new Uint8Array(OMBRE_N * MAX_LUM), texOmb = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texOmb);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, OMBRE_N, MAX_LUM, 0, gl.RED, gl.UNSIGNED_BYTE, ombres);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // --- cibles de rendu ---
    function texture2D(l, h, interne, format, type, filtre) {
      var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, interne, l, h, 0, format, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtre); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtre);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function cadre(couleur, profondeur) {
      var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      if (couleur) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, couleur, 0); else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
      if (profondeur) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, profondeur, 0);
      return f;
    }
    var plein = gl.createVertexArray(), pleinVb = gl.createBuffer();
    gl.bindVertexArray(plein); gl.bindBuffer(gl.ARRAY_BUFFER, pleinVb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    function passe(p, f, l, h, textures) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, l, h); gl.useProgram(p.p);
      for (var i = 0; i < textures.length; i += 2) { gl.activeTexture(gl.TEXTURE7 + i / 2); gl.bindTexture(gl.TEXTURE_2D, textures[i + 1]); gl.uniform1i(p.u[textures[i]], 7 + i / 2); }
    }
    function tirer() { gl.bindVertexArray(plein); gl.drawArrays(gl.TRIANGLES, 0, 3); }

    var C = null;                        // cibles de l'image
    function lancerFin() { var N5 = ['uI', 'uHa', 'uAO', 'uT', 'uForce']; return { bas: lancer(gl, VS_PLEIN, FS_BAS, ['uI', 'uE', 'uSeuil']), haut: lancer(gl, VS_PLEIN, FS_HAUT, ['uI', 'uE']), ao: lancer(gl, VS_PLEIN, FS_AO, ['uPr', 'uE', 'uF', 'uPl']), flou: lancer(gl, VS_PLEIN, FS_FLOU, ['uI', 'uPr', 'uE', 'uPl']), lisse: lancer(gl, VS_PLEIN, FS_LISSE, ['uI', 'uE']), fin: lancer(gl, VS_PLEIN, fragmentFin(false), N5), finAO: lancer(gl, VS_PLEIN, fragmentFin(true), N5) }; }
    function libererCibles() {
      if (!C) return;
      [C.fs === C.fr ? null : C.fs, C.fr, C.ff].concat(C.fh, C.fa).forEach(function (f) { if (f) gl.deleteFramebuffer(f); });
      [C.tc, C.td, C.tf].concat(C.th, C.ta).forEach(function (t) { if (t) gl.deleteTexture(t); });
      [C.rc, C.rd].forEach(function (r) { if (r) gl.deleteRenderbuffer(r); });
      C = null;
    }
    function preparerCibles() {
      if (M.niveau === 0) { libererCibles(); return true; }
      var l = canvas.width, h = canvas.height, ao = M.niveau === 2, ech = Math.min(M.lissage, gl.getParameter(gl.MAX_SAMPLES));
      if (C && C.l === l && C.h === h && C.ao === ao && C.ech === ech) return true;
      libererCibles();
      if (!pPost) pPost = lancerFin();
      for (var k in pPost) if (!finir(gl, pPost[k])) return false;
      var F = gl.R11F_G11F_B10F, fo = gl.RGB, ty = gl.HALF_FLOAT;
      C = { l: l, h: h, ao: ao, ech: ech, tf: null, ff: null, fh: [], th: [], fa: [], ta: [], tl: [], rc: null, rd: null, fs: null };
      C.tc = texture2D(l, h, F, fo, ty, gl.LINEAR); C.td = ao || ech < 2 ? texture2D(l, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST) : null;
      C.fr = cadre(C.tc, C.td);
      var bon = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      if (ech < 2) { C.fs = C.fr; C.tf = texture2D(l, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); C.ff = cadre(C.tf); } else {
      C.rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, C.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ech, F, l, h);
      C.rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, C.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ech, gl.DEPTH_COMPONENT24, l, h);
      C.fs = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, C.fs);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, C.rc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, C.rd);
      bon = bon && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      }
      var lw = l, lh = h, i;
      for (i = 0; i < 4; i++) { lw = Math.max(1, lw >> 1); lh = Math.max(1, lh >> 1); C.th.push(texture2D(lw, lh, F, fo, ty, gl.LINEAR)); C.fh.push(cadre(C.th[i])); C.tl.push([lw, lh]); }
      if (ao) { C.al = Math.max(1, l >> 1); C.ah = Math.max(1, h >> 1); for (i = 0; i < 2; i++) { C.ta.push(texture2D(C.al, C.ah, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR)); C.fa.push(cadre(C.ta[i])); } }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!bon) { libererCibles(); return false; }
      return true;
    }

    // Lumière fixe d'un lieu. plan : { l, h (taille de la carte), faces (Float32Array), pieces: [{ lots, opaques, f0, fn, lampes: [[x, y, z, force, rue ?]], virtuelles: [[x, y, z]], dehors }], lots, min, max, rue }
    M.peutCuire = flottant && !M.logiciel;
    M.cuire = function (plan) { return M.peutCuire ? cuisiner({ gl: gl, pC: pCuisson && finir(gl, pCuisson[0]), pF: pCuisson && finir(gl, pCuisson[1]), niveau: M.niveau, texMax: texMax, texture2D: texture2D, cadre: cadre, passe: passe, tirer: tirer, pProf: pProf, texVide: texVide }, plan) : null; };
    M.libererCuisson = function (c) { if (c) gl.deleteTexture(c.t); };

    // --- formes simples, par paquets ---
    function forme(remplir) {
      var g = new Geo(); remplir(g);
      var n = g.n, pos = new Float32Array(n * 6), k;
      for (k = 0; k < n; k++) { pos[k * 6] = g.f[k * 10]; pos[k * 6 + 1] = g.f[k * 10 + 1]; pos[k * 6 + 2] = g.f[k * 10 + 2]; pos[k * 6 + 3] = g.s[k * OCT + 12] / 127; pos[k * 6 + 4] = g.s[k * OCT + 13] / 127; pos[k * 6 + 5] = g.s[k * OCT + 14] / 127; }
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.idx), gl.STATIC_DRAW);
      var inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, MAX_INST * 56, gl.DYNAMIC_DRAW);
      for (k = 0; k < 3; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, 56, k * 16); gl.vertexAttribDivisor(2 + k, 1); }
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, 56, 48); gl.vertexAttribDivisor(5, 1);
      gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.UNSIGNED_BYTE, true, 56, 52); gl.vertexAttribDivisor(6, 1);
      gl.bindVertexArray(null);
      var buf = new ArrayBuffer(MAX_INST * 56);
      return { vao: vao, inst: inst, n: g.idx.length, buf: buf, f: new Float32Array(buf), o: new Uint8Array(buf), nb: 0 };
    }
    var formes = {
      boite: forme(function (g) { g.boite(0, 0, 0, 1, 1, 1, 63, 0); }),
      cylindre: forme(function (g) { g.fin = 0; g.cylindre(0, -0.5, 0, 0.5, 0.5, 1, 12, 3); }),
      boule: forme(function (g) { g.fin = 0; g.boule(0, 0, 0, 0.5, 0.5, 0.5, 12, 7); }),
    };
    M.perdues = 0;
    function instance(F, m, r, v, b, lr, lv, lb, emissif, matiere) {
      if (F.nb >= MAX_INST) { M.perdues++; return; }
      var k = F.nb * 14, q = F.nb * 56;
      F.f[k] = m[0]; F.f[k + 1] = m[4]; F.f[k + 2] = m[8]; F.f[k + 3] = m[12];
      F.f[k + 4] = m[1]; F.f[k + 5] = m[5]; F.f[k + 6] = m[9]; F.f[k + 7] = m[13];
      F.f[k + 8] = m[2]; F.f[k + 9] = m[6]; F.f[k + 10] = m[10]; F.f[k + 11] = m[14];
      F.o[q + 48] = Math.min(1, r) * 255; F.o[q + 49] = Math.min(1, v) * 255; F.o[q + 50] = Math.min(1, b) * 255; F.o[q + 51] = Math.min(1, emissif || 0) * 255;
      F.o[q + 52] = Math.min(255, lr * 127.5); F.o[q + 53] = Math.min(255, lv * 127.5); F.o[q + 54] = Math.min(255, lb * 127.5); F.o[q + 55] = matiere || 0;
      F.nb++;
    }
    M.boite = function (m, r, v, b, lr, lv, lb, e, ma) { instance(formes.boite, m, r, v, b, lr, lv, lb, e, ma); };
    M.cylindre = function (m, r, v, b, lr, lv, lb, e, ma) { instance(formes.cylindre, m, r, v, b, lr, lv, lb, e, ma); };
    M.boule = function (m, r, v, b, lr, lv, lb, e, ma) { instance(formes.boule, m, r, v, b, lr, lv, lb, e, ma); };

    // voiles (triangles additifs), halos, taches d'ombre, vitres mobiles
    function tampon(octets, pas, attributs) {
      var b = new ArrayBuffer(octets), vao = gl.createVertexArray(), vb = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, octets, gl.DYNAMIC_DRAW);
      attributs.forEach(function (a, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[0], a[1], a[2], pas, a[3]); });
      gl.bindVertexArray(null);
      return { f: new Float32Array(b), o: new Uint8Array(b), n: 0,
        envoyer: function () { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(b, 0, this.n * pas)); gl.drawArrays(gl.TRIANGLES, 0, this.n); } };
    }
    var FL = gl.FLOAT, UB = gl.UNSIGNED_BYTE, A3 = [[4, FL, false, 0], [4, UB, true, 16], [2, FL, false, 20]];
    var tVoile = tampon(MAX_VOILE * 16, 16, [[3, FL, false, 0], [4, UB, true, 12]]), tHalo = tampon(MAX_HALO * 6 * 28, 28, A3), tTache = tampon(MAX_TACHE * 6 * 28, 28, A3);
    var tVitre = tampon(MAX_VITRE * 6 * 40, 40, [[3, FL, false, 0], [3, FL, false, 12], [4, FL, false, 24]]);

    M.geo = function () { var g = new Geo(); g.fin = M.logiciel ? 0 : 1; return g; };
    // Envoie une géométrie fixe à la carte graphique.
    M.lot = function (g) {
      if (!g.n) return null;
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(g.buf, 0, g.n * OCT), gl.STATIC_DRAW);
      [[3, FL, false, 0], [4, gl.BYTE, true, 12], [4, UB, true, 16], [4, UB, true, 20], [4, UB, true, 24], [2, FL, false, 28], [2, gl.UNSIGNED_SHORT, false, 36]].forEach(function (a, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[0], a[1], a[2], OCT, a[3]); });
      var ni = g.idx.length, nv = g.vidx.length, grand = g.n > 65535, T = grand ? new Uint32Array(ni + nv) : new Uint16Array(ni + nv);
      T.set(g.idx, 0); T.set(g.vidx, ni);
      var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, T, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao: vao, vb: vb, ib: ib, n: ni, nv: nv, type: grand ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, pas: grand ? 4 : 2, min: g.min.slice(), max: g.max.slice(), sommets: g.n, lampes: null, tl: null, niv: 0 };
    };
    M.liberer = function (lot) { if (!lot) return; gl.deleteVertexArray(lot.vao); gl.deleteBuffer(lot.vb); gl.deleteBuffer(lot.ib); };

    M.taille = function (l, h, dpr) {
      dprCourant = dpr || 1; W = Math.max(1, l); H = Math.max(1, h);
      var pw = Math.max(1, Math.round(W * dprCourant)), ph = Math.max(1, Math.round(H * dprCourant));
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    };
    // Change de niveau (0 à 2) ; rend le niveau obtenu.
    M.qualite = function (n) {
      n = Math.max(0, Math.min(2, n | 0));
      if (!M.hdr) n = 0;
      for (; n >= 0; n--) { var J = jeu(n); if (J) { P = J; M.niveau = n; break; } }
      return M.niveau;
    };

    var TL0 = [1.0, 0.86, 0.64], cuisson = null, listeLa = new Float32Array(MAX_LAMPES * 4), nLa = 0, derniere = null;
    M.cuisson = function (c) { cuisson = c || null; };
    // les lampes les plus proches de la caméra, pour le relief et les reflets
    function choisirLampes(L) {
      if (L === derniere) return;
      derniere = L; nLa = 0;
      if (!L) return;
      var n = L.length / 4, i, j, max = M.niveau === 2 ? MAX_LAMPES : 4, d = [];
      for (i = 0; i < n; i++) { var dx = L[i * 4] - cam.x - av[0] * 2, dz = L[i * 4 + 2] - cam.z - av[2] * 2; d.push([dx * dx + dz * dz, i]); }
      if (n > max) d.sort(function (a, b) { return a[0] - b[0]; });
      nLa = Math.min(n, max);
      for (i = 0; i < nLa; i++) for (j = 0; j < 4; j++) listeLa[i * 4 + j] = L[d[i][1] * 4 + j];
    }
    function uniformesMonde(p) {
      var u = p.u;
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3f(u.uCam, cam.x, cam.y, cam.z);
      gl.uniform3f(u.uBrume, brume[0], brume[1], brume[2]); gl.uniform1f(u.uDens, densite); gl.uniform1f(u.uT, temps); gl.uniform1f(u.uAlerte, alerte);
      gl.uniform1i(u.uNL, Math.min(nLum, M.lumMax)); gl.uniform4fv(u.uLP, LP); gl.uniform4fv(u.uLD, LD); gl.uniform4fv(u.uLC, LC); gl.uniform1fv(u.uLY, LY);
      gl.uniform1i(u.uOmb, 0); gl.uniform1i(u.uMA, 1); gl.uniform1i(u.uMB, 2); gl.uniform1i(u.uAt, 3); gl.uniform1i(u.uLM, 4); gl.uniform1fv(u.uTa, MAT.TAILLE);
      gl.uniform1i(u.uO0, 5); gl.uniform1i(u.uO1, 6); gl.uniform1i(u.uNO, nOmbres); if (u.uOV) gl.uniformMatrix4fv(u.uOV, false, matOmbres);
      gl.uniform1f(u.uLampe, 1); gl.uniform3f(u.uTL, TL0[0], TL0[1], TL0[2]); gl.uniform1i(u.uNA, 0); gl.uniform1f(u.uNiv, 0);
      if (u.uCuit) gl.uniform1f(u.uCuit, cuisson ? 1 : 0);
      if (u.uLMt) gl.uniform2f(u.uLMt, cuisson ? cuisson.l : 1, cuisson ? cuisson.h : 1);
    }
    var pret = false, texOmbres = [], fOmbres = [], nOmbres = 0, matOmbres = new Float32Array(32), ident = mat.identite();

    M.debut = function (c) {
      cam.x = c.x; cam.y = c.y; cam.z = c.z; cam.lacet = c.lacet; cam.tangage = c.tangage; cam.fov = c.fov || 1.25;
      temps = c.temps || 0; alerte = c.alerte || 0;
      if (c.brume) brume = c.brume;
      if (c.densite !== undefined) densite = c.densite;
      if (!preparerCibles()) { M.hdr = false; M.qualite(0); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, C ? C.fs : null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.depthMask(true); gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      mat.perspective(Proj, cam.fov, canvas.width / canvas.height, PRES, LOIN);
      mat.vue(Vue, cam.x, cam.y, cam.z, cam.lacet, cam.tangage);
      mat.mul(VP, Proj, Vue);
      var cy = Math.cos(cam.lacet), sy = Math.sin(cam.lacet), cp = Math.cos(cam.tangage), sp = Math.sin(cam.tangage);
      av = [sy * cp, sp, -cy * cp]; dr = [cy, 0, sy]; ht = [dr[1] * av[2] - dr[2] * av[1], dr[2] * av[0] - dr[0] * av[2], dr[0] * av[1] - dr[1] * av[0]];
      nLum = 0; tVoile.n = tHalo.n = tTache.n = tVitre.n = 0; nOmbres = 0; derniere = null;
      formes.boite.nb = formes.cylindre.nb = formes.boule.nb = 0;
      pret = false;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, matieres.a); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, matieres.b);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texImg);
      if (c.ciel !== false) {
        gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
        var pc = P.ciel; gl.useProgram(pc.p);
        var th = Math.tan(cam.fov / 2);
        gl.uniform3fv(pc.u.uAv, av); gl.uniform3fv(pc.u.uDr, dr); gl.uniform3fv(pc.u.uHt, ht);
        gl.uniform2f(pc.u.uFov, th * canvas.width / canvas.height, th);
        gl.uniform3f(pc.u.uLune, LUNE[0], LUNE[1], LUNE[2]); gl.uniform1f(pc.u.uT, temps); gl.uniform1i(pc.u.uMA, 1);
        gl.uniform3f(pc.u.uHorizon, brume[0] * 1.5 + 0.012, brume[1] * 1.5 + 0.014, brume[2] * 1.5 + 0.026);
        tirer();
        gl.depthMask(true);
      }
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.BLEND);
    };

    // Lumière mobile. cosCone ≤ −2 : lumière ronde. ombre : distances (m) dans OMBRE_N directions, ou null.
    M.lumiere = function (x, y, z, dx, dy, dz, cosCone, portee, r, v, b, ombre, sol) {
      if (nLum >= M.lumMax) return false;
      var k = nLum * 4;
      LP[k] = x; LP[k + 1] = y; LP[k + 2] = z; LP[k + 3] = portee;
      LD[k] = dx; LD[k + 1] = dy; LD[k + 2] = dz; LD[k + 3] = cosCone;
      LC[k] = r; LC[k + 1] = v; LC[k + 2] = b; LC[k + 3] = ombre ? nLum : -1;
      LY[nLum] = sol === undefined ? y - 1.4 : sol;
      if (ombre) for (var i = 0; i < OMBRE_N; i++) ombres[nLum * OMBRE_N + i] = Math.min(255, ombre[i] * 12.75);
      nLum++;
      return true;
    };
    M.OMBRE_N = OMBRE_N;
    // Ombres des meubles et des personnages pour les deux premières lumières (haute qualité). lots : pièces proches ; mailles : [{ lot, m }].
    M.ombresMobiles = function (lots, mailles) {
      nOmbres = 0;
      if (M.niveau !== 2 || !nLum) return;
      var i, j, n = Math.min(2, nLum), S = 1024, Pr = new Float32Array(16), Vu = new Float32Array(16), R = new Float32Array(16);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.5, 4);
      for (i = 0; i < n; i++) {
        if (!texOmbres[i]) { texOmbres[i] = texture2D(S, S, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST); fOmbres[i] = cadre(null, texOmbres[i]); }
        var k = i * 4, dx = LD[k], dy = LD[k + 1], dz = LD[k + 2], ang = Math.min(1.6, 2 * Math.acos(Math.max(0.2, Math.min(1, LD[k + 3]))) + 0.1);
        mat.perspective(Pr, ang, 1, 0.12, LP[k + 3]); mat.vue(Vu, LP[k], LP[k + 1], LP[k + 2], Math.atan2(dx, -dz), Math.asin(Math.max(-1, Math.min(1, dy)))); mat.mul(R, Pr, Vu);
        matOmbres.set(R, i * 16);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fOmbres[i]); gl.viewport(0, 0, S, S); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(pProf.p); gl.uniformMatrix4fv(pProf.u.uVP, false, R); gl.uniformMatrix4fv(pProf.u.uM, false, ident);
        for (j = 0; j < lots.length; j++) if (lots[j] && lots[j].n && visiblePar(R, lots[j])) { gl.bindVertexArray(lots[j].vao); gl.drawElements(gl.TRIANGLES, lots[j].n, lots[j].type, 0); }
        for (j = 0; j < (mailles ? mailles.length : 0); j++) { if (!mailles[j].lot || mailles[j].sans === i) continue; gl.uniformMatrix4fv(pProf.u.uM, false, mailles[j].m); gl.bindVertexArray(mailles[j].lot.vao); gl.drawElements(gl.TRIANGLES, mailles[j].lot.n, mailles[j].lot.type, 0); }
        nOmbres++;
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, C ? C.fs : null); gl.viewport(0, 0, canvas.width, canvas.height);
    };

    function preparer() {
      if (pret) return;
      pret = true;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texOmb);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, OMBRE_N, MAX_LUM, gl.RED, gl.UNSIGNED_BYTE, ombres);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, cuisson ? cuisson.t : texVide);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, texOmbres[0] || texVide); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, texOmbres[1] || texVide);
      uniformesMonde(P.inst); uniformesMonde(P.obj); uniformesMonde(P.fixe);
      [P.verreFixe, P.verre].forEach(function (p) { var u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3f(u.uCam, cam.x, cam.y, cam.z); gl.uniform3f(u.uTL, TL0[0], TL0[1], TL0[2]); gl.uniform1f(u.uLampe, 1); gl.uniform1i(u.uNA, 0); gl.uniform1i(u.uNL, Math.min(nLum, M.lumMax)); gl.uniform4fv(u.uLP, LP); gl.uniform4fv(u.uLC, LC); });
    }

    function visiblePar(V, lot) {
      var mn = lot.min, mx = lot.max;
      for (var p = 0; p < 5; p++) {
        var s = p & 1 ? -1 : 1, c = p < 2 ? 0 : p < 4 ? 1 : 2;
        var a = V[3] + s * V[c], b = V[7] + s * V[4 + c], e = V[11] + s * V[8 + c], d = V[15] + s * V[12 + c];
        if (a * (a > 0 ? mx[0] : mn[0]) + b * (b > 0 ? mx[1] : mn[1]) + e * (e > 0 ? mx[2] : mn[2]) + d < 0) return false;
      }
      return true;
    }
    function visible(lot) { return visiblePar(VP, lot); }
    M.visible = visible;

    function lampesDe(p, lampes, tl, niv, lampe) {
      choisirLampes(lampes);
      gl.uniform1i(p.u.uNA, nLa); if (nLa) gl.uniform4fv(p.u.uLa, listeLa);
      var t = tl || TL0; gl.uniform3f(p.u.uTL, t[0], t[1], t[2]); if (p.u.uNiv) gl.uniform1f(p.u.uNiv, niv || 0); gl.uniform1f(p.u.uLampe, lampe);
    }
    M.dessinerLot = function (lot, lampe) {
      if (!lot || !lot.n) return;
      preparer();
      gl.useProgram(P.fixe.p);
      lampesDe(P.fixe, lot.lampes, lot.tl, lot.niv, lampe === undefined ? 1 : lampe);
      gl.bindVertexArray(lot.vao);
      gl.drawElements(gl.TRIANGLES, lot.n, lot.type, 0);
    };
    // Objet mobile : maillage, matrice et lumière de l'endroit { amb, lampes, tl, niv, lampe, teinte, em, plus }.
    var BLANC = [1, 1, 1];
    M.maille = function (lot, m, o) {
      if (!lot || !lot.n) return;
      preparer();
      var p = P.obj, t = o.teinte || BLANC;
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u.uM, false, m); gl.uniform3f(p.u.uAmb, o.amb[0], o.amb[1], o.amb[2]); gl.uniform4f(p.u.uTeinte, t[0], t[1], t[2], o.em || 0); gl.uniform1f(p.u.uPlus, o.plus || 0);
      lampesDe(p, o.lampes, o.tl, o.niv, o.lampe === undefined ? 1 : o.lampe);
      gl.bindVertexArray(lot.vao);
      gl.drawElements(gl.TRIANGLES, lot.n, lot.type, 0);
    };
    function viderInstances() {
      preparer();
      gl.useProgram(P.inst.p);
      for (var nom in formes) {
        var F = formes[nom];
        if (!F.nb) continue;
        gl.bindVertexArray(F.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, F.inst);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(F.buf, 0, F.nb * 56));
        gl.drawElementsInstanced(gl.TRIANGLES, F.n, gl.UNSIGNED_SHORT, 0, F.nb);
        F.nb = 0;
      }
    }
    M.vider = viderInstances;
    var verres = [];
    M.dessinerLotVerre = function (lot, lampe) { if (lot && lot.nv) verres.push(lot, lampe === undefined ? 1 : lampe); };
    // Vitre mobile : quatre points, normale, lumière [r, v, b], éclat (visée)
    var ORD = [0, 1, 2, 0, 2, 3];
    M.vitre = function (pts, n, L, eclat) {
      if (tVitre.n + 6 > MAX_VITRE * 6) return;
      for (var i = 0; i < 6; i++) { var k = (tVitre.n + i) * 10, q = ORD[i] * 3, f = tVitre.f; f[k] = pts[q]; f[k + 1] = pts[q + 1]; f[k + 2] = pts[q + 2]; f[k + 3] = n[0]; f[k + 4] = n[1]; f[k + 5] = n[2]; f[k + 6] = L[0]; f[k + 7] = L[1]; f[k + 8] = L[2]; f[k + 9] = eclat || 0; }
      tVitre.n += 6;
    };

    M.voile = function (pts, r, v, b, a) {
      var n = pts.length / 3;
      if (tVoile.n + n > MAX_VOILE) return;
      for (var i = 0; i < n; i++) {
        var k = (tVoile.n + i) * 4, q = (tVoile.n + i) * 16, o = tVoile.o;
        tVoile.f[k] = pts[i * 3]; tVoile.f[k + 1] = pts[i * 3 + 1]; tVoile.f[k + 2] = pts[i * 3 + 2];
        o[q + 12] = r * a * 255; o[q + 13] = v * a * 255; o[q + 14] = b * a * 255; o[q + 15] = 255;
      }
      tVoile.n += n;
    };
    var Q = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
    M.halo = function (x, y, z, taille, r, v, b, a) {
      if (tHalo.n >= MAX_HALO * 6) return;
      for (var i = 0; i < 6; i++) {
        var k = (tHalo.n + i) * 7, q = (tHalo.n + i) * 28, f = tHalo.f, o = tHalo.o;
        f[k] = x; f[k + 1] = y; f[k + 2] = z; f[k + 3] = taille;
        o[q + 16] = Math.min(255, r * 255); o[q + 17] = Math.min(255, v * 255); o[q + 18] = Math.min(255, b * 255); o[q + 19] = Math.min(255, a * 255);
        f[k + 5] = Q[i * 2]; f[k + 6] = Q[i * 2 + 1];
      }
      tHalo.n += 6;
    };
    M.tache = function (x, y, z, rx, rz, angle, force) {
      if (tTache.n >= MAX_TACHE * 6) return;
      var c = Math.cos(angle || 0), s = Math.sin(angle || 0);
      for (var i = 0; i < 6; i++) {
        var k = (tTache.n + i) * 7, q = (tTache.n + i) * 28, f = tTache.f, a = Q[i * 2] * rx, b = Q[i * 2 + 1] * rz;
        f[k] = x + a * c + b * s; f[k + 1] = y + 0.012; f[k + 2] = z - a * s + b * c; f[k + 3] = 1; tTache.o[q + 19] = Math.min(255, force * 255); f[k + 5] = Q[i * 2]; f[k + 6] = Q[i * 2 + 1];
      }
      tTache.n += 6;
    };

    M.fin = function () {
      viderInstances();
      var i, p;
      gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      if (tTache.n) { gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pTache.p); gl.uniformMatrix4fv(pTache.u.uVP, false, VP); tTache.envoyer(); }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (verres.length) {
        gl.useProgram(P.verreFixe.p);
        for (i = 0; i < verres.length; i += 2) {
          var lot = verres[i];
          lampesDe(P.verreFixe, lot.lampes, lot.tl, 0, verres[i + 1]);
          gl.bindVertexArray(lot.vao); gl.drawElements(gl.TRIANGLES, lot.nv, lot.type, lot.n * lot.pas);
        }
        verres.length = 0;
      }
      if (tVitre.n) { gl.useProgram(P.verre.p); tVitre.envoyer(); }
      // voiles et halos : lumière ajoutée
      gl.blendFunc(gl.ONE, gl.ONE);
      if (tVoile.n) { gl.useProgram(pVoile.p); gl.uniformMatrix4fv(pVoile.u.uVP, false, VP); tVoile.envoyer(); }
      if (tHalo.n) { gl.useProgram(pHalo.p); gl.uniformMatrix4fv(pHalo.u.uVP, false, VP); gl.uniform3fv(pHalo.u.uD, dr); gl.uniform3fv(pHalo.u.uH, ht); tHalo.envoyer(); }
      gl.disable(gl.BLEND);
      if (C) {
        gl.disable(gl.DEPTH_TEST);
        if (C.fs !== C.fr) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, C.fs); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, C.fr);
        gl.blitFramebuffer(0, 0, C.l, C.h, 0, 0, C.l, C.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        if (C.ao) gl.blitFramebuffer(0, 0, C.l, C.h, 0, 0, C.l, C.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
        }
        if (C.ao) {
          var th = Math.tan(cam.fov / 2); p = pPost.ao;
          passe(p, C.fa[0], C.al, C.ah, ['uPr', C.td]); gl.uniform2f(p.u.uE, 1 / C.al, 1 / C.ah); gl.uniform2f(p.u.uF, th * C.l / C.h, th); gl.uniform2f(p.u.uPl, PRES, LOIN); tirer();
          p = pPost.flou; passe(p, C.fa[1], C.al, C.ah, ['uI', C.ta[0], 'uPr', C.td]); gl.uniform2f(p.u.uE, 1 / C.al, 0); gl.uniform2f(p.u.uPl, PRES, LOIN); tirer();
          passe(p, C.fa[0], C.al, C.ah, ['uI', C.ta[1], 'uPr', C.td]); gl.uniform2f(p.u.uE, 0, 1 / C.ah); tirer();
        }
        p = pPost.bas; var src = C.tc, sl = C.l, sh = C.h;
        for (i = 0; i < 4; i++) { passe(p, C.fh[i], C.tl[i][0], C.tl[i][1], ['uI', src]); gl.uniform2f(p.u.uE, 1 / sl, 1 / sh); gl.uniform1f(p.u.uSeuil, i === 0 ? 0.75 : 0); tirer(); src = C.th[i]; sl = C.tl[i][0]; sh = C.tl[i][1]; }
        p = pPost.haut; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        for (i = 2; i >= 0; i--) { passe(p, C.fh[i], C.tl[i][0], C.tl[i][1], ['uI', C.th[i + 1]]); gl.uniform2f(p.u.uE, 1 / C.tl[i + 1][0], 1 / C.tl[i + 1][1]); tirer(); }
        gl.disable(gl.BLEND);
        p = C.ao ? pPost.finAO : pPost.fin;
        passe(p, C.ff, C.l, C.h, C.ao ? ['uI', C.tc, 'uHa', C.th[0], 'uAO', C.ta[0]] : ['uI', C.tc, 'uHa', C.th[0]]); gl.uniform1f(p.u.uT, temps); gl.uniform1f(p.u.uForce, 0.16); tirer();
        if (C.ff) { p = pPost.lisse; passe(p, null, C.l, C.h, ['uI', C.tf]); gl.uniform2f(p.u.uE, 1 / C.l, 1 / C.h); tirer(); }
      }
      gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      gl.bindVertexArray(null);
    };

    M.projeter = function (x, y, z, s) {
      var cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13], cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
      s = s || [0, 0, 0];
      s[2] = cw;
      if (cw > 0.001) { s[0] = (cx / cw * 0.5 + 0.5) * W; s[1] = (1 - (cy / cw * 0.5 + 0.5)) * H; }
      return s;
    };
    M.avant = function () { return av; };

    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); M.perdu = true; });
    canvas.addEventListener('webglcontextrestored', function () { M.aRefaire = true; });
    return M;
  }

  window.CED_GL = { creer: creer, mat: mat, Geo: window.CED_GEO.Geo, erreur: '', LUNE: LUNE, RUE: RUE };
})();
