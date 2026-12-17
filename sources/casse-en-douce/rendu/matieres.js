/*
 * Casse en Douce : matières en relief (parquet, marbre, tissu, brique…) -> window.CED_MATIERES
 *
 * Aucune image dans le fichier : chaque matière est peinte une fois par la carte graphique, au chargement, dans deux
 * tableaux de textures (une couche par matière), relus ensuite avec leurs versions réduites (pas de scintillement au loin) :
 *   A : teinte (multipliée par la couleur du meuble, 0,5 = inchangée) et rugosité ;
 *   B : pente du relief (x, y), creux (occlusion) et métal.
 *
 *   const m = CED_MATIERES.fabriquer(gl, programmes, taille);   // -> { a, b } : textures TEXTURE_2D_ARRAY
 *   CED_MATIERES.TAILLE[n]                                      // côté du motif, en mètres
 *   CED_MATIERES.N.bois                                         // numéros par nom
 */
(function () {
  'use strict';
  // nom, côté du motif (m), creux du relief (m) entre 0 et 1 de la hauteur peinte
  var LISTE = [
    ['uni', 1, 0.0006], ['parquet', 1.92, 0.004], ['carrelage', 1.8, 0.004], ['moquette', 1, 0.006], ['beton', 3, 0.006], ['marbre', 2.4, 0.0006],
    ['herbe', 1.6, 0.05], ['gravier', 1, 0.03], ['asphalte', 2, 0.008], ['dalles', 1.8, 0.012], ['bois', 1.2, 0.0012], ['brique', 0.96, 0.012],
    ['papier', 1.12, 0.0012], ['lambris', 0.96, 0.01], ['pierre', 2.4, 0.02], ['damier', 1, 0.0015], ['metal', 1, 0.0006], ['eau', 4, 0],
    ['tapis_rouge', 1, 0.006], ['toit', 1.5, 0.02], ['teck', 1.1, 0.005], ['carreaux', 0.6, 0.003], ['velours', 1.2, 0.0016], ['acier', 2, 0.006],
    ['platre', 2, 0.0016], ['tuile', 1.2, 0.07], ['feuillage', 0.8, 0.07], ['tissu', 0.24, 0.0016], ['marbre_dalles', 2.4, 0.002], ['cuir', 0.5, 0.0022],
    ['chevron', 1.2, 0.003], ['papier_fleuri', 0.9, 0.0008], ['carton', 0.8, 0.0016], ['granit', 0.8, 0.0004], ['osier', 0.24, 0.006], ['ecorce', 1, 0.04],
    ['plastique', 0.3, 0.0004], ['metal_poli', 1, 0.0001], ['laque', 1, 0.0001], ['bardeau', 1.2, 0.02], ['faux_plafond', 1.2, 0.006], ['toile', 0.1, 0.0008],
  ];
  var N = {}, TAILLE = new Float32Array(48);
  LISTE.forEach(function (q, i) { N[q[0]] = i; TAILLE[i] = q[1]; });
  for (var r = LISTE.length; r < 48; r++) TAILLE[r] = 1;

  // --- bruit de base, répétable, 256 × 256 : r nuages (plusieurs octaves), v grains, b distance au bord d'une cellule, a hasard de la cellule ---
  function bruit() {
    var S = 256, d = new Uint8Array(S * S * 4), al = new Float32Array(65536), g = 1234567, i, x, y, o;
    function tirer() { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; }
    for (i = 0; i < 65536; i++) al[i] = tirer();
    function li(px, py, per, dec) { return al[(((py % per) + per) % per * 256 + ((px % per) + per) % per + dec) & 65535]; }
    var acc = new Float32Array(S * S), mn = 9, mx = -9;
    for (o = 0; o < 6; o++) {
      var per = 4 << o, amp = 1 / (1 << o), k = per / S;
      for (y = 0; y < S; y++) {
        var fy = y * k, iy = Math.floor(fy), ty = fy - iy; ty = ty * ty * (3 - 2 * ty);
        for (x = 0; x < S; x++) {
          var fx = x * k, ix = Math.floor(fx), tx = fx - ix; tx = tx * tx * (3 - 2 * tx);
          var a = li(ix, iy, per, o * 977), b = li(ix + 1, iy, per, o * 977), c = li(ix, iy + 1, per, o * 977), e = li(ix + 1, iy + 1, per, o * 977);
          acc[y * S + x] += amp * ((a + (b - a) * tx) * (1 - ty) + (c + (e - c) * tx) * ty);
        }
      }
    }
    for (i = 0; i < acc.length; i++) { if (acc[i] < mn) mn = acc[i]; if (acc[i] > mx) mx = acc[i]; }
    var G = 16, cs = S / G;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var cx = Math.floor(x / cs), cy = Math.floor(y / cs), f1 = 9e9, f2 = 9e9, id = 0;
      for (var j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) {
        var gx = cx + i, gy = cy + j, q = ((gy + G) % G) * G + (gx + G) % G;
        var dx = (gx + 0.15 + 0.7 * al[q + 30000]) * cs - x, dy = (gy + 0.15 + 0.7 * al[q + 31000]) * cs - y, dd = dx * dx + dy * dy;
        if (dd < f1) { f2 = f1; f1 = dd; id = q; } else if (dd < f2) f2 = dd;
      }
      var p = (y * S + x) * 4;
      d[p] = (acc[y * S + x] - mn) / (mx - mn) * 255;
      d[p + 1] = al[(y * 256 + x * 7 + 4099) & 65535] * 255;
      d[p + 2] = Math.min(255, (Math.sqrt(f2) - Math.sqrt(f1)) / cs * 255);
      d[p + 3] = al[id + 40000] * 255;
    }
    return d;
  }

  var VS = '#version 300 es\nprecision highp float;\nlayout(location=0) in vec2 aP;\nvoid main(){ gl_Position = vec4(aP, 0.0, 1.0); }';
  // Outils communs aux peintres de matières. u : 0 à 1 sur le motif (qui se répète).
  var TETE = [
    '#version 300 es', 'precision highp float;', 'precision highp sampler2D;',
    'uniform sampler2D uB; uniform float uS; uniform int uM; uniform int uQ;', 'out vec4 oC;',
    'vec4 L(vec2 u){ return textureLod(uB, u, 0.0); }', 'float n(vec2 u){ return L(u).r; }',                                       // nuages
    'float f(vec2 u){ return n(u) * 0.62 + n(u * 4.0 + 0.37) * 0.38; }',                  // nuages fins
    'float ha(vec2 c){ return texelFetch(uB, ivec2(mod(c * vec2(7.0, 13.0) + c.yx * 3.0, 256.0)), 0).g; }',   // hasard d'une case
    'float gr(vec2 u){ return L( u).g; }',
    'float bo(vec2 q, vec2 e){ vec2 d = min(q, 1.0 - q); return smoothstep(0.0, e.x, d.x) * smoothstep(0.0, e.y, d.y); }',  // 1 au milieu, 0 au joint
    // veines du bois : u.x dans le sens du fil
    'vec2 fil(vec2 u, float s){ float w = n(vec2(u.x * 1.0, u.y * 2.0) + s) * 0.09; float an = fract((u.y + w + s) * 7.0 + n(u * vec2(1.0, 3.0) + s * 2.0) * 1.6); an = smoothstep(0.0, 0.75, an) * smoothstep(1.0, 0.82, an); float fi = n(vec2(u.x * 2.0, u.y * 24.0) + s * 3.0); return vec2(an, fi); }',
  ].join('\n');
  // Peintres des matières : une ligne par matière. Regroupés par petits paquets : un seul gros programme met plusieurs secondes à se compiler sous Windows.
  var CORPS = [
    'void main(){',
    '  vec2 u = gl_FragCoord.xy / uS; vec3 c = vec3(1.0); float h = 0.5, r = 0.6, m = 0.0, ao = 1.0; vec4 b = L( u);',
    '  if (uM == 0) { h = f(u * 3.0); r = 0.55; c = vec3(0.97 + 0.06 * n(u)); }',
    '  else if (uM == 1) { vec2 q = vec2(u.x * 2.0, u.y * 16.0); float l = floor(q.y); q.x += floor(ha(vec2(l, 3.0)) * 8.0) / 8.0; vec2 k = vec2(mod(floor(q.x), 2.0), l); vec2 p = fract(q); float s = ha(k + 11.0); vec2 w = fil(vec2(u.x + s, u.y * 1.0 + s * 5.0), s); float j = bo(p, vec2(0.004, 0.035)); c = vec3(0.72 + 0.5 * ha(k)) * mix(vec3(0.86, 0.8, 0.72), vec3(1.08), w.x * 0.6 + 0.4) * (0.88 + 0.24 * w.y); c *= mix(vec3(0.95, 1.0, 1.06), vec3(1.06, 1.0, 0.92), ha(k + 5.0)); h = j * 0.8 + w.y * 0.1 + ha(k + 2.0) * 0.1; c *= 0.35 + 0.65 * j; ao = 0.5 + 0.5 * j; r = 0.27 + 0.2 * w.y + (1.0 - j) * 0.4; }',
    '  else if (uM == 2) { vec2 q = u * 4.0, k = floor(q), p = fract(q); float j = bo(p, vec2(0.022)); float s = ha(k); c = mix(vec3(0.62, 0.6, 0.56), vec3(0.94 + 0.12 * s) * (0.94 + 0.12 * f(u * 2.0 + s)), j); h = smoothstep(0.0, 1.0, j) * 0.9 + (s - 0.5) * 0.06; r = mix(0.9, 0.16 + 0.14 * n(u * 3.0), j); ao = 0.6 + 0.4 * j; }',
    '  else if (uM == 3) { float g = gr(u * 2.0) * 0.5 + gr(u * 1.0 + 0.3) * 0.5; float w = n(u * 8.0); h = g * 0.7 + w * 0.3; c = vec3(0.78 + 0.36 * g) * (0.9 + 0.2 * n(u)); r = 0.97; ao = 0.7 + 0.3 * g; }',
    '  else if (uM == 4) { float w = f(u), v = f(u * 2.0 + 0.4); float po = smoothstep(0.82, 0.9, gr(u * 0.5)) * 0.6; float fi = smoothstep(0.025, 0.0, abs(n(u * 1.0 + 0.2) - 0.5 + (n(u * 4.0) - 0.5) * 0.12)) * smoothstep(0.5, 0.7, n(u + 0.6)); c = vec3(0.72 + 0.42 * w + 0.14 * (v - 0.5)); c *= 1.0 - 0.45 * fi - 0.2 * po; h = 0.6 + 0.2 * v - fi * 0.5 - po * 0.3; r = 0.82 + 0.1 * v; ao = 1.0 - 0.4 * fi; }',
    '  else if (uM == 5 || uM == 28) { vec2 w = vec2(n(u + 0.1), n(u + 0.6)) - 0.5; vec2 q = u + w * 0.34; float v1 = 1.0 - abs(n(q * 1.0) * 2.0 - 1.0), v2 = 1.0 - abs(n(q * 3.0 + 0.3) * 2.0 - 1.0); v1 = pow(v1, 16.0); v2 = pow(v2, 12.0) * 0.4; float nu = f(q * 1.0 + 0.5); c = vec3(0.74 + 0.16 * nu); c = mix(c, vec3(0.4, 0.4, 0.42), clamp(v1 * 0.75 + v2 * 0.6, 0.0, 0.8)); c = mix(c, c * vec3(1.05, 0.97, 0.84), smoothstep(0.55, 0.8, n(q * 2.0 + 0.8)) * 0.7); h = 0.5; r = 0.09 + 0.08 * nu; if (uM == 28) { vec2 k = u * 2.0, kk = floor(k); float j = bo(fract(k), vec2(0.0045)); c *= (0.93 + 0.12 * ha(kk)) * (0.45 + 0.55 * j); h = j * 0.9 + 0.1 * ha(kk); r = mix(0.8, r, j); ao = 0.6 + 0.4 * j; } }',
    '  else if (uM == 6) { float w = n(u * 1.0), br = 0.0; for (int i = 0; i < 3; i++) { float fi = float(i); vec2 q = u * (3.0 + fi); q.x += n(u * 2.0 + fi * 0.3) * 0.25; br = max(br, gr(vec2(q.x * 1.0, q.y * 0.16 + fi * 0.31)) * (0.7 + 0.15 * fi)); } h = br * 0.75 + w * 0.25; c = mix(vec3(0.52, 0.6, 0.4), vec3(1.32, 1.3, 1.0), br) * mix(vec3(0.86, 0.9, 0.8), vec3(1.14, 1.06, 0.92), w); r = 0.92; ao = 0.35 + 0.65 * br; }',
    '  else if (uM == 7) { vec4 a1 = L( u * 2.0), a2 = L( u * 4.0 + 0.3); float g1 = smoothstep(0.0, 0.5, a1.b), g2 = smoothstep(0.0, 0.5, a2.b); float ha2 = step(0.45, a1.a); h = mix(g2 * 0.5, 0.45 + g1 * 0.55, ha2 * step(0.06, a1.b)); c = vec3(0.62 + 0.7 * mix(a2.a, a1.a, ha2)) * mix(vec3(1.06, 1.0, 0.9), vec3(0.94, 0.98, 1.06), a2.a) * (0.4 + 0.6 * smoothstep(0.0, 0.5, h)); r = 0.88; ao = 0.3 + 0.7 * smoothstep(0.1, 0.6, h); }',
    '  else if (uM == 8) { vec4 a1 = L( u * 5.0); float g1 = smoothstep(0.02, 0.4, a1.b); h = g1 * (0.4 + 0.6 * a1.a); c = vec3(0.72 + 0.5 * a1.a * g1) * (0.82 + 0.36 * f(u)); r = 0.86 - 0.25 * smoothstep(0.6, 0.8, n(u + 0.4)); ao = 0.6 + 0.4 * g1; }',
    '  else if (uM == 9) { vec2 q = u * 2.0, k = floor(q), p = fract(q); p += (n(u * 4.0) - 0.5) * 0.012; float j = bo(p, vec2(0.02)); float w = f(u * 2.0 + ha(k)); c = vec3(0.82 + 0.2 * ha(k)) * (0.8 + 0.4 * w) * mix(vec3(0.42, 0.46, 0.38), vec3(1.0), j); h = j * 0.7 + w * 0.2 + ha(k + 3.0) * 0.1; r = 0.85; ao = 0.4 + 0.6 * j; }',
    '  else if (uM == 10) { vec2 w = fil(u, 0.13); c = mix(vec3(0.78, 0.72, 0.66), vec3(1.12, 1.1, 1.06), w.x * 0.7 + 0.3) * (0.82 + 0.34 * w.y); float no = smoothstep(0.05, 0.0, length((u - vec2(0.3, 0.62)) * vec2(1.0, 2.2))) + smoothstep(0.035, 0.0, length((u - vec2(0.78, 0.2)) * vec2(1.0, 2.2))); c *= 1.0 - 0.45 * no; h = 0.5 + 0.25 * w.x + 0.25 * w.y; r = 0.34 + 0.16 * w.y; }',
    '  else if (uM == 11) { vec2 q = u * vec2(4.0, 12.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 k = vec2(mod(floor(q.x), 4.0), floor(q.y)), p = fract(q); p += (n(u * 6.0) - 0.5) * vec2(0.02, 0.06); float j = bo(p, vec2(0.05, 0.14)); float s = ha(k); c = mix(vec3(0.85, 1.5, 1.8), mix(vec3(0.7, 0.62, 0.6), vec3(1.3, 1.16, 1.08), s) * (0.74 + 0.5 * f(u * 3.0 + s)), smoothstep(0.3, 0.6, j)); h = j * (0.75 + 0.15 * s) + 0.12 * n(u * 12.0); r = 0.9; ao = 0.45 + 0.55 * j; }',
    '  else if (uM == 12) { float s = u.x * 8.0, ra = smoothstep(0.48, 0.52, abs(fract(s * 0.5) - 0.5) * 2.0); vec2 q = vec2(fract(s * 0.5 + 0.25) - 0.5, fract(u.y * 4.0 + floor(s * 0.5 + 0.25) * 0.5) - 0.5); float a = atan(q.y, q.x), d = length(q * vec2(1.0, 0.72)); float mo = smoothstep(0.02, -0.02, d - 0.16 - 0.1 * cos(a * 4.0) * step(0.0, 1.0) - 0.04 * cos(a * 8.0)); mo *= 1.0 - 0.8 * smoothstep(0.02, -0.02, d - 0.07); float li = smoothstep(0.06, 0.02, abs(abs(fract(s * 0.5) - 0.5) - 0.25)); c = vec3(0.93 + 0.1 * ra) * (1.0 - 0.16 * mo) * (1.0 - 0.12 * li) * (0.97 + 0.06 * gr(u)); h = 0.4 + 0.4 * mo + 0.1 * gr(u * 2.0); r = 0.78 - 0.26 * mo - 0.08 * ra; }',
    '  else if (uM == 13) { float q = u.x * 6.0, k = floor(q), p = fract(q); float j = smoothstep(0.0, 0.07, p) * smoothstep(0.0, 0.07, 1.0 - p); float s = ha(vec2(k, 2.0)); vec2 w = fil(vec2(u.y + s, u.x * 1.0 + s * 3.0), s); c = vec3(0.8 + 0.34 * s) * mix(vec3(0.8, 0.74, 0.68), vec3(1.1), w.x * 0.6 + 0.4) * (0.86 + 0.28 * w.y) * (0.3 + 0.7 * j); h = j * 0.85 + 0.1 * w.y; r = 0.42 + 0.2 * w.y; ao = 0.4 + 0.6 * j; }',
    '  else if (uM == 14) { vec2 q = u * vec2(4.0, 8.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 k = vec2(mod(floor(q.x), 4.0), floor(q.y)), p = fract(q); p += (vec2(n(u * 4.0), n(u * 4.0 + 0.5)) - 0.5) * vec2(0.03, 0.06); float j = bo(p, vec2(0.04, 0.08)); float s = ha(k), w = f(u * 3.0 + s); c = vec3(0.76 + 0.34 * s) * (0.74 + 0.5 * w) * mix(vec3(1.04, 1.0, 0.92), vec3(0.95, 0.98, 1.04), ha(k + 4.0)) * (0.45 + 0.55 * j); h = j * 0.66 + w * 0.26 + s * 0.08; r = 0.88; ao = 0.4 + 0.6 * j; }',
    '  else if (uM == 15) { vec2 q = u * 2.0, k = floor(q), p = fract(q); float d = mod(k.x + k.y, 2.0); vec2 w = vec2(n(u + 0.1), n(u + 0.6)) - 0.5; float v = pow(1.0 - abs(n(u * 2.0 + w * 0.5 + d * 0.4) * 2.0 - 1.0), 14.0); float j = bo(p, vec2(0.008)); vec3 bl = mix(vec3(1.0 + 0.06 * n(u * 2.0)), vec3(0.58, 0.58, 0.6), v * 0.8), no = mix(vec3(0.055, 0.055, 0.062), vec3(0.42, 0.4, 0.38), v * 0.7); c = mix(bl, no, d) * (0.5 + 0.5 * j); h = j; r = mix(0.7, 0.08, j); ao = 0.7 + 0.3 * j; }',
    '  else if (uM == 16) { float s = gr(vec2(u.x * 0.02, u.y * 1.0)) * 0.5 + n(vec2(u.x * 1.0, u.y * 20.0)) * 0.5; float ray = smoothstep(0.992, 1.0, gr(vec2(u.x * 0.06, u.y * 1.0))); c = vec3(0.9 + 0.2 * s) * (0.94 + 0.1 * n(u)); h = s; r = 0.3 + 0.18 * s + 0.1 * n(u * 2.0) + 0.1 * ray; m = 1.0; }',
    '  else if (uM == 18) { vec2 q = u * 4.0; vec2 k = floor(q), p = fract(q) - 0.5; float g = gr(u * 2.0); float d = abs(p.x) + abs(p.y); float mo = smoothstep(0.03, 0.0, abs(d - 0.4)) * 0.8 + smoothstep(0.02, -0.02, length(p) - 0.1) * 0.8; float a = atan(p.y, p.x); mo = max(mo, smoothstep(0.03, -0.01, length(p) - 0.2 - 0.06 * cos(a * 4.0)) * 0.5); c = mix(vec3(0.82 + 0.3 * g), vec3(1.55, 3.0, 1.5) * (0.8 + 0.3 * g), mo * 0.55); h = g * 0.6 + mo * 0.3; r = 0.96; ao = 0.72 + 0.28 * g; }',
    '  else if (uM == 19) { vec4 a1 = L( u * 4.0); float g1 = smoothstep(0.0, 0.5, a1.b); h = g1 * (0.4 + 0.6 * a1.a); c = vec3(0.6 + 0.8 * a1.a) * (0.45 + 0.55 * g1) * (0.85 + 0.3 * n(u)); r = 0.92; ao = 0.4 + 0.6 * g1; }',
    '  else if (uM == 20) { vec2 q = vec2(u.x, u.y * 10.0); float k = floor(q.y), p = fract(q.y); float s = ha(vec2(k, 9.0)); float j = smoothstep(0.0, 0.09, p) * smoothstep(0.0, 0.09, 1.0 - p); float bt = smoothstep(0.0, 0.006, abs(fract(u.x + s) - 0.5)); j *= 0.3 + 0.7 * bt; vec2 w = fil(vec2(u.x + s, u.y + s * 4.0), s); c = mix(vec3(0.07, 0.08, 0.1), vec3(0.84 + 0.26 * s) * (0.84 + 0.3 * w.y) * (0.9 + 0.14 * w.x), smoothstep(0.3, 0.7, j)); h = j * 0.9 + w.y * 0.1; r = 0.5 + 0.2 * w.y; ao = 0.5 + 0.5 * j; }',
    '  else if (uM == 21) { vec2 q = u * 4.0, k = floor(q), p = fract(q); vec2 d = min(p, 1.0 - p); float j = bo(p, vec2(0.035)), bi = smoothstep(0.0, 0.1, min(d.x, d.y)); c = mix(vec3(0.66, 0.66, 0.64), vec3(0.96 + 0.07 * ha(k)), j); h = j * 0.6 + bi * 0.4 + (ha(k + 7.0) - 0.5) * 0.02 * p.x; r = mix(0.85, 0.07 + 0.04 * n(u * 2.0), j); ao = 0.7 + 0.3 * j; }',
    '  else if (uM == 22) { vec2 q = vec2(u.x * 3.0, u.y * 2.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 p = fract(q) - 0.5; p.y *= 1.5; float a = atan(p.x, p.y), d = length(p); float fl = smoothstep(0.02, -0.02, d - 0.3 * abs(cos(a * 1.5)) * (0.7 + 0.3 * cos(a * 3.0)) - 0.05); float an = smoothstep(0.02, 0.0, abs(d - 0.42)); float mo = max(fl * (1.0 - 0.7 * smoothstep(0.02, -0.02, d - 0.08)), an); c = vec3(0.84 + 0.12 * gr(u)) * (1.0 + 0.42 * mo); h = mo * 0.6 + gr(u * 2.0) * 0.3; r = 0.95 - 0.35 * mo; }',
    '  else if (uM == 23) { vec2 q = u * 2.0, p = fract(q); float j = bo(p, vec2(0.012)); vec2 d = min(p, 1.0 - p); float ri = 0.0; vec2 rr = vec2(fract(p.x * 5.0) - 0.5, p.y); ri = max(ri, smoothstep(0.011, 0.006, length(vec2(rr.x * 0.2, min(d.y, 1.0) - 0.045)))); rr = vec2(fract(p.y * 5.0) - 0.5, p.x); ri = max(ri, smoothstep(0.011, 0.006, length(vec2(rr.x * 0.2, d.x - 0.045)))); float s = n(vec2(u.x * 20.0, u.y * 1.0)); c = vec3(0.86 + 0.2 * s) * (0.9 + 0.18 * ha(floor(q))) * (0.35 + 0.65 * j) * (1.0 + 0.2 * ri); h = j * 0.6 + ri * 0.4; r = 0.34 + 0.2 * s; m = 0.85; ao = 0.5 + 0.5 * j; }',
    '  else if (uM == 24) { float w = f(u * 4.0), v = n(u); c = vec3(0.95 + 0.06 * v + 0.04 * (w - 0.5)); h = w; r = 0.9; }',
    '  else if (uM == 25) { vec2 q = u * vec2(6.0, 4.0); vec2 k = floor(q), p = fract(q); float s = ha(k); float cy = sqrt(max(0.0, 1.0 - pow(p.x * 2.0 - 1.0, 2.0))); float bout = smoothstep(0.0, 0.1, p.y); h = cy * 0.7 + (1.0 - p.y) * 0.3 * bout; c = mix(vec3(0.66, 0.6, 0.58), vec3(1.25, 1.1, 1.0), s) * (0.7 + 0.5 * f(u * 2.0 + s)) * (0.3 + 0.7 * smoothstep(0.0, 0.5, cy)) * (0.45 + 0.55 * bout); r = 0.85; ao = 0.3 + 0.7 * smoothstep(0.0, 0.6, cy); }',
    '  else if (uM == 26) { vec4 a1 = L( u * 1.0), a2 = L( u * 2.0 + 0.4); float g1 = smoothstep(0.0, 0.5, a1.b), g2 = smoothstep(0.0, 0.5, a2.b); h = g1 * 0.5 * a1.a + g2 * 0.5 * a2.a; c = mix(vec3(0.5, 0.6, 0.45), vec3(1.4, 1.35, 1.0), a2.a * 0.7 + 0.3 * a1.a) * (0.25 + 0.75 * g2) * (0.5 + 0.5 * g1); r = 0.55; ao = 0.25 + 0.75 * g2 * (0.5 + 0.5 * g1); }',
    '  else if (uM == 27 || uM == 41) { vec2 q = u * 24.0; vec2 p = fract(q) - 0.5; float d = mod(floor(q.x) + floor(q.y), 2.0); float t = d < 0.5 ? cos(p.x * 3.14) * (0.6 + 0.4 * cos(p.y * 3.14)) : cos(p.y * 3.14) * (0.6 + 0.4 * cos(p.x * 3.14)); h = t * 0.85 + 0.15 * gr(u); c = vec3(0.74 + 0.34 * t) * (0.92 + 0.16 * gr(u * 1.0)) * (0.96 + 0.08 * n(u)); r = 0.95; ao = 0.6 + 0.4 * t; }',
    '  else if (uM == 29) { vec4 a1 = L( u * 2.0); float g1 = smoothstep(0.0, 0.18, a1.b); h = 0.3 + 0.5 * g1 + 0.2 * n(u * 3.0); c = vec3(0.8 + 0.24 * g1) * (0.86 + 0.28 * n(u)); r = 0.36 + 0.22 * (1.0 - g1) + 0.12 * n(u * 2.0); ao = 0.7 + 0.3 * g1; }',
    '  else if (uM == 30) { float co = floor(u.x * 2.0), x = fract(u.x * 2.0), si = co < 0.5 ? 1.0 : -1.0; float yy = u.y * 12.0 + si * x * 6.0; float k = mod(floor(yy), 12.0), p = fract(yy); float s = ha(vec2(k, co + 4.0)); float j = smoothstep(0.0, 0.035, p) * smoothstep(0.0, 0.035, 1.0 - p) * smoothstep(0.0, 0.008, x) * smoothstep(0.0, 0.008, 1.0 - x); vec2 d = normalize(vec2(1.0, -si)); vec2 w = vec2(n(vec2(dot(u, d) * 1.0, yy * 0.5 + s)), n(vec2(dot(u, d) * 2.0 + s, yy * 1.7))); c = vec3(0.74 + 0.44 * s) * (0.84 + 0.32 * w.y) * mix(vec3(0.94, 0.97, 1.02), vec3(1.06, 1.0, 0.92), ha(vec2(k, co + 8.0))) * (0.4 + 0.6 * j); h = j * 0.85 + w.y * 0.1; r = 0.2 + 0.18 * w.y + (1.0 - j) * 0.4; ao = 0.55 + 0.45 * j; }',
    '  else if (uM == 31) { vec2 q = u * 3.0; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 k = floor(q), p = fract(q) - 0.5; float a = atan(p.y, p.x) + ha(vec2(mod(k.x, 3.0), k.y)) * 6.0, d = length(p); float fl = smoothstep(0.02, -0.02, d - 0.2 - 0.07 * cos(a * 5.0)), co = smoothstep(0.02, -0.02, d - 0.06); vec2 e = p - vec2(0.26, -0.2); float fe = smoothstep(0.02, -0.01, length(e * vec2(1.0, 2.4)) - 0.11); e = p - vec2(-0.27, 0.22); fe = max(fe, smoothstep(0.02, -0.01, length(e * vec2(2.4, 1.0)) - 0.11)); c = vec3(1.0); c = mix(c, vec3(1.12, 0.74, 0.74), fl * 0.8); c = mix(c, vec3(1.25, 1.1, 0.5), co); c = mix(c, vec3(0.6, 0.86, 0.6), fe * 0.8); c *= 0.97 + 0.06 * gr(u); h = 0.4 + 0.3 * fl + 0.3 * fe; r = 0.82; }',
    '  else if (uM == 32) { float o = 0.5 + 0.5 * sin(u.x * 6.2831853 * 60.0); c = vec3(0.9 + 0.1 * o) * (0.86 + 0.26 * f(u)) ; h = o * 0.4 + 0.3 * n(u); r = 0.93; }',
    '  else if (uM == 33) { vec4 a1 = L( u * 4.0), a2 = L( u * 8.0 + 0.2); c = vec3(0.5 + 0.9 * a1.a * 0.6 + 0.5 * a2.a); c = mix(c, vec3(0.25), step(0.82, a2.a)); c = mix(c, vec3(1.7), step(0.93, a1.a) * 0.7); r = 0.12; }',
    '  else if (uM == 34) { vec2 q = u * 6.0; vec2 k = floor(q), p = fract(q); float d = mod(k.x + k.y, 2.0); float t = d < 0.5 ? sin(p.y * 3.14) : sin(p.x * 3.14); h = t; c = vec3(0.5 + 0.6 * t) * (0.85 + 0.3 * gr(u * 0.5)); r = 0.7; ao = 0.35 + 0.65 * t; }',
    '  else if (uM == 35) { float w = n(vec2(u.x * 3.0 + n(u) * 0.3, u.y * 1.0)), v = n(vec2(u.x * 8.0, u.y * 2.0)); float cr = smoothstep(0.35, 0.55, w); h = cr * 0.7 + v * 0.3; c = vec3(0.45 + 0.75 * cr) * (0.75 + 0.5 * v); r = 0.95; ao = 0.3 + 0.7 * cr; }',
    '  else if (uM == 36) { h = gr(u * 1.0); c = vec3(0.96 + 0.06 * h); r = 0.42 + 0.14 * h; }',
    '  else if (uM == 37) { h = 0.5; c = vec3(0.97 + 0.05 * n(u)); r = 0.13 + 0.1 * n(u * 2.0); m = 1.0; }',
    '  else if (uM == 38) { h = 0.5; c = vec3(1.0); r = 0.06 + 0.04 * n(u); }',
    '  else if (uM == 39) { vec2 q = u * vec2(6.0, 8.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 k = vec2(mod(floor(q.x), 6.0), floor(q.y)), p = fract(q); float s = ha(k); float j = smoothstep(0.0, 0.04, p.x) * smoothstep(0.0, 0.04, 1.0 - p.x); h = (1.0 - p.y) * 0.7 * j + 0.2 * n(vec2(u.x * 14.0, u.y * 2.0)); c = vec3(0.7 + 0.5 * s) * (0.75 + 0.45 * n(vec2(u.x * 12.0, u.y * 2.0))) * (0.4 + 0.6 * j) * (0.5 + 0.5 * smoothstep(0.0, 0.12, p.y)); r = 0.9; ao = 0.5 + 0.5 * j; }',
    '  else if (uM == 40) { vec2 q = u * 2.0, p = fract(q); float j = bo(p, vec2(0.02)); vec4 a1 = L( u * 5.0); float po = smoothstep(0.78, 0.86, a1.a) * smoothstep(0.1, 0.3, a1.b); c = mix(vec3(0.8, 0.81, 0.83), vec3(0.97 + 0.05 * gr(u)), j) * (1.0 - 0.28 * po * j); h = mix(1.0, 0.6 - 0.3 * po, j); r = 0.92; }',
    '  h = clamp(h, 0.0, 1.0); float hh = floor(h * 255.0); oC = uQ == 0 ? vec4(clamp(c * 0.5, 0.0, 1.0), clamp(r, 0.03, 1.0)) : vec4(hh / 255.0, h * 255.0 - hh, m, ao);',
    '}',
  ];
  var PAQUET = 4, DEBUT = CORPS.slice(0, 2), FINC = CORPS.slice(-2), LIGNES = CORPS.slice(2, -2).map(function (l) { return l.replace(/^ *(else )?if/, '  if'); });
  function paquets() {
    var P = [];
    for (var i = 0; i < LIGNES.length; i += PAQUET) P.push(LIGNES.slice(i, i + PAQUET));
    return P;
  }
  var FS_N = [
    '#version 300 es', 'precision highp float;', 'uniform sampler2D uH; uniform float uS; uniform float uP;', 'out vec4 oB;',
    'float H(vec2 d){ vec4 t = texture(uH, (gl_FragCoord.xy + d) / uS); return t.r + t.g / 255.0; }',
    'void main(){ vec4 t = texture(uH, gl_FragCoord.xy / uS); float dx = (H(vec2(1, 0)) - H(vec2(-1, 0))) * uP, dy = (H(vec2(0, 1)) - H(vec2(0, -1))) * uP; vec2 p = vec2(-dx, -dy); p /= sqrt(1.0 + dot(p, p)); oB = vec4(p * 0.5 + 0.5, t.a, t.b); }',
  ].join('\n');

  function lancer(gl, lanceur) { return [lanceur(gl, VS, FS_N, ['uH', 'uS', 'uP'])].concat(paquets().map(function (l) { return lanceur(gl, VS, TETE + '\n' + DEBUT.concat(l, FINC).join('\n'), ['uB', 'uS', 'uM', 'uQ']); })); }
  // gl : WebGL2 ; programmes : ceux de lancer(), prêts ; S : côté des textures (64 à 512)
  function fabriquer(gl, programmes, S) {
    var pN = programmes[0], qui = [];
    for (var p0 = 0; p0 < programmes.length; p0++) if (!programmes[p0]) return null;
    paquets().forEach(function (l, j) { l.forEach(function (t) { (t.split('{')[0].match(/uM == (\d+)/g) || []).forEach(function (q) { qui[+q.slice(6)] = programmes[j + 1]; }); }); });
    var nb = LISTE.length, niv = Math.round(Math.log2(S)) + 1;
    function tableau() {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, niv, gl.RGBA8, S, S, nb);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      var an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(S > 256 ? 8 : 4, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    }
    function plate(donnees, T, filtre) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, T, T, 0, gl.RGBA, gl.UNSIGNED_BYTE, donnees);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtre); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtre);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return t;
    }
    gl.activeTexture(gl.TEXTURE0);
    var ta = tableau(), tb = tableau(), tbr = plate(bruit(), 256, gl.LINEAR), th = plate(null, S, gl.NEAREST);
    var fa = gl.createFramebuffer(), fn = gl.createFramebuffer(), fh = gl.createFramebuffer(), vao = gl.createVertexArray(), vb = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.viewport(0, 0, S, S);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fh); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, th, 0);
    for (var i = 0; i < nb; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fa);
      var pA = qui[i] || qui[0];
      gl.useProgram(pA.p); gl.bindTexture(gl.TEXTURE_2D, tbr);
      gl.uniform1i(pA.u.uB, 0); gl.uniform1f(pA.u.uS, S); gl.uniform1i(pA.u.uM, i);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, ta, 0, i); gl.uniform1i(pA.u.uQ, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fh); gl.uniform1i(pA.u.uQ, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fn);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tb, 0, i);
      gl.useProgram(pN.p); gl.bindTexture(gl.TEXTURE_2D, th);
      gl.uniform1i(pN.u.uH, 0); gl.uniform1f(pN.u.uS, S); gl.uniform1f(pN.u.uP, LISTE[i][2] / (2 * LISTE[i][1] / S));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, ta); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tb); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.deleteFramebuffer(fa); gl.deleteFramebuffer(fn); gl.deleteFramebuffer(fh); gl.deleteTexture(tbr); gl.deleteTexture(th); programmes.forEach(function (p) { gl.deleteProgram(p.p); });
    gl.bindVertexArray(null); gl.deleteVertexArray(vao); gl.deleteBuffer(vb);
    return { a: ta, b: tb };
  }

  window.CED_MATIERES = { lancer: lancer, fabriquer: fabriquer, TAILLE: TAILLE, N: N, LISTE: LISTE };
})();
