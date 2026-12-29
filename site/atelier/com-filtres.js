/* Maurice · Communication : les 4 filtres, Lumière et Contraste.
   La seule définition du rendu. La machine du lot 2 doit reprendre exactement ces nombres et cet ordre.
   L'original n'est jamais modifié : le filtre est un réglage appliqué à l'affichage et à la fabrication. */
(function(){
  const F = {
    original:{ nom:'Original',            r:1,    g:1,    b:1,    sat:1,    s:0,    noir:0 },
    chaud:   { nom:'Spectaculaire chaud', r:1.08, g:1.01, b:0.90, sat:1.25, s:0.35, noir:0 },
    froid:   { nom:'Spectaculaire froid', r:0.92, g:1.00, b:1.10, sat:1.15, s:0.35, noir:0 },
    argente: { nom:'Argenté',             r:0.98, g:1.00, b:1.03, sat:0,    s:0.30, noir:0.025 }
  };
  const GAMMA = { '-2':1.40, '-1':1.18, '0':1, '1':0.85, '2':0.72 };
  const CONTRASTE = { '-2':0.80, '-1':0.90, '0':1, '1':1.12, '2':1.25 };

  const SOMMET = 'attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }';
  const POINT = `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec3 gain; uniform float sat, s, noir, gam, k; uniform vec2 ech;
    void main(){
      vec3 c = texture2D(t, vec2(.5) + (v - vec2(.5)) * ech).rgb;
      if(sat > 0.) c *= gain;
      float y = dot(c, vec3(.2126, .7152, .0722));
      c = vec3(y) + (c - vec3(y)) * sat;
      if(sat == 0.) c *= gain;
      c = clamp(c, 0., 1.);
      c = c + s * (c * c * (3. - 2. * c) - c);
      c = vec3(noir) + c * (1. - noir);
      c = pow(c, vec3(gam));
      gl_FragColor = vec4(clamp((c - .5) * k + .5, 0., 1.), 1.);
    }`;

  /* un « peintre » : une toile WebGL de taille fixe ; la source la remplit (recadrée au centre, sans déformer) */
  function peintre(largeur, hauteur){
    const toile = document.createElement('canvas'); toile.width = largeur; toile.height = hauteur;
    const gl = toile.getContext('webgl', { preserveDrawingBuffer:true });
    if(!gl) throw new Error('Ce navigateur ne sait pas appliquer les filtres.');
    const piece = (genre, code) => { const x = gl.createShader(genre); gl.shaderSource(x, code); gl.compileShader(x); if(!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const prog = gl.createProgram(); gl.attachShader(prog, piece(gl.VERTEX_SHADER, SOMMET)); gl.attachShader(prog, piece(gl.FRAGMENT_SHADER, POINT)); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(x => gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]));
    const u = n => gl.getUniformLocation(prog, n);
    return { toile, dessiner(source, sl, sh, reglage, zoom){
      const r = reglage || {}, f = F[r.filtre] || F.original, a = sl / sh, A = toile.width / toile.height, z = zoom || 1;
      gl.viewport(0, 0, toile.width, toile.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      gl.uniform3f(u('gain'), f.r, f.g, f.b); gl.uniform1f(u('sat'), f.sat); gl.uniform1f(u('s'), f.s); gl.uniform1f(u('noir'), f.noir);
      gl.uniform1f(u('gam'), GAMMA[r.lumiere || 0]); gl.uniform1f(u('k'), CONTRASTE[r.contraste || 0]);
      gl.uniform2f(u('ech'), (a > A ? A / a : 1) / z, (a > A ? 1 : a / A) / z);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }, liberer(){ const x = gl.getExtension('WEBGL_lose_context'); if(x) x.loseContext(); } };
  }

  /* petite image filtrée pour les bandes (gardée en mémoire) */
  const cache = new Map();
  let petit = null;
  const neutre = r => (!r.filtre || r.filtre === 'original') && !r.lumiere && !r.contraste;
  function vignette(src, reglage, fini){
    if(!src || neutre(reglage)) return src;
    const cle = src.length + src.slice(-40) + '|' + reglage.filtre + reglage.lumiere + reglage.contraste;
    if(cache.has(cle)) return cache.get(cle) || src;
    cache.set(cle, null);
    const im = new Image();
    im.onload = () => { try { if(!petit) petit = peintre(320, 240); petit.dessiner(im, im.naturalWidth, im.naturalHeight, reglage); cache.set(cle, petit.toile.toDataURL('image/jpeg', .86)); if(fini) fini(); } catch(e){ console.warn(e); } };
    im.src = src;
    return src;
  }

  /* sans réglage : la source posée telle quelle, recadrée au centre comme le fait le peintre (lecture plus fluide) */
  function poser(x, source, sl, sh, l, h, zoom){
    const a = sl / sh, A = l / h, z = zoom || 1, w = sl * (a > A ? A / a : 1) / z, k = sh * (a > A ? 1 : a / A) / z;
    x.drawImage(source, (sl - w) / 2, (sh - k) / 2, w, k, 0, 0, l, h);
  }

  /* la partie de l'image publiée : au format demandé, autour du point choisi, avec le zoom à l'instant p (0 à 1) */
  function cadre(sl, sh, ratio, m, p){
    let l = sl / sh > ratio ? sh * ratio : sl, h = sl / sh > ratio ? sh : sl / ratio;
    const force = Number(m.zoom_force) || 1.5, a = Math.min(1, Math.max(0, p || 0));
    const z = m.zoom === 'avant' ? 1 + (force - 1) * a : m.zoom === 'arriere' ? force - (force - 1) * a : 1;
    l /= z; h /= z;
    const cx = (m.zoom_x == null ? .5 : Number(m.zoom_x)) * sl, cy = (m.zoom_y == null ? .5 : Number(m.zoom_y)) * sh;
    return { x:Math.min(sl - l, Math.max(0, cx - l / 2)), y:Math.min(sh - h, Math.max(0, cy - h / 2)), l, h };
  }

  window.ComFiltres = { FILTRES:F, peintre, vignette, neutre, poser, cadre };
})();
