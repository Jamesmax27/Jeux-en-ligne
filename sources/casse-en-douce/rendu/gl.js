/*
 * Casse en Douce : moteur de rendu 3D (WebGL2, sans bibliothèque) -> window.CED_GL
 *
 * Pensé pour des intérieurs de nuit :
 *   - la lumière fixe de chaque pièce est « cuite » dans ses sommets (deux couleurs : la pénombre, qui ne change pas,
 *     et les lampes de la pièce, multipliées par un réglage par lot : interrupteur, veilleuse, coupure de courant) ;
 *   - quelques lumières mobiles (lampes torches des gardes, lampe du joueur, gyrophares) sont calculées à chaque point,
 *     avec une ombre portée des murs (carte polaire : une ligne de distances par lumière, calculée par le jeu) ;
 *   - les matières (parquet, carrelage, marbre, brique…) sont calculées, sans aucune image.
 *
 * REPÈRE : x vers l'est, y vers le haut, z vers le sud (le y de la simulation) ; mètres.
 *
 * const moteur = CED_GL.creer(canvas);          // null sans WebGL2
 *   moteur.taille(largeurCss, hauteurCss, dpr)
 *   const g = moteur.geo();                      // constructeur de géométrie fixe (voir Geo plus bas)
 *   const lot = moteur.lot(g);                   // -> { n, min, max } envoyé à la carte graphique ; moteur.liberer(lot)
 *   moteur.debut({ x, y, z, lacet, tangage, fov, temps, brume: [r, v, b], densite, ciel })
 *   moteur.lumiere(x, y, z, dx, dy, dz, cosCone, portee, r, v, b, ombre, sol)   // ombre : Float32Array(128) de distances, ou null ; sol : hauteur du sol de son étage
 *   moteur.dessinerLot(lot, lampe)               // lampe : 0 à 1 (lampes de la pièce)
 *   moteur.boite(m, r, v, b, lr, lv, lb, emissif, matiere)   // m : matrice 4 × 4 (Float32Array) d'un cube unité centré
 *   moteur.cylindre(m, …), moteur.boule(m, …)   // mêmes arguments
 *   moteur.dessinerLotVerre(lot)                 // vitres d'un lot (après tout le reste)
 *   moteur.voile(points, r, v, b, a)             // triangles lumineux [x, y, z, …] ajoutés à l'image (cônes, lasers)
 *   moteur.halo(x, y, z, taille, r, v, b, a)     // lueur ronde tournée vers la caméra
 *   moteur.fin()
 *   moteur.projeter(x, y, z, sortie) -> sortie [px, py, profondeur] (pixels CSS ; profondeur > 0 : devant)
 *   moteur.mat : outils de matrices
 */
(function () {
  'use strict';

  var MAX_LUM = 6, OMBRE_N = 128, MAX_INST = 4096, MAX_VOILE = 6000, MAX_HALO = 600;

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
  var COMMUN_VS = [
    'uniform mat4 uVP;',
    'out vec3 vP; out vec3 vN; out vec4 vC; out vec3 vLB; out vec3 vLL; flat out float vM;',
  ].join('\n');
  var VS_FIXE = '#version 300 es\nprecision highp float;\n' + COMMUN_VS + [
    'layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aLB; layout(location=4) in vec4 aLL;',
    'void main(){ vP = aP; vN = aN.xyz; vC = aC; vLB = aLB.rgb * 2.0; vLL = aLL.rgb * 2.0; vM = floor(aLB.a * 255.0 + 0.5); gl_Position = uVP * vec4(aP, 1.0); }',
  ].join('\n');
  var VS_INST = '#version 300 es\nprecision highp float;\n' + COMMUN_VS + [
    'layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;',
    'layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec4 iC; layout(location=5) in vec4 iCol; layout(location=6) in vec4 iLum;',
    'void main(){',
    '  vec4 p = vec4(aP, 1.0);',
    '  vP = vec3(dot(iA, p), dot(iB, p), dot(iC, p));',
    '  vN = normalize(vec3(dot(iA.xyz, aN), dot(iB.xyz, aN), dot(iC.xyz, aN)));',
    '  vC = iCol; vLB = iLum.rgb * 2.0; vLL = vec3(0.0); vM = floor(iLum.a * 255.0 + 0.5);',
    '  gl_Position = uVP * vec4(vP, 1.0);',
    '}',
  ].join('\n');
  var FS = [
    '#version 300 es', 'precision highp float;',
    'in vec3 vP; in vec3 vN; in vec4 vC; in vec3 vLB; in vec3 vLL; flat in float vM;',
    'uniform float uLampe; uniform vec3 uCam; uniform vec3 uBrume; uniform float uDens; uniform float uT; uniform float uDetail; uniform float uAlerte;',
    'uniform int uNL; uniform vec4 uLP[' + MAX_LUM + ']; uniform vec4 uLD[' + MAX_LUM + ']; uniform vec4 uLC[' + MAX_LUM + ']; uniform float uLY[' + MAX_LUM + ']; uniform sampler2D uOmb;',
    'out vec4 oC;',
    'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }',
    'float joint(vec2 f, float e){ return smoothstep(0.0, e, f.x) * smoothstep(0.0, e, f.y) * smoothstep(0.0, e, 1.0 - f.x) * smoothstep(0.0, e, 1.0 - f.y); }',
    'vec3 matiere(float m, vec3 c, vec3 P, vec3 N, float dist){',
    '  vec3 a = abs(N);',
    '  vec2 uv = a.y > 0.7 ? P.xz : (a.x > a.z ? vec2(P.z, P.y) : vec2(P.x, P.y));',
    '  float pres = clamp(1.0 - dist / 14.0, 0.0, 1.0);',
    '  if (m < 0.5) return c;',
    '  if (m < 1.5) { vec2 q = uv / vec2(0.9, 0.13); q.x += floor(q.y) * 0.37; return c * (0.86 + 0.26 * h21(floor(q))) * mix(1.0, 0.62 + 0.38 * joint(fract(q), 0.035), pres); }',
    '  if (m < 2.5) { vec2 q = uv / 0.45; return c * (0.94 + 0.1 * h21(floor(q))) * mix(1.0, 0.55 + 0.45 * joint(fract(q), 0.035), pres); }',
    '  if (m < 3.5) return c * (1.0 + (h21(floor(uv * 80.0)) - 0.5) * 0.26 * pres) * (0.93 + 0.14 * vn(uv * 1.5));',
    '  if (m < 4.5) return c * (0.82 + 0.3 * vn(uv * 1.7) + 0.08 * vn(uv * 9.0));',
    '  if (m < 5.5) { float v = vn(uv * 1.4) + 0.5 * vn(uv * 3.1); float ve = sin((uv.x + uv.y) * 2.6 + v * 5.0); vec2 q = uv / 1.0; return c * (0.9 + 0.1 * ve) * mix(1.0, 0.8 + 0.2 * joint(fract(q), 0.012), pres); }',
    '  if (m < 6.5) return c * (0.72 + 0.42 * vn(uv * 2.3) + (h21(floor(uv * 34.0)) - 0.5) * 0.3 * pres);',
    '  if (m < 7.5) return c * (0.8 + 0.2 * vn(uv * 3.0) + (h21(floor(uv * 24.0)) - 0.5) * 0.5 * pres);',
    '  if (m < 8.5) return c * (0.9 + 0.12 * vn(uv * 0.8) + (h21(floor(uv * 45.0)) - 0.5) * 0.22 * pres);',
    '  if (m < 9.5) { vec2 q = uv / 0.9; return c * (0.9 + 0.14 * h21(floor(q)) + 0.08 * vn(uv * 5.0)) * mix(1.0, 0.6 + 0.4 * joint(fract(q), 0.03), pres); }',
    '  if (m < 10.5) { float g = vn(vec2(uv.x * 2.2, uv.y * 26.0 + vn(uv * 2.0) * 3.0)); return c * (0.86 + 0.24 * g); }',
    '  if (m < 11.5) { vec2 q = uv / vec2(0.24, 0.08); q.x += floor(q.y) * 0.5; return mix(vec3(0.55, 0.52, 0.48) * 0.8, c * (0.8 + 0.4 * h21(floor(q))), mix(1.0, joint(fract(q), 0.07), pres)); }',
    '  if (m < 12.5) { float s = step(0.5, fract(uv.x / 0.28)); float mo = vn(vec2(uv.x * 14.0, uv.y * 14.0)); return c * (0.93 + 0.09 * s) * (0.96 + 0.06 * mo); }',
    '  if (m < 13.5) { float f = fract(uv.x / 0.16); return c * (0.88 + 0.2 * h21(vec2(floor(uv.x / 0.16), 3.0))) * mix(1.0, 0.7 + 0.3 * smoothstep(0.0, 0.07, f) * smoothstep(0.0, 0.07, 1.0 - f), pres) * (0.94 + 0.1 * vn(vec2(uv.x * 30.0, uv.y * 2.0))); }',
    '  if (m < 14.5) { vec2 q = uv / vec2(0.6, 0.32); q.x += floor(q.y) * 0.5; return c * (0.78 + 0.32 * h21(floor(q)) + 0.1 * vn(uv * 6.0)) * mix(1.0, 0.55 + 0.45 * joint(fract(q), 0.045), pres); }',
    '  if (m < 15.5) { vec2 q = uv / 0.5; float d = mod(floor(q.x) + floor(q.y), 2.0); return c * (d < 0.5 ? 1.0 : 0.32) * mix(1.0, 0.7 + 0.3 * joint(fract(q), 0.02), pres); }',
    '  if (m < 16.5) { vec2 q = uv / 1.0; return c * (0.9 + 0.14 * h21(vec2(floor(uv.y * 160.0), 2.0)) * pres) * mix(1.0, 0.7 + 0.3 * joint(fract(q), 0.012), pres); }',
    '  if (m < 17.5) { float w = vn(uv * 1.1 + uT * 0.25) + vn(uv * 2.6 - uT * 0.18); float ec = smoothstep(1.25, 1.5, w); return mix(vec3(0.015, 0.05, 0.09), vec3(0.06, 0.2, 0.3), w * 0.5) + ec * vec3(0.35, 0.4, 0.5); }',
    '  if (m < 18.5) return c * (1.0 + (h21(floor(uv * 70.0)) - 0.5) * 0.22 * pres) * (0.92 + 0.14 * vn(uv * 0.9));',
    '  if (m < 19.5) return c * (0.78 + 0.25 * vn(uv * 4.0) + (h21(floor(uv * 28.0)) - 0.5) * 0.4 * pres);',
    '  if (m < 20.5) { float f = fract(uv.y / 0.11); return c * (0.88 + 0.2 * h21(vec2(floor(uv.y / 0.11), 5.0))) * mix(1.0, 0.45 + 0.55 * smoothstep(0.0, 0.1, f) * smoothstep(0.0, 0.1, 1.0 - f), pres); }',
    '  if (m < 21.5) { vec2 q = uv / 0.15; return c * (0.95 + 0.08 * h21(floor(q))) * mix(1.0, 0.72 + 0.28 * joint(fract(q), 0.07), pres); }',
    '  if (m < 22.5) return c * (0.9 + 0.12 * sin(uv.x * 36.0) * pres + 0.1 * vn(uv * 3.0));',
    '  if (m < 23.5) { vec2 q = uv / vec2(1.0, 1.4); vec2 f = fract(q); float r = smoothstep(0.035, 0.02, length(f - vec2(0.08, 0.06))) + smoothstep(0.035, 0.02, length(f - vec2(0.92, 0.06))); return c * (0.92 + 0.1 * h21(vec2(floor(uv.x * 120.0), 1.0)) * pres) * mix(1.0, 0.65 + 0.35 * joint(f, 0.014), pres) + r * 0.08 * pres; }',
    '  if (m < 24.5) return c * (0.96 + 0.06 * vn(uv * 2.0));',
    '  if (m < 25.5) { float f = fract(uv.y / 0.5); return c * (0.92 + 0.1 * vn(uv * 5.0)) * mix(1.0, 0.7 + 0.3 * smoothstep(0.0, 0.03, f), pres); }',
    '  if (m < 26.5) return c * (0.6 + 0.55 * vn(P.xz * 5.0 + P.y * 3.0) + 0.25 * vn(P.xy * 13.0 + P.z * 7.0));',
    '  return c * (0.9 + (h21(floor(uv * 60.0)) - 0.5) * 0.2 * pres + 0.08 * vn(uv * 4.0));',
    '}',
    'void main(){',
    '  vec3 N = normalize(vN);',
    '  vec3 dv = vP - uCam; float dist = length(dv);',
    '  vec3 c = vC.rgb * vC.rgb;',                                       // sRGB -> linéaire (approché)
    '  if (uDetail > 0.5) c = matiere(vM, c, vP, N, dist);',
    '  vec3 L = vLB + vLL * uLampe;',
    '  float spec = 0.0;',
    '  for (int i = 0; i < ' + MAX_LUM + '; i++) {',
    '    if (i >= uNL) break;',
    '    vec3 d = vP - uLP[i].xyz; float r = length(d); float portee = uLP[i].w;',
    '    float hy = vP.y - uLY[i];',
    '    if (r > portee || hy < -0.35 || hy > 3.0) continue;',               // même étage seulement
    '    vec3 dn = d / max(r, 0.001);',
    '    float cone = 1.0;',
    '    if (uLD[i].w > -1.5) cone = smoothstep(uLD[i].w, mix(uLD[i].w, 1.0, 0.45), dot(dn, uLD[i].xyz));',
    '    if (cone <= 0.0) continue;',
    '    float att = 1.0 - r / portee; att *= att;',
    '    float nl = max(dot(N, -dn), 0.0) * 0.85 + 0.15;',
    '    float omb = 1.0;',
    '    if (uLC[i].a >= 0.0) { float u = atan(d.z, d.x) * 0.15915494 + 0.5; float sd = texture(uOmb, vec2(u, (uLC[i].a + 0.5) / ' + MAX_LUM + '.0)).r * 20.0; omb = 1.0 - smoothstep(sd + 0.12, sd + 0.6, length(d.xz)); }',
    '    L += uLC[i].rgb * (cone * att * nl * omb);',
    '  }',
    '  vec3 col = c * L + c * vC.a * 2.2 * (vM > 199.5 ? uLampe : 1.0);',   // émissif (matière ≥ 200 : ampoule, suit la lampe de la pièce)
    '  col = mix(col, uBrume, 1.0 - exp(-dist * uDens));',
    '  col += uAlerte * vec3(0.05, 0.0, 0.0);',
    '  col = col / (col + 0.55) * 1.42;',
    '  oC = vec4(pow(col, vec3(0.4545)), 1.0);',
    '}',
  ].join('\n');
  var VS_VOILE = '#version 300 es\nprecision highp float;\nuniform mat4 uVP;\nlayout(location=0) in vec3 aP; layout(location=1) in vec4 aC;\nout vec4 vC;\nvoid main(){ vC = aC; gl_Position = uVP * vec4(aP, 1.0); }';
  var FS_VOILE = '#version 300 es\nprecision mediump float;\nin vec4 vC; out vec4 oC;\nvoid main(){ oC = vC; }';
  var VS_HALO = '#version 300 es\nprecision highp float;\nuniform mat4 uVP; uniform vec3 uD; uniform vec3 uH;\nlayout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec2 aQ;\nout vec4 vC; out vec2 vQ;\nvoid main(){ vC = aC; vQ = aQ; vec3 p = aP.xyz + (uD * aQ.x + uH * aQ.y) * aP.w; gl_Position = uVP * vec4(p, 1.0); }';
  var FS_HALO = '#version 300 es\nprecision mediump float;\nin vec4 vC; in vec2 vQ; out vec4 oC;\nvoid main(){ float d = 1.0 - length(vQ); if (d <= 0.0) discard; oC = vec4(vC.rgb * vC.a * d * d, 1.0); }';
  var VS_CIEL = '#version 300 es\nprecision highp float;\nlayout(location=0) in vec2 aP; out vec2 vU;\nvoid main(){ vU = aP; gl_Position = vec4(aP, 0.9999, 1.0); }';
  var FS_CIEL = [
    '#version 300 es', 'precision highp float;', 'in vec2 vU; out vec4 oC;',
    'uniform vec3 uAv; uniform vec3 uDr; uniform vec3 uHt; uniform vec2 uFov; uniform vec3 uLune; uniform float uT; uniform vec3 uHorizon;',
    'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'void main(){',
    '  vec3 d = normalize(uAv + uDr * vU.x * uFov.x + uHt * vU.y * uFov.y);',
    '  float h = clamp(d.y, -0.2, 1.0);',
    '  vec3 c = mix(uHorizon, vec3(0.0035, 0.006, 0.02), pow(max(h, 0.0), 0.5));',
    '  if (d.y < 0.0) c = mix(uHorizon, vec3(0.003, 0.004, 0.008), clamp(-d.y * 6.0, 0.0, 1.0));',
    // étoiles
    '  vec2 s = vec2(atan(d.z, d.x) * 40.0, d.y * 60.0); vec2 si = floor(s); float e = h21(si);',
    '  if (e > 0.965 && d.y > 0.02) { vec2 f = fract(s) - 0.5 - (vec2(h21(si + 3.0), h21(si + 7.0)) - 0.5) * 0.6; float tw = 0.6 + 0.4 * sin(uT * (1.0 + e * 4.0) + e * 90.0); c += vec3(0.9, 0.95, 1.0) * smoothstep(0.09, 0.0, length(f)) * tw * (e - 0.965) * 30.0; }',
    // lune
    '  float l = dot(d, normalize(uLune));',
    '  c += vec3(0.9, 0.92, 0.82) * smoothstep(0.9988, 0.9992, l) + vec3(0.25, 0.3, 0.4) * pow(max(l, 0.0), 60.0) * 0.5 + vec3(0.08, 0.1, 0.16) * pow(max(l, 0.0), 6.0);',
    '  c = c / (c + 0.55) * 1.42;',
    '  oC = vec4(pow(c, vec3(0.4545)), 1.0);',
    '}',
  ].join('\n');

  function compiler(gl, type, source) {
    var s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { window.CED_GL.erreur = gl.getShaderInfoLog(s); return null; }
    return s;
  }
  function programme(gl, vs, fs, noms) {
    var a = compiler(gl, gl.VERTEX_SHADER, vs), b = compiler(gl, gl.FRAGMENT_SHADER, fs);
    if (!a || !b) return null;
    var p = gl.createProgram();
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { window.CED_GL.erreur = gl.getProgramInfoLog(p); return null; }
    var u = {};
    noms.forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
    return { p: p, u: u };
  }

  // --- constructeur de géométrie fixe ---
  // Un sommet : position (3 flottants), normale (3 octets signés + 1), couleur (3 octets + émissif), pénombre (3 octets + matière), lampes (3 octets + 1) : 28 octets.
  // g.lumiere = function (x, y, z, nx, ny, nz, sortie) : remplit sortie[0..5] (pénombre r v b, lampes r v b, de 0 à 2) ; posée par le jeu.
  function Geo() {
    this.cap = 4096; this.n = 0;
    this.buf = new ArrayBuffer(this.cap * 28); this.f = new Float32Array(this.buf); this.o = new Uint8Array(this.buf); this.s = new Int8Array(this.buf);
    this.idx = []; this.vidx = [];
    this.r = 1; this.v = 1; this.b = 1; this.em = 0; this.ma = 0;
    this.lumiere = null; this.L = new Float32Array(6);
    // repère courant : origine (ox, oy, oz), quart de tour q (0 à 3), axes locaux
    this.ox = 0; this.oy = 0; this.oz = 0; this.ax = 1; this.az = 0;   // x local = (ax, 0, az), z local = (−az, 0, ax)
    this.ex = 1;                                                        // échelle le long de x local
    this.verre = false;
    this.min = [1e9, 1e9, 1e9]; this.max = [-1e9, -1e9, -1e9];
  }
  Geo.prototype.couleur = function (r, v, b) { this.r = r; this.v = v; this.b = b; return this; };
  Geo.prototype.gris = function (k) { this.r = this.v = this.b = k; return this; };
  Geo.prototype.emissif = function (e) { this.em = e || 0; return this; };
  Geo.prototype.matiere = function (m) { this.ma = m || 0; return this; };
  // repère : placer(x, y, z, angle) -> les formes suivantes sont dans ce repère (angle en radians autour de y)
  Geo.prototype.placer = function (x, y, z, angle, ex) { this.ox = x; this.oy = y; this.oz = z; this.ax = Math.cos(angle || 0); this.az = Math.sin(angle || 0); this.ex = ex || 1; return this; };
  Geo.prototype.sommet = function (x, y, z, nx, ny, nz) {
    if (this.n >= this.cap) {
      this.cap *= 2;
      var nb = new ArrayBuffer(this.cap * 28); new Uint8Array(nb).set(this.o);
      this.buf = nb; this.f = new Float32Array(nb); this.o = new Uint8Array(nb); this.s = new Int8Array(nb);
    }
    // repère local -> monde
    x *= this.ex;
    var wx = this.ox + x * this.ax - z * this.az, wz = this.oz + x * this.az + z * this.ax, wy = this.oy + y;
    var wnx = nx * this.ax - nz * this.az, wnz = nx * this.az + nz * this.ax;
    var i = this.n, q = i * 7, k = i * 28;
    this.f[q] = wx; this.f[q + 1] = wy; this.f[q + 2] = wz;
    this.s[k + 12] = Math.round(wnx * 127); this.s[k + 13] = Math.round(ny * 127); this.s[k + 14] = Math.round(wnz * 127); this.s[k + 15] = 0;
    this.o[k + 16] = Math.round(this.r * 255); this.o[k + 17] = Math.round(this.v * 255); this.o[k + 18] = Math.round(this.b * 255); this.o[k + 19] = Math.round(Math.min(1, this.em) * 255);
    var L = this.L;
    if (this.lumiere) this.lumiere(wx, wy, wz, wnx, ny, wnz, L); else { L[0] = L[1] = L[2] = 0.5; L[3] = L[4] = L[5] = 0; }
    this.o[k + 20] = Math.min(255, Math.round(L[0] * 127.5)); this.o[k + 21] = Math.min(255, Math.round(L[1] * 127.5)); this.o[k + 22] = Math.min(255, Math.round(L[2] * 127.5)); this.o[k + 23] = this.ma;
    this.o[k + 24] = Math.min(255, Math.round(L[3] * 127.5)); this.o[k + 25] = Math.min(255, Math.round(L[4] * 127.5)); this.o[k + 26] = Math.min(255, Math.round(L[5] * 127.5)); this.o[k + 27] = 0;
    if (wx < this.min[0]) this.min[0] = wx; if (wy < this.min[1]) this.min[1] = wy; if (wz < this.min[2]) this.min[2] = wz;
    if (wx > this.max[0]) this.max[0] = wx; if (wy > this.max[1]) this.max[1] = wy; if (wz > this.max[2]) this.max[2] = wz;
    this.n++;
    return i;
  };
  Geo.prototype.tri = function (a, b, c) { (this.verre ? this.vidx : this.idx).push(a, b, c); };
  // quadrilatère a, b, c, d (sens direct vu de face), normale (nx, ny, nz)
  Geo.prototype.quad = function (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz) {
    var a = this.sommet(ax, ay, az, nx, ny, nz), b = this.sommet(bx, by, bz, nx, ny, nz), c = this.sommet(cx, cy, cz, nx, ny, nz), d = this.sommet(dx, dy, dz, nx, ny, nz);
    this.tri(a, b, c); this.tri(a, c, d);
    return this;
  };
  // boîte : centre (cx, cy, cz) dans le repère courant, tailles (lx, ly, lz). faces : masque (1 +x, 2 −x, 4 +y, 8 −y, 16 +z, 32 −z), 63 par défaut
  Geo.prototype.boite = function (cx, cy, cz, lx, ly, lz, faces) {
    var x0 = cx - lx / 2, x1 = cx + lx / 2, y0 = cy - ly / 2, y1 = cy + ly / 2, z0 = cz - lz / 2, z1 = cz + lz / 2;
    if (faces === undefined) faces = 63;
    if (faces & 1) this.quad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, 1, 0, 0);
    if (faces & 2) this.quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, -1, 0, 0);
    if (faces & 4) this.quad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, 0, 1, 0);
    if (faces & 8) this.quad(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, 0, -1, 0);
    if (faces & 16) this.quad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, 0, 0, 1);
    if (faces & 32) this.quad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, 0, 0, -1);
    return this;
  };
  // cylindre d'axe y : base en (cx, y0, cz), rayons r0 (bas) et r1 (haut), hauteur h, n côtés ; bouchons : 1 haut, 2 bas
  Geo.prototype.cylindre = function (cx, y0, cz, r0, r1, h, n, bouchons) {
    n = n || 8;
    if (bouchons === undefined) bouchons = 1;
    var i, a0, a1, c0, s0, c1, s1, pente = (r0 - r1) / (h || 1);
    for (i = 0; i < n; i++) {
      a0 = i / n * 6.2831853; a1 = (i + 1) / n * 6.2831853;
      c0 = Math.cos(a0); s0 = Math.sin(a0); c1 = Math.cos(a1); s1 = Math.sin(a1);
      var am = (a0 + a1) / 2, nx = Math.cos(am), nz = Math.sin(am), nl = Math.sqrt(1 + pente * pente);
      var A = this.sommet(cx + c0 * r0, y0, cz + s0 * r0, c0 / nl, pente / nl, s0 / nl), B = this.sommet(cx + c1 * r0, y0, cz + s1 * r0, c1 / nl, pente / nl, s1 / nl);
      var C = this.sommet(cx + c1 * r1, y0 + h, cz + s1 * r1, c1 / nl, pente / nl, s1 / nl), D = this.sommet(cx + c0 * r1, y0 + h, cz + s0 * r1, c0 / nl, pente / nl, s0 / nl);
      this.tri(A, C, B); this.tri(A, D, C);
      if ((bouchons & 1) && r1 > 0.001) { var T = this.sommet(cx, y0 + h, cz, 0, 1, 0), T1 = this.sommet(cx + c0 * r1, y0 + h, cz + s0 * r1, 0, 1, 0), T2 = this.sommet(cx + c1 * r1, y0 + h, cz + s1 * r1, 0, 1, 0); this.tri(T, T2, T1); }
      if ((bouchons & 2) && r0 > 0.001) { var U = this.sommet(cx, y0, cz, 0, -1, 0), U1 = this.sommet(cx + c0 * r0, y0, cz + s0 * r0, 0, -1, 0), U2 = this.sommet(cx + c1 * r0, y0, cz + s1 * r0, 0, -1, 0); this.tri(U, U1, U2); }
      void nx; void nz;
    }
    return this;
  };
  // boule (ellipsoïde) centrée, rayons (rx, ry, rz), n méridiens, m parallèles
  Geo.prototype.boule = function (cx, cy, cz, rx, ry, rz, n, m) {
    n = n || 8; m = m || 5;
    if (ry === undefined) ry = rx;
    if (rz === undefined) rz = rx;
    var i, j, grille = [];
    for (j = 0; j <= m; j++) {
      var ph = -1.5707963 + j / m * 3.1415926, cp = Math.cos(ph), sp = Math.sin(ph), ligne = [];
      for (i = 0; i <= n; i++) { var th = i / n * 6.2831853; ligne.push(this.sommet(cx + Math.cos(th) * cp * rx, cy + sp * ry, cz + Math.sin(th) * cp * rz, Math.cos(th) * cp, sp, Math.sin(th) * cp)); }
      grille.push(ligne);
    }
    for (j = 0; j < m; j++) for (i = 0; i < n; i++) { this.tri(grille[j][i], grille[j + 1][i + 1], grille[j][i + 1]); this.tri(grille[j][i], grille[j + 1][i], grille[j + 1][i + 1]); }
    return this;
  };
  Geo.prototype.vide = function () { return this.n === 0; };

  function creer(canvas, options) {
    options = options || {};
    var gl = null;
    try { gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!options.capture }); } catch (e) { gl = null; }
    if (!gl) return null;
    var U_MONDE = ['uVP', 'uLampe', 'uCam', 'uBrume', 'uDens', 'uT', 'uDetail', 'uAlerte', 'uNL', 'uLP', 'uLD', 'uLC', 'uLY', 'uOmb'];
    var pFixe = programme(gl, VS_FIXE, FS, U_MONDE), pInst = programme(gl, VS_INST, FS, U_MONDE);
    var pVoile = programme(gl, VS_VOILE, FS_VOILE, ['uVP']), pHalo = programme(gl, VS_HALO, FS_HALO, ['uVP', 'uD', 'uH']);
    var pCiel = programme(gl, VS_CIEL, FS_CIEL, ['uAv', 'uDr', 'uHt', 'uFov', 'uLune', 'uT', 'uHorizon']);
    if (!pFixe || !pInst || !pVoile || !pHalo || !pCiel) return null;

    var M = { gl: gl, mat: mat, perdu: false, detail: 1, lumMax: MAX_LUM };
    var W = 1, H = 1, dprCourant = 1;
    var VP = new Float32Array(16), Vue = new Float32Array(16), Proj = new Float32Array(16);
    var cam = { x: 0, y: 0, z: 0, lacet: 0, tangage: 0, fov: 1.2 };
    var av = [0, 0, -1], dr = [1, 0, 0], ht = [0, 1, 0];
    var temps = 0, brume = [0.02, 0.03, 0.06], densite = 0.02, alerte = 0;

    // lumières mobiles
    var nLum = 0, LP = new Float32Array(MAX_LUM * 4), LD = new Float32Array(MAX_LUM * 4), LC = new Float32Array(MAX_LUM * 4), LY = new Float32Array(MAX_LUM);
    var ombres = new Uint8Array(OMBRE_N * MAX_LUM), texOmb = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texOmb);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, OMBRE_N, MAX_LUM, 0, gl.RED, gl.UNSIGNED_BYTE, ombres);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // formes unité pour les instances : cube, cylindre, boule
    function forme(remplir) {
      var g = new Geo(); remplir(g);
      var n = g.n, pos = new Float32Array(n * 6), k;
      for (k = 0; k < n; k++) { pos[k * 6] = g.f[k * 7]; pos[k * 6 + 1] = g.f[k * 7 + 1]; pos[k * 6 + 2] = g.f[k * 7 + 2]; pos[k * 6 + 3] = g.s[k * 28 + 12] / 127; pos[k * 6 + 4] = g.s[k * 28 + 13] / 127; pos[k * 6 + 5] = g.s[k * 28 + 14] / 127; }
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
      boite: forme(function (g) { g.boite(0, 0, 0, 1, 1, 1); }),
      cylindre: forme(function (g) { g.cylindre(0, -0.5, 0, 0.5, 0.5, 1, 10, 3); }),
      boule: forme(function (g) { g.boule(0, 0, 0, 0.5, 0.5, 0.5, 10, 6); }),
    };
    function instance(F, m, r, v, b, lr, lv, lb, emissif, matiere) {
      if (F.nb >= MAX_INST) return;
      var k = F.nb * 14, q = F.nb * 56;
      // lignes de la matrice 3 × 4
      F.f[k] = m[0]; F.f[k + 1] = m[4]; F.f[k + 2] = m[8]; F.f[k + 3] = m[12];
      F.f[k + 4] = m[1]; F.f[k + 5] = m[5]; F.f[k + 6] = m[9]; F.f[k + 7] = m[13];
      F.f[k + 8] = m[2]; F.f[k + 9] = m[6]; F.f[k + 10] = m[10]; F.f[k + 11] = m[14];
      F.o[q + 48] = r * 255; F.o[q + 49] = v * 255; F.o[q + 50] = b * 255; F.o[q + 51] = Math.min(1, emissif || 0) * 255;
      F.o[q + 52] = Math.min(255, lr * 127.5); F.o[q + 53] = Math.min(255, lv * 127.5); F.o[q + 54] = Math.min(255, lb * 127.5); F.o[q + 55] = matiere || 0;
      F.nb++;
    }
    M.boite = function (m, r, v, b, lr, lv, lb, e, ma) { instance(formes.boite, m, r, v, b, lr, lv, lb, e, ma); };
    M.cylindre = function (m, r, v, b, lr, lv, lb, e, ma) { instance(formes.cylindre, m, r, v, b, lr, lv, lb, e, ma); };
    M.boule = function (m, r, v, b, lr, lv, lb, e, ma) { instance(formes.boule, m, r, v, b, lr, lv, lb, e, ma); };

    // voiles (triangles additifs) et halos
    var voileBuf = new ArrayBuffer(MAX_VOILE * 16), voileF = new Float32Array(voileBuf), voileO = new Uint8Array(voileBuf), nVoile = 0;
    var voileVao = gl.createVertexArray(), voileVb = gl.createBuffer();
    gl.bindVertexArray(voileVao); gl.bindBuffer(gl.ARRAY_BUFFER, voileVb); gl.bufferData(gl.ARRAY_BUFFER, voileBuf.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 12);
    var haloBuf = new ArrayBuffer(MAX_HALO * 6 * 28), haloF = new Float32Array(haloBuf), haloO = new Uint8Array(haloBuf), nHalo = 0;
    var haloVao = gl.createVertexArray(), haloVb = gl.createBuffer();
    gl.bindVertexArray(haloVao); gl.bindBuffer(gl.ARRAY_BUFFER, haloVb); gl.bufferData(gl.ARRAY_BUFFER, haloBuf.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 28, 16);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 28, 20);
    gl.bindVertexArray(null);
    // ciel
    var cielVao = gl.createVertexArray(), cielVb = gl.createBuffer();
    gl.bindVertexArray(cielVao); gl.bindBuffer(gl.ARRAY_BUFFER, cielVb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    M.geo = function () { return new Geo(); };
    // Envoie une géométrie fixe à la carte graphique.
    M.lot = function (g) {
      if (!g.n) return null;
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(g.buf, 0, g.n * 28), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 28, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 28, 16);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 28, 20);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 28, 24);
      var tous = g.idx.concat(g.vidx), ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.n > 65535 ? new Uint32Array(tous) : new Uint16Array(tous), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao: vao, vb: vb, ib: ib, n: g.idx.length, nv: g.vidx.length, type: g.n > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, pas: g.n > 65535 ? 4 : 2, min: g.min.slice(), max: g.max.slice(), sommets: g.n };
    };
    M.liberer = function (lot) { if (!lot) return; gl.deleteVertexArray(lot.vao); gl.deleteBuffer(lot.vb); gl.deleteBuffer(lot.ib); };

    M.taille = function (l, h, dpr) {
      dprCourant = dpr || 1; W = Math.max(1, l); H = Math.max(1, h);
      var pw = Math.max(1, Math.round(W * dprCourant)), ph = Math.max(1, Math.round(H * dprCourant));
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    };

    function uniformesMonde(P) {
      gl.useProgram(P.p);
      gl.uniformMatrix4fv(P.u.uVP, false, VP);
      gl.uniform3f(P.u.uCam, cam.x, cam.y, cam.z);
      gl.uniform3f(P.u.uBrume, brume[0], brume[1], brume[2]);
      gl.uniform1f(P.u.uDens, densite); gl.uniform1f(P.u.uT, temps); gl.uniform1f(P.u.uDetail, M.detail); gl.uniform1f(P.u.uAlerte, alerte);
      gl.uniform1i(P.u.uNL, Math.min(nLum, M.lumMax));
      gl.uniform4fv(P.u.uLP, LP); gl.uniform4fv(P.u.uLD, LD); gl.uniform4fv(P.u.uLC, LC); gl.uniform1fv(P.u.uLY, LY);
      gl.uniform1i(P.u.uOmb, 0);
      gl.uniform1f(P.u.uLampe, 1);
    }
    var pret = false;

    M.debut = function (c) {
      cam.x = c.x; cam.y = c.y; cam.z = c.z; cam.lacet = c.lacet; cam.tangage = c.tangage; cam.fov = c.fov || 1.25;
      temps = c.temps || 0; alerte = c.alerte || 0;
      if (c.brume) brume = c.brume;
      if (c.densite !== undefined) densite = c.densite;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(brume[0], brume[1], brume[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      mat.perspective(Proj, cam.fov, canvas.width / canvas.height, 0.08, 220);
      mat.vue(Vue, cam.x, cam.y, cam.z, cam.lacet, cam.tangage);
      mat.mul(VP, Proj, Vue);
      var cy = Math.cos(cam.lacet), sy = Math.sin(cam.lacet), cp = Math.cos(cam.tangage), sp = Math.sin(cam.tangage);
      av = [sy * cp, sp, -cy * cp]; dr = [cy, 0, sy]; ht = [dr[1] * av[2] - dr[2] * av[1], dr[2] * av[0] - dr[0] * av[2], dr[0] * av[1] - dr[1] * av[0]];
      nLum = 0; nVoile = 0; nHalo = 0;
      formes.boite.nb = formes.cylindre.nb = formes.boule.nb = 0;
      pret = false;
      // ciel
      if (c.ciel !== false) {
        gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
        gl.useProgram(pCiel.p);
        var th = Math.tan(cam.fov / 2);
        gl.uniform3fv(pCiel.u.uAv, av); gl.uniform3fv(pCiel.u.uDr, dr); gl.uniform3fv(pCiel.u.uHt, ht);
        gl.uniform2f(pCiel.u.uFov, th * canvas.width / canvas.height, th);
        gl.uniform3f(pCiel.u.uLune, -0.45, 0.5, -0.74); gl.uniform1f(pCiel.u.uT, temps);
        gl.uniform3f(pCiel.u.uHorizon, brume[0] * 1.5 + 0.012, brume[1] * 1.5 + 0.014, brume[2] * 1.5 + 0.026);
        gl.bindVertexArray(cielVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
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

    function preparer() {
      if (pret) return;
      pret = true;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texOmb);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, OMBRE_N, MAX_LUM, gl.RED, gl.UNSIGNED_BYTE, ombres);
      uniformesMonde(pInst); uniformesMonde(pFixe);
    }

    // Le lot est-il dans le champ de vision (boîte englobante contre les plans du cône) ?
    function visible(lot) {
      var mn = lot.min, mx = lot.max;
      for (var p = 0; p < 5; p++) {
        // plans : gauche, droite, bas, haut, proche (dans l'espace de découpe : w ± x…)
        var a = p === 0 ? VP[3] + VP[0] : p === 1 ? VP[3] - VP[0] : p === 2 ? VP[3] + VP[1] : p === 3 ? VP[3] - VP[1] : VP[3] + VP[2];
        var b = p === 0 ? VP[7] + VP[4] : p === 1 ? VP[7] - VP[4] : p === 2 ? VP[7] + VP[5] : p === 3 ? VP[7] - VP[5] : VP[7] + VP[6];
        var c = p === 0 ? VP[11] + VP[8] : p === 1 ? VP[11] - VP[8] : p === 2 ? VP[11] + VP[9] : p === 3 ? VP[11] - VP[9] : VP[11] + VP[10];
        var d = p === 0 ? VP[15] + VP[12] : p === 1 ? VP[15] - VP[12] : p === 2 ? VP[15] + VP[13] : p === 3 ? VP[15] - VP[13] : VP[15] + VP[14];
        if (a * (a > 0 ? mx[0] : mn[0]) + b * (b > 0 ? mx[1] : mn[1]) + c * (c > 0 ? mx[2] : mn[2]) + d < 0) return false;
      }
      return true;
    }
    M.visible = visible;

    M.dessinerLot = function (lot, lampe) {
      if (!lot || !lot.n) return;
      preparer();
      gl.useProgram(pFixe.p);
      gl.uniform1f(pFixe.u.uLampe, lampe === undefined ? 1 : lampe);
      gl.bindVertexArray(lot.vao);
      gl.drawElements(gl.TRIANGLES, lot.n, lot.type, 0);
    };
    function viderInstances() {
      preparer();
      gl.useProgram(pInst.p);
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

    M.voile = function (pts, r, v, b, a) {
      var n = pts.length / 3;
      if (nVoile + n > MAX_VOILE) return;
      for (var i = 0; i < n; i++) {
        var k = (nVoile + i) * 4, q = (nVoile + i) * 16;
        voileF[k] = pts[i * 3]; voileF[k + 1] = pts[i * 3 + 1]; voileF[k + 2] = pts[i * 3 + 2];
        voileO[q + 12] = r * a * 255; voileO[q + 13] = v * a * 255; voileO[q + 14] = b * a * 255; voileO[q + 15] = 255;
      }
      nVoile += n;
    };
    M.halo = function (x, y, z, taille, r, v, b, a) {
      if (nHalo >= MAX_HALO) return;
      var Q = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
      for (var i = 0; i < 6; i++) {
        var k = (nHalo * 6 + i) * 7, q = (nHalo * 6 + i) * 28;
        haloF[k] = x; haloF[k + 1] = y; haloF[k + 2] = z; haloF[k + 3] = taille;
        haloO[q + 16] = Math.min(255, r * 255); haloO[q + 17] = Math.min(255, v * 255); haloO[q + 18] = Math.min(255, b * 255); haloO[q + 19] = Math.min(255, a * 255);
        haloF[k + 5] = Q[i * 2]; haloF[k + 6] = Q[i * 2 + 1];
      }
      nHalo++;
    };

    M.fin = function () {
      viderInstances();
      // vitres : mélange simple, sans écrire la profondeur
      if (verres.length) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(pFixe.p);
        for (var i = 0; i < verres.length; i += 2) {
          var lot = verres[i];
          gl.uniform1f(pFixe.u.uLampe, verres[i + 1]);
          gl.bindVertexArray(lot.vao);
          gl.drawElements(gl.TRIANGLES, lot.nv, lot.type, lot.n * lot.pas);
        }
        verres.length = 0;
      }
      // voiles et halos : lumière ajoutée
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      if (nVoile) {
        gl.useProgram(pVoile.p); gl.uniformMatrix4fv(pVoile.u.uVP, false, VP);
        gl.bindVertexArray(voileVao); gl.bindBuffer(gl.ARRAY_BUFFER, voileVb);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(voileBuf, 0, nVoile * 16));
        gl.drawArrays(gl.TRIANGLES, 0, nVoile);
      }
      if (nHalo) {
        gl.useProgram(pHalo.p); gl.uniformMatrix4fv(pHalo.u.uVP, false, VP);
        gl.uniform3fv(pHalo.u.uD, dr); gl.uniform3fv(pHalo.u.uH, ht);
        gl.bindVertexArray(haloVao); gl.bindBuffer(gl.ARRAY_BUFFER, haloVb);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(haloBuf, 0, nHalo * 6 * 28));
        gl.drawArrays(gl.TRIANGLES, 0, nHalo * 6);
      }
      gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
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
    canvas.addEventListener('webglcontextrestored', function () { M.perdu = false; M.aRefaire = true; });
    return M;
  }

  window.CED_GL = { creer: creer, mat: mat, Geo: Geo, erreur: '' };
})();
