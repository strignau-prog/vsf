/* Maurice · Communication : voir un montage et fabriquer le fichier, dans le navigateur.
   Les vidéos et les sons sont lus depuis cet ordinateur : rien ne transite par la base, rien n'est envoyé
   tant qu'on ne clique pas « Mettre dans Montages ». */
(function(){
  const PHOTO_S = 2.5;                       // durée d'une photo à l'écran
  const FORMATS = { '9:16':[1080, 1920, 'vertical (réel, story)'], '4:5':[1080, 1350, 'portrait (fil Instagram, LinkedIn)'], '1:1':[1080, 1080, 'carré'] };
  const locaux = new Map();                  // nom|taille -> { fichier, url }
  const cle = (nom, taille) => nom + '|' + (taille || '');
  const trouver = f => locaux.get(cle(f.nom, f.taille)) || [...locaux.values()].reverse().find(x => x.fichier.name === f.nom) || null;
  function ajouterLocaux(liste){
    for(const f of liste) if(!locaux.has(cle(f.name, f.size))) locaux.set(cle(f.name, f.size), { fichier:f, url:URL.createObjectURL(f) });
  }
  const types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const typeFichier = () => window.MediaRecorder ? types.find(t => MediaRecorder.isTypeSupported(t)) || '' : '';

  const attendre = (el, evenement, faute) => new Promise((ok, non) => {
    const t = setTimeout(() => non(new Error(faute)), 30000);
    el.addEventListener(evenement, () => { clearTimeout(t); ok(); }, { once:true });
    el.addEventListener('error', () => { clearTimeout(t); non(new Error(faute)); }, { once:true });
  });
  async function media(genre, url, debut, nom){
    const faute = '« ' + nom + ' » ne se lit pas dans ce navigateur.';
    const el = document.createElement(genre); el.preload = 'auto'; el.playsInline = true;
    const pret = attendre(el, 'loadedmetadata', faute); el.src = url; await pret;
    const place = attendre(el, 'seeked', faute); el.currentTime = Math.max(0.01, debut || 0); await place;
    return el;
  }
  const image = src => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('Une photo ne se charge pas.')); i.src = src; });

  function carton(x, texte, l, h){
    const corps = Math.round(l * .052); x.font = '700 ' + corps + 'px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const lignes = []; let ligne = '';
    for(const mot of texte.split(/\s+/)){ const essai = ligne ? ligne + ' ' + mot : mot; if(x.measureText(essai).width > l * .82 && ligne){ lignes.push(ligne); ligne = mot; } else ligne = essai; }
    if(ligne) lignes.push(ligne);
    const pas = corps * 1.45, bas = h * .74;   // au-dessus de la légende et des boutons d'Instagram
    lignes.slice(0, 3).forEach((t, i) => { const y = bas + i * pas, w = x.measureText(t).width + corps; x.fillStyle = '#000'; x.fillRect((l - w) / 2, y - pas / 2, w, pas); x.fillStyle = '#fff'; x.fillText(t, l / 2, y); });
  }

  /* joue (et enregistre si demandé) la suite des plans */
  async function jouer({ plans, son, cartons, largeur, hauteur, toile, enregistrer, avance, arret }){
    toile.width = largeur; toile.height = hauteur;
    const x = toile.getContext('2d'), p = ComFiltres.peintre(largeur, hauteur);
    const ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume();
    const sortie = ac.createMediaStreamDestination();
    const brancher = (el, volume) => { const s = ac.createMediaElementSource(el), g = ac.createGain(); g.gain.value = volume; s.connect(g); g.connect(sortie); g.connect(ac.destination); };
    const elements = [];
    try{
      const prets = [];
      for(const q of plans){
        if(q.type === 'video'){ const el = await media('video', q.url, q.debut, q.nom); brancher(el, son.source === 'videos' ? 1 : 0); elements.push(el); prets.push(Object.assign({ el, duree:Math.min(q.fin, el.duration || q.fin) - q.debut }, q)); }
        else prets.push(Object.assign({ im:await image(q.src), duree:PHOTO_S }, q));
      }
      const total = prets.reduce((t, q) => t + q.duree, 0);
      let voix = null;
      if(son.source === 'vocal' && son.url){ voix = await media('audio', son.url, son.debut, son.nom); brancher(voix, 1); elements.push(voix); }
      let film = null, morceaux = [], enr = null;
      if(enregistrer){
        const type = typeFichier(); if(!type) throw new Error('Ce navigateur ne sait pas fabriquer de fichier vidéo : essayez avec Chrome.');
        film = new MediaStream([...toile.captureStream(30).getVideoTracks(), ...sortie.stream.getAudioTracks()]);
        enr = new MediaRecorder(film, { mimeType:type, videoBitsPerSecond:10000000 });
        enr.ondataavailable = e => { if(e.data.size) morceaux.push(e.data); };
      }
      let fait = 0;
      const textes = cartons.filter(Boolean);
      const coupe = document.createElement('canvas'); coupe.width = largeur; coupe.height = hauteur;
      const dessiner = (q, t) => {
        const src = q.el || q.im, sl = q.el ? q.el.videoWidth : q.im.naturalWidth, sh = q.el ? q.el.videoHeight : q.im.naturalHeight;
        // une photo sans zoom choisi garde son léger mouvement
        const m = !q.el && !q.zoom ? { zoom:'avant', zoom_force:1.06, zoom_x:q.zoom_x, zoom_y:q.zoom_y } : q;
        const r = ComFiltres.cadre(sl, sh, largeur / hauteur, m, t / q.duree);
        if(ComFiltres.neutre(q.reglage || {})) x.drawImage(src, r.x, r.y, r.l, r.h, 0, 0, largeur, hauteur);
        else { coupe.getContext('2d').drawImage(src, r.x, r.y, r.l, r.h, 0, 0, largeur, hauteur); p.dessiner(coupe, largeur, hauteur, q.reglage); x.drawImage(p.toile, 0, 0); }
        if(son.source === 'muet' && textes.length) carton(x, textes[Math.min(textes.length - 1, Math.floor((fait + t) / total * textes.length))], largeur, hauteur);
        if(avance) avance(Math.min(total, fait + t), total);
      };
      dessiner(prets[0], 0);
      if(enr) enr.start(1000);
      if(voix) await voix.play();
      for(const q of prets){
        if(arret()) break;
        if(q.el) await q.el.play();
        const t0 = performance.now();
        await new Promise(fini => { const tour = () => {
          const t = q.el ? q.el.currentTime - q.debut : (performance.now() - t0) / 1000;
          if(arret() || t >= q.duree || (q.el && (q.el.ended || performance.now() - t0 > (q.duree + 8) * 1000))) return fini();
          dessiner(q, Math.max(0, t)); requestAnimationFrame(tour); }; tour(); });
        if(q.el) q.el.pause();
        fait += q.duree;
      }
      if(voix) voix.pause();
      if(!enr) return null;
      const fin = new Promise(ok => enr.onstop = ok); enr.stop(); await fin;
      if(arret()) return null;
      return new Blob(morceaux, { type:enr.mimeType.split(';')[0] });
    } finally {
      elements.forEach(el => { el.pause(); el.removeAttribute('src'); el.load(); });
      ac.close(); p.liberer();
    }
  }

  /* la fenêtre : voir, fabriquer, télécharger, ranger dans Montages */
  function ouvrir({ titre, nom, plans, son, cartons, format, deposer }){
    const fen = document.createElement('div'); fen.className = 'mFen';
    fen.innerHTML = '<div class="mBoite"><div class="mTete"><b></b><button class="b" data-m="fermer">Fermer</button></div>' +
      '<canvas class="mToile"></canvas><video class="mVideo" controls playsinline hidden></video>' +
      '<p><select class="mFormat">' + Object.entries(FORMATS).map(([k, v]) => '<option value="' + k + '">' + k + ' · ' + v[2] + '</option>').join('') + '</select></p>' +
      '<p class="mEtat doux"></p><p class="mActions"><button class="b" data-m="voir">Voir le montage</button> <button class="b n" data-m="fabriquer">Fabriquer le fichier</button></p><p class="mFichier" hidden></p></div>';
    document.body.appendChild(fen);
    const $ = s => fen.querySelector(s);
    $('.mTete b').textContent = titre; $('.mFormat').value = format || '9:16';
    let stop = false, occupe = false, blob = null, url = null;
    const dire = t => { $('.mEtat').textContent = t; };
    const total = plans.reduce((t, q) => t + (q.type === 'video' ? q.fin - q.debut : PHOTO_S), 0);
    const resume = () => plans.length + ' plan(s), environ ' + Math.round(total) + ' s. Gardez cette fenêtre à l’écran pendant la lecture.';
    dire(resume());
    async function lancer(enregistrer){
      if(occupe) return;
      occupe = true; stop = false; blob = null; if(url) URL.revokeObjectURL(url);
      $('.mVideo').hidden = true; $('.mToile').hidden = false; $('.mFichier').hidden = true;
      $('.mActions').innerHTML = '<button class="b" data-m="arreter">Arrêter</button>';
      const [largeur, hauteur] = FORMATS[$('.mFormat').value].slice(0, 2).map(n => enregistrer ? n : n / 2);
      try{
        blob = await jouer({ plans, son, cartons, largeur, hauteur, toile:$('.mToile'), enregistrer, arret:() => stop,
          avance:(t, d) => dire((enregistrer ? 'Fabrication : ' : 'Lecture : ') + Math.round(t) + ' s sur ' + Math.round(d)) });
        dire(stop ? 'Arrêté.' : resume());
      }catch(e){ dire(e.message); }
      occupe = false;
      $('.mActions').innerHTML = '<button class="b" data-m="voir">Voir le montage</button> <button class="b n" data-m="fabriquer">' + (blob ? 'Refaire le fichier' : 'Fabriquer le fichier') + '</button>';
      if(blob){
        const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
        url = URL.createObjectURL(blob);
        $('.mToile').hidden = true; $('.mVideo').hidden = false; $('.mVideo').src = url;
        $('.mFichier').hidden = false;
        $('.mFichier').innerHTML = '<a class="b n" download="' + (nom + '.' + ext).replace(/"/g, '') + '" href="' + url + '">Télécharger (' + Math.max(1, Math.round(blob.size / 1048576)) + ' Mo)</a> <button class="b" data-m="deposer">Mettre dans Montages</button>' +
          (ext === 'webm' ? ' <span class="doux">Format .webm : Instagram le refuse, essayez avec Chrome à jour.</span>' : '');
        dire('Le fichier est prêt. Regardez-le avant de le publier.');
      }
    }
    fen.addEventListener('click', async e => {
      const b = e.target.closest('[data-m]'); if(!b) return;
      const a = b.dataset.m;
      if(a === 'fermer'){ stop = true; if(url) URL.revokeObjectURL(url); fen.remove(); return; }
      if(a === 'voir') return lancer(false);
      if(a === 'fabriquer') return lancer(true);
      if(a === 'arreter'){ stop = true; return; }
      if(a === 'deposer' && blob){
        b.disabled = true;
        const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
        try{ await deposer(new File([blob], nom + '.' + ext, { type:blob.type }), t => { b.textContent = t; }); b.textContent = 'Rangé dans Montages'; }
        catch(x){ b.disabled = false; b.textContent = 'Mettre dans Montages'; dire(x.message); }
      }
    });
  }

  const style = document.createElement('style');
  style.textContent = '.mFen{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:400;display:flex;align-items:center;justify-content:center;padding:12px}.mBoite{background:#fff;border-radius:16px;padding:16px;width:min(460px,100%);max-height:100%;overflow:auto}.mBoite p{margin:8px 0}.mTete{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}.mToile,.mVideo{display:block;max-width:100%;max-height:56vh;margin:0 auto;background:#111;border-radius:10px}.mToile[hidden],.mVideo[hidden]{display:none}.mFormat{border:0;border-bottom:1px solid #111;background:transparent;font:inherit;padding:4px 0}.mFichier a{display:inline-block;text-decoration:none;color:#fff}';
  document.head.appendChild(style);

  window.ComMontage = { ouvrir, ajouterLocaux, trouver, locaux, FORMATS, PHOTO_S };
})();
