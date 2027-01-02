/* Maurice · Communication : la fenêtre « Couper et zoomer ».
   On fait glisser le curseur, on coupe, on enlève les morceaux en trop ; le zoom se pose en cliquant sur l'image.
   La vidéo d'origine n'est jamais modifiée : seuls les temps gardés et le point de zoom sont enregistrés. */
(function(){
  const PHOTO_S = 2.5, MAXI_S = 180, VIGNETTES = 14;
  const dixieme = v => Math.round(v * 10) / 10;
  const mm = s => { const d = Math.round(s * 10); return Math.floor(d / 600) + ':' + String(Math.floor(d / 10) % 60).padStart(2, '0') + ',' + (d % 10); };
  const attendre = (el, ev) => new Promise((ok, non) => { el.addEventListener(ev, ok, { once:true }); el.addEventListener('error', non, { once:true }); });

  /* la bande entière : les morceaux gardés, et entre eux ce qui a été enlevé */
  function bande(duree, gardes){
    const neuf = (a, b, garde, m) => ({ a, b, garde, zoom:m && m.zoom || '', x:m && m.x != null ? m.x : .5, y:m && m.y != null ? m.y : .5, force:m && m.force || 1.5 });
    if(!gardes.length) return [neuf(0, duree, true)];
    const l = []; let fin = 0;
    for(const g of [...gardes].sort((p, q) => p.debut - q.debut)){
      const a = Math.max(fin, Math.min(g.debut, duree)), b = Math.min(g.fin, duree);
      if(b - a < .05) continue;
      if(a - fin > .15) l.push(neuf(fin, a, false));
      l.push(neuf(a, b, true, g)); fin = b;
    }
    if(duree - fin > .15) l.push(neuf(fin, duree, false));
    return l.length ? l : [neuf(0, duree, true)];
  }

  function ouvrir({ titre, type, url, src, ratio, morceaux:gardes, depart, terminer, suite }){
    const video = type === 'video';
    const fen = document.createElement('div'); fen.className = 'cpFen';
    fen.innerHTML =
      '<header><h2></h2><div class="droite"><button data-c="fermer">Fermer sans rien changer</button><button class="n" data-c="fini">' + (suite || 'Terminé') + '</button></div></header>' +
      '<div class="cpHaut"><div class="zone"><b>' + (video ? 'La vidéo' : 'La photo') + ' · cliquez pour placer le centre du cadre</b><canvas class="source"></canvas></div>' +
      '<div class="zone"><b>Le cadrage publié</b><canvas class="rendu"></canvas></div>' +
      '<div class="cpReg"><p><b>' + (video ? 'Zoom du morceau entouré' : 'Zoom de la photo') + '</b></p>' +
      '<button data-z="avant">Zoom avant (on s’approche)</button><button data-z="arriere">Zoom arrière (on s’éloigne)</button>' +
      '<div class="cpForce"><button data-c="moins" aria-label="dézoomer">−</button><span class="cpGlisse"><i title="× 1,5"></i><input type="range" class="force" min="1" max="2.2" step="0.1" aria-label="force du zoom"></span><button data-c="plus" aria-label="zoomer">+</button></div>' +
      '<p class="cpNet"><b class="forceTxt"></b> <span></span></p><button class="lien" data-z="">' + (video ? 'Revenir au plan large' : 'Revenir au mouvement léger') + '</button>' +
      '<p class="doux">Plus on zoome, plus l’image perd en netteté.</p></div></div>' +
      '<div class="cpBarre"><button data-c="lire">▶ Lecture</button>' +
      (video ? '<button class="n" data-c="couper">✂ Couper ici</button><button data-c="enlever">Enlever ce morceau</button><button data-c="annuler">↶ Annuler</button>' : '') + '<span class="temps"></span></div>' +
      (video ? '<div class="cpPiste"><div class="vignettes"></div><div class="morceaux"></div><div class="curseur"></div></div><p class="doux">Faites glisser le point noir, puis « Couper ici ». Au clavier : Espace, C, Suppr, ← →.</p>' : '') +
      '<p class="cpDit" hidden></p>';
    document.body.appendChild(fen);
    const $ = s => fen.querySelector(s);
    $('h2').textContent = titre;
    const gauche = $('.source'), gx = gauche.getContext('2d'), droite = $('.rendu'), dx = droite.getContext('2d');
    droite.width = 360; droite.height = Math.round(360 / ratio);
    $('.cpHaut').style.setProperty('--ratio', ratio);
    const image = document.createElement('canvas'), ix = image.getContext('2d');
    let el = null, photo = null, duree = PHOTO_S, t = 0, joue = false, fin = null, avant = 0, pret = false, ferme = false, boucle = 0;
    let morceaux = [], memoire = [];

    const ici = () => morceaux.find(m => t >= m.a && t < m.b) || morceaux[morceaux.length - 1];
    const dire = x => { const d = $('.cpDit'); d.textContent = x; d.hidden = false; clearTimeout(dire.t); dire.t = setTimeout(() => d.hidden = true, 3500); };
    const retenir = () => memoire.push(JSON.stringify(morceaux));
    const cadreDe = m => {
      const p = (t - m.a) / (m.b - m.a);
      const vu = !video && !m.zoom ? { zoom:'avant', zoom_force:1.06, zoom_x:m.x, zoom_y:m.y } : { zoom:m.zoom, zoom_force:m.force, zoom_x:m.x, zoom_y:m.y };
      return ComFiltres.cadre(image.width, image.height, ratio, vu, p);
    };

    function peindre(){
      if(!pret) return;
      if(el) ix.drawImage(el, 0, 0, image.width, image.height); else ix.drawImage(photo, 0, 0, image.width, image.height);
      const m = ici(), c = cadreDe(m);
      gx.drawImage(image, 0, 0);
      gx.fillStyle = 'rgba(0,0,0,.5)';
      gx.fillRect(0, 0, c.x, image.height); gx.fillRect(c.x + c.l, 0, image.width - c.x - c.l, image.height);
      gx.fillRect(c.x, 0, c.l, c.y); gx.fillRect(c.x, c.y + c.h, c.l, image.height - c.y - c.h);
      gx.strokeStyle = '#fff'; gx.lineWidth = 3; gx.strokeRect(c.x, c.y, c.l, c.h);
      const px = m.x * image.width, py = m.y * image.height, r = Math.max(image.width, image.height) / 70;
      gx.beginPath(); gx.arc(px, py, r, 0, 7); gx.lineWidth = 7; gx.strokeStyle = '#000'; gx.stroke(); gx.lineWidth = 3; gx.strokeStyle = '#fff'; gx.stroke();
      dx.drawImage(image, c.x, c.y, c.l, c.h, 0, 0, droite.width, droite.height);
      if(!m.garde){ dx.fillStyle = 'rgba(255,255,255,.85)'; dx.fillRect(0, 0, droite.width, droite.height); dx.fillStyle = '#111'; dx.font = '700 34px Arial'; dx.textAlign = 'center'; dx.fillText('enlevé', droite.width / 2, droite.height / 2); dx.textAlign = 'left'; }
      suivre();
    }
    /* tout ce qui suit la souris sans attendre l'image : le point, le temps, le morceau, les réglages */
    function suivre(){
      const m = ici(), force = m.zoom ? m.force : 1;
      fen.querySelectorAll('button[data-z]:not(.lien)').forEach(b => b.classList.toggle('on', b.dataset.z === m.zoom));
      $('.force').value = force; $('.force').disabled = !m.zoom; $('[data-c="moins"]').disabled = !m.zoom; $('[data-c="plus"]').disabled = force >= 2.2;
      $('.forceTxt').textContent = '× ' + String(force).replace('.', ',');
      const net = $('.cpNet span'); net.textContent = force > 1.5 ? 'peut être flou' : 'net'; net.className = force > 1.5 ? 'flou' : '';
      const garde = morceaux.filter(x => x.garde).reduce((s, x) => s + x.b - x.a, 0);
      $('.temps').textContent = video ? mm(t) + ' · gardé ' + Math.round(garde) + ' s sur ' + Math.round(duree) + ' s' : '';
      if(video){
        $('.curseur').style.left = (t / duree * 100) + '%';
        fen.querySelectorAll('.morceau').forEach((e, i) => e.classList.toggle('ici', morceaux[i] === m));
        $('[data-c="enlever"]').textContent = m.garde ? 'Enlever ce morceau' : 'Remettre ce morceau';
        $('[data-c="annuler"]').disabled = !memoire.length;
      }
    }
    function pieces(){
      if(video) $('.morceaux').innerHTML = morceaux.map(m => '<div class="morceau' + (m.garde ? '' : ' non') + '" style="left:' + (m.a / duree * 100) + '%;width:' + ((m.b - m.a) / duree * 100) + '%">' +
        (m.garde ? (m.zoom ? '<i>zoom ' + (m.zoom === 'avant' ? 'avant' : 'arrière') + '</i>' : '') : 'enlevé') + '</div>').join('');
      peindre();
    }
    /* le point bouge tout de suite ; l'image est cherchée ensuite, une à la fois */
    function aller(x){ t = Math.min(duree - .05, Math.max(0, x)); if(!el) return peindre(); if(pret) suivre(); if(!el.seeking) el.currentTime = t + .001; }
    function arreter(){ joue = false; fin = null; cancelAnimationFrame(boucle); if(el) el.pause(); $('[data-c="lire"]').textContent = '▶ Lecture'; peindre(); }
    function lancer(jusqua){
      if(!pret) return;
      cancelAnimationFrame(boucle);
      joue = true; fin = jusqua == null ? null : jusqua; avant = performance.now(); $('[data-c="lire"]').textContent = '❚❚ Pause';
      if(!el && t >= duree - .1) t = 0;
      if(el){ if(Math.abs(el.currentTime - t) > .05) el.currentTime = t; el.play().catch(() => {}); }
      const tour = maintenant => {
        if(!joue || ferme) return;
        if(el) t = el.currentTime; else { t += Math.max(0, maintenant - avant) / 1000; avant = maintenant; }
        if(fin != null && t >= fin){ t = fin - .05; return arreter(); }
        const m = ici();
        if(fin == null && !m.garde){ const suite = morceaux.find(x => x.garde && x.a >= m.b - .001); if(!suite) return arreter(); t = suite.a; if(el) el.currentTime = t; }
        if(t >= duree - .05 || (el && el.ended)){ t = duree - .05; return arreter(); }
        peindre(); boucle = requestAnimationFrame(tour);
      };
      boucle = requestAnimationFrame(tour);
    }
    const montrerZoom = () => { const m = ici(); arreter(); t = m.a; if(el) el.currentTime = t; lancer(m.b); };

    function couper(){
      const m = ici(); if(t - m.a < .3 || m.b - t < .3) return dire('Placez le point noir plus loin du bord du morceau.');
      retenir(); const i = morceaux.indexOf(m), autre = Object.assign({}, m, { a:t }); m.b = t; morceaux.splice(i + 1, 0, autre); pieces();
    }
    function enlever(){
      const m = ici(); if(m.garde && morceaux.filter(x => x.garde).length < 2) return dire('Il faut garder au moins un morceau : coupez d’abord.');
      retenir(); m.garde = !m.garde; pieces();
    }
    function fermer(){
      ferme = true; joue = false; cancelAnimationFrame(boucle); removeEventListener('keydown', clavier, true);
      if(el){ el.pause(); el.removeAttribute('src'); el.load(); }
      fen.remove();
    }
    function fini(){
      if(!pret) return dire('Encore un instant…');
      const gardes = morceaux.filter(m => m.garde);
      if(video && gardes.reduce((s, m) => s + m.b - m.a, 0) > MAXI_S + .5) return dire('Plus de 3 minutes gardées : enlevez des morceaux.');
      const liste = gardes.map(m => ({ debut:dixieme(m.a), fin:dixieme(Math.floor(m.b * 10) / 10), zoom:m.zoom, x:Math.round(m.x * 1000) / 1000, y:Math.round(m.y * 1000) / 1000, force:m.force }));
      fermer(); terminer(liste);
    }

    /* à × 1, il n'y a plus de zoom : on est revenu au plan large */
    const plat = m => { if(m.zoom && m.force <= 1){ m.zoom = ''; m.force = 1.5; } };
    function doser(pas){
      if(!pret) return;
      const m = ici(); if(!m.zoom){ if(pas < 0) return; m.zoom = 'avant'; m.force = 1.2; } else m.force = Math.min(2.2, dixieme(m.force + pas));
      plat(m); pieces(); if(m.zoom) montrerZoom();
    }
    const GESTES = { fermer, fini, moins:() => doser(-.1), plus:() => doser(.1), lire:() => joue ? arreter() : lancer(), couper:() => { arreter(); couper(); }, enlever:() => { arreter(); enlever(); },
      annuler:() => { arreter(); if(memoire.length){ morceaux = JSON.parse(memoire.pop()); pieces(); } } };
    fen.addEventListener('click', e => {
      const b = e.target.closest('button'); if(!b || b.disabled) return;
      if(b.dataset.c) return GESTES[b.dataset.c]();
      if(b.dataset.z != null && pret){ retenir(); ici().zoom = b.dataset.z; pieces(); montrerZoom(); }
    });
    $('.force').oninput = e => { if(!pret) return; ici().force = Number(e.target.value); pieces(); };
    $('.force').onchange = () => { if(!pret) return; plat(ici()); pieces(); if(ici().zoom) montrerZoom(); };
    gauche.onclick = e => {
      if(!pret) return;
      const r = gauche.getBoundingClientRect(), m = ici(); retenir();
      m.x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); m.y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      pieces(); if(m.zoom) montrerZoom();
    };
    if(video){
      const piste = $('.cpPiste');
      const viser = e => { if(!pret) return; const r = piste.getBoundingClientRect(); aller((e.clientX - r.left) / r.width * duree); };
      piste.onpointerdown = e => { arreter(); piste.setPointerCapture(e.pointerId); viser(e); piste.onpointermove = viser; };
      piste.onpointerup = piste.onpointercancel = () => { piste.onpointermove = null; };
    }
    /* le clavier ne doit pas atteindre l'écran de tri resté derrière */
    function clavier(e){
      if(e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopPropagation();
      const k = e.key.toLowerCase();
      if(k === 'escape'){ e.preventDefault(); return fermer(); }
      if(k === ' '){ e.preventDefault(); return GESTES.lire(); }
      if(!video) return;
      if(k === 'c') GESTES.couper();
      else if(k === 'delete' || k === 'backspace'){ e.preventDefault(); GESTES.enlever(); }
      else if(k === 'arrowleft' || k === 'arrowright'){ e.preventDefault(); arreter(); aller(t + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : .1)); }
    }
    addEventListener('keydown', clavier, true);

    function dimensions(l, h){
      const k = Math.min(1, 1280 / Math.max(l, h));
      image.width = gauche.width = Math.round(l * k); image.height = gauche.height = Math.round(h * k);
      $('.cpHaut').style.setProperty('--r', l / h);
    }
    /* la bande d'images se remplit avec un second lecteur, sans gêner la lecture */
    async function vignettes(){
      const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true;
      try{
        const charge = attendre(v, 'loadeddata'); v.src = url; await charge;
        const cases = Array.from({ length:VIGNETTES }, () => { const c = document.createElement('canvas'); c.width = 160; c.height = 90; $('.vignettes').appendChild(c); return c; });
        for(let i = 0; i < VIGNETTES && !ferme; i++){
          const place = attendre(v, 'seeked'); v.currentTime = duree * (i + .5) / VIGNETTES; await place;
          const c = cases[i], x = c.getContext('2d'), k = Math.max(c.width / v.videoWidth, c.height / v.videoHeight);
          x.drawImage(v, (c.width - v.videoWidth * k) / 2, (c.height - v.videoHeight * k) / 2, v.videoWidth * k, v.videoHeight * k);
        }
      }catch(e){}
      v.removeAttribute('src'); v.load();
    }
    async function preparer(){
      try{
        if(video){
          el = document.createElement('video'); el.preload = 'auto'; el.playsInline = true;
          const charge = attendre(el, 'loadeddata'); el.src = url; await charge;
          if(!isFinite(el.duration)){ const place = attendre(el, 'seeked'); el.currentTime = 1e7; await place; }
          duree = el.duration; dimensions(el.videoWidth, el.videoHeight);
          el.onseeked = () => { if(joue) return; peindre(); if(Math.abs(el.currentTime - t) > .02) el.currentTime = t + .001; };
        } else {
          photo = new Image(); const charge = attendre(photo, 'load'); photo.src = src; await charge;
          dimensions(photo.naturalWidth, photo.naturalHeight);
        }
      }catch(e){ return dire(video ? 'Cette vidéo ne se lit pas dans ce navigateur.' : 'Cette photo ne se charge pas.'); }
      if(ferme) return;
      morceaux = video ? bande(duree, gardes || []) : [Object.assign(bande(PHOTO_S, [])[0], gardes && gardes[0] ? { zoom:gardes[0].zoom || '', x:gardes[0].x, y:gardes[0].y, force:gardes[0].force || 1.5 } : {})];
      pret = true; t = 0;
      pieces(); aller(depart || 0);
      if(video) vignettes();
    }
    preparer();
  }

  const style = document.createElement('style');
  style.textContent = [
    '.cpFen{position:fixed;inset:0;z-index:420;background:#fff;color:#111;overflow:auto;padding:14px 26px;font-size:15px}',
    '.cpFen button{font:inherit;font-weight:700;background:#fff;color:#111;border:1.5px solid #111;border-radius:99px;padding:8px 18px;cursor:pointer}',
    '.cpFen button.n,.cpFen button.on{background:#111;color:#fff}.cpFen button:disabled{opacity:.3;cursor:default}',
    '.cpFen header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}.cpFen h2{font-size:21px;margin:0;color:#111;text-transform:none;letter-spacing:0;font-weight:800}.cpFen .droite{display:flex;gap:10px;flex-wrap:wrap}',
    '.cpHaut{--h:calc(min(52vh,380px) - 26px);--r:1.7778;display:flex;gap:22px;align-items:flex-start;flex-wrap:wrap}',
    '.cpHaut .zone{display:flex;flex-direction:column;align-items:flex-start;gap:6px;max-width:100%}.cpHaut .zone b{font-size:13px}',
    '.cpHaut canvas{border-radius:10px;background:#111;display:block;height:auto;max-width:100%}',
    '.cpHaut .source{cursor:crosshair;width:min(calc(var(--h) * var(--r)),calc(100vw - 52px))}.cpHaut .rendu{width:calc(var(--h) * var(--ratio,.5625))}',
    '.cpFen .cpReg{width:260px;display:flex;flex-direction:column;gap:8px;margin-left:auto}.cpFen .cpReg button{text-align:left}.cpFen .cpReg p{margin:0}.cpFen input[type=range]{width:100%;accent-color:#111;position:relative;margin:0;display:block}',
    '.cpFen .cpForce{display:flex;align-items:center;gap:8px;margin-top:6px}.cpFen .cpReg .cpForce button{width:36px;height:36px;padding:0;text-align:center;flex:none;font-size:19px;line-height:1}.cpFen .cpGlisse{flex:1;position:relative;display:block}.cpFen .cpGlisse i{position:absolute;left:calc(8px + (100% - 16px) * .4167 - 1px);top:-5px;bottom:-5px;width:2px;background:#E8820C}',
    '.cpFen .cpNet span:before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;background:#2E7D32;margin:0 5px 0 8px}.cpFen .cpNet span{color:#2E7D32;font-weight:700}.cpFen .cpNet span.flou{color:#B45F00}.cpFen .cpNet span.flou:before{background:#E8820C}',
    '.cpFen .cpReg button.lien{border:0;padding:0;text-decoration:underline;border-radius:0;align-self:flex-start}',
    '.cpFen .cpBarre{display:flex;gap:10px;align-items:center;margin:14px 0 10px;flex-wrap:wrap}.cpFen .temps{margin-left:auto;font-variant-numeric:tabular-nums}',
    '.cpFen .cpPiste{position:relative;height:74px;cursor:pointer;touch-action:none;user-select:none;margin-top:6px}',
    '.cpFen .vignettes{display:flex;width:100%;height:100%;background:#ddd}.cpFen .vignettes canvas{flex:1;min-width:0;height:100%;object-fit:cover}',
    '.cpFen .morceau{position:absolute;top:0;bottom:0;border-left:3px solid #fff;border-right:3px solid #fff;pointer-events:none}.cpFen .morceau.ici{box-shadow:inset 0 0 0 4px #111}',
    '.cpFen .morceau.non{background:rgba(255,255,255,.82);display:flex;align-items:center;justify-content:center;font-weight:700;overflow:hidden}',
    '.cpFen .morceau i{position:absolute;left:8px;bottom:6px;font-style:normal;font-size:12px;font-weight:700;color:#fff;background:#111;border-radius:99px;padding:1px 8px}',
    '.cpFen .curseur{position:absolute;top:-6px;bottom:-6px;width:3px;margin-left:-1.5px;background:#111;box-shadow:0 0 0 1.5px #fff;pointer-events:none}',
    '.cpFen .curseur:before{content:"";position:absolute;left:-6px;top:-7px;width:15px;height:15px;border-radius:50%;background:#111;border:2px solid #fff}',
    '.cpFen .doux{color:#555}.cpFen b{font-weight:700}.cpFen .cpDit{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:#111;color:#fff;border-radius:99px;padding:10px 20px;margin:0}.cpFen .cpDit[hidden]{display:none}'
  ].join('');
  document.head.appendChild(style);

  window.ComCouper = { ouvrir, bande };
})();
