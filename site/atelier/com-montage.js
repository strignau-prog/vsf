/* Maurice · Communication : voir un montage et fabriquer le fichier, dans le navigateur.
   Les vidéos et les sons sont lus depuis cet ordinateur : rien ne transite par la base, rien n'est envoyé
   avant qu’on fabrique le fichier : il est alors rangé dans « Montages ». */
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

  /* la fenêtre : l'aperçu à gauche, les plans à droite ; fabriquer range le fichier, puis mène à la suite */
  const mmss = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const net = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  // la première image du montage, telle qu'elle sera cadrée
  async function affiche(toile, q){
    const el = q.type === 'video' ? await media('video', q.url, q.debut, q.nom) : await image(q.src);
    const sl = q.type === 'video' ? el.videoWidth : el.naturalWidth, sh = q.type === 'video' ? el.videoHeight : el.naturalHeight;
    const r = ComFiltres.cadre(sl, sh, toile.width / toile.height, q, 0);
    const x = toile.getContext('2d');
    x.drawImage(el, r.x, r.y, r.l, r.h, 0, 0, toile.width, toile.height);
    if(!ComFiltres.neutre(q.reglage || {})){ const p = ComFiltres.peintre(toile.width, toile.height); p.dessiner(toile, toile.width, toile.height, q.reglage); x.drawImage(p.toile, 0, 0); p.liberer(); }
    if(q.type === 'video'){ el.removeAttribute('src'); el.load(); }
  }
  function ouvrir({ titre, nom, plans, son, cartons, format, deposer, suite, couleur }){
    const fen = document.createElement('div'); fen.className = 'mFen';
    const duree = q => q.type === 'video' ? q.fin - q.debut : PHOTO_S;
    fen.innerHTML = '<div class="mBoite mLarge"><div class="mTete"><span><b></b> <span class="doux mType"></span></span><button class="b" data-m="fermer">Fermer</button></div>' +
      '<div class="mCorps"><div class="mVue"><canvas class="mToile"></canvas><video class="mVideo" controls playsinline hidden></video><button class="mJouer" data-m="voir" aria-label="Voir le montage">▶</button></div>' +
      '<div class="mCote"><h3>Le montage</h3><ol class="mPlans">' + plans.map((q, i) => '<li>' + (q.vignette ? '<img src="' + net(q.vignette) + '" alt="">' : '<span class="sansImage"></span>') + '<b>' + (i + 1) + ' · ' + net(String(q.nom || '').replace(/\.[a-z0-9]+$/i, '')) + '</b><span class="doux">' +
        (q.type === 'video' ? mmss(q.debut) + ' → ' + mmss(q.fin) : 'photo') + (q.zoom ? ' · zoom × ' + String(q.zoom_force).replace('.', ',') : '') + '</span><span class="mDuree">' + Math.round(duree(q)) + ' s</span></li>').join('') + '</ol>' +
      '<p class="mResume doux"></p>' +
      '<p class="mRang"><select class="mFormat">' + Object.entries(FORMATS).map(([k, v]) => '<option value="' + k + '">' + k + ' · ' + v[2] + '</option>').join('') + '</select> <button class="mLien" data-m="fermer">Changer l’ordre ou couper</button></p>' +
      (couleur ? '<div class="mCouleur"><h3>Couleur et lumière de tout le montage</h3>' + couleur.html(couleur.r) + '</div>' : '') +
      '<div class="mBas"><p class="mEtat"></p><p class="mActions"></p></div></div></div></div>';
    document.body.appendChild(fen);
    const $ = s => fen.querySelector(s);
    $('.mTete b').textContent = titre; $('.mFormat').value = format || '9:16';
    const total = plans.reduce((t, q) => t + duree(q), 0);
    const typeDit = () => FORMATS[$('.mFormat').value][2];
    // le cadre a la forme du fichier dès l'ouverture, avant toute lecture
    const cadrer = () => { const [l, h] = FORMATS[$('.mFormat').value]; $('.mToile').width = l / 2; $('.mToile').height = h / 2; $('.mType').textContent = typeDit();
      affiche($('.mToile'), plans[0]).catch(() => {}); };
    $('.mResume').textContent = '≈ ' + Math.round(total) + ' s · ' + (son.source === 'vocal' ? 'son : le vocal' : son.source === 'muet' ? 'sans son' : 'son : celui des vidéos');
    let stop = false, occupe = false, blob = null, url = null, range = false;
    const dire = t => { $('.mEtat').textContent = t; };
    const ext = () => blob.type.includes('mp4') ? 'mp4' : 'webm';
    const actions = () => {
      let h = '';
      if(occupe) h = '<button class="b" data-m="arreter">Arrêter</button>';
      else if(!blob) h = '<button class="b n" data-m="fabriquer">Fabriquer le fichier</button>';
      else {
        const apres = range && suite ? suite() : null;
        h = '<a class="b" download="' + net(nom + '.' + ext()) + '" href="' + url + '">Télécharger</a> <button class="mLien" data-m="fabriquer">Refaire le fichier</button>' +
          (range ? '' : ' <button class="b n" data-m="deposer">Ranger dans Montages</button>') + (apres ? ' <button class="b n mSuite" data-m="suite">' + net(apres.texte) + '</button>' : '');
      }
      $('.mActions').innerHTML = h;
    };
    async function ranger(){
      $('.mActions').innerHTML = '';
      try{
        await deposer(new File([blob], nom + '.' + ext(), { type:blob.type }), t => dire('Rangement dans Montages : ' + t));
        range = true;
        dire('✓ Le fichier est prêt · ' + Math.max(1, Math.round(blob.size / 1048576)) + ' Mo · rangé dans Montages, sur le Drive.' + (ext() === 'webm' ? ' Format .webm : Instagram le refuse, essayez avec Chrome à jour.' : ''));
      }catch(e){ dire(e.message); }
    }
    async function lancer(enregistrer){
      if(occupe) return;
      occupe = true; stop = false; range = false; blob = null; if(url) URL.revokeObjectURL(url);
      $('.mVideo').hidden = true; $('.mToile').hidden = false; $('.mJouer').hidden = true; actions();
      const [largeur, hauteur] = FORMATS[$('.mFormat').value].slice(0, 2).map(n => enregistrer ? n : n / 2);
      try{
        const fait = await jouer({ plans, son, cartons, largeur, hauteur, toile:$('.mToile'), enregistrer, arret:() => stop,
          avance:(t, d) => dire((enregistrer ? 'Fabrication : ' : 'Lecture : ') + Math.round(t) + ' s sur ' + Math.round(d) + ' · gardez cette fenêtre à l’écran') });
        blob = fait; dire(stop ? 'Arrêté.' : '');
      }catch(e){ dire(e.message); }
      occupe = false;
      if(!fen.isConnected) return;
      if(blob){
        url = URL.createObjectURL(blob);
        $('.mToile').hidden = true; $('.mVideo').hidden = false; $('.mVideo').src = url;
        await ranger();
      } else $('.mJouer').hidden = false;
      actions();
    }
    $('.mFormat').onchange = () => { if(occupe) return; blob = null; range = false; $('.mVideo').hidden = true; $('.mToile').hidden = false; $('.mJouer').hidden = false; dire(''); cadrer(); actions(); };
    cadrer(); actions();
    // couleur et lumière : pour tous les plans à la fois ; un changement demande de refabriquer le fichier
    const retoucher = () => {
      plans.forEach(q => q.reglage = Object.assign({}, couleur.r));
      blob = null; range = false; $('.mVideo').hidden = true; $('.mToile').hidden = false; $('.mJouer').hidden = false; dire(''); cadrer(); actions();
    };
    if(couleur){
      fen.addEventListener('input', e => { const k = e.target.dataset.rg; if(!k || occupe) return; couleur.r[k] = Number(e.target.value); $('[data-vu="' + k + '"]').textContent = (couleur.r[k] > 0 ? '+' : '') + couleur.r[k]; retoucher(); });
      fen.addEventListener('change', e => { if(e.target.dataset.rg && !occupe) couleur.garder(couleur.r); });
      fen.addEventListener('click', e => { const f = e.target.closest('button[data-rg="filtre"]'); if(!f || occupe) return;
        couleur.r.filtre = f.dataset.v; fen.querySelectorAll('button[data-rg="filtre"]').forEach(x => x.classList.toggle('on', x === f)); retoucher(); couleur.garder(couleur.r); });
    }
    fen.addEventListener('click', async e => {
      const b = e.target.closest('[data-m]'); if(!b) return;
      const a = b.dataset.m;
      const fermer = () => { stop = true; if(url) URL.revokeObjectURL(url); fen.remove(); };
      if(a === 'fermer') return fermer();
      if(a === 'voir') return lancer(false);
      if(a === 'fabriquer') return lancer(true);
      if(a === 'arreter'){ stop = true; return; }
      if(a === 'deposer' && blob){ b.disabled = true; await ranger(); return actions(); }
      if(a === 'suite'){ const s = suite(); fermer(); return s.faire(); }
    });
  }

  const style = document.createElement('style');
  style.textContent = '.mFen{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:400;display:flex;align-items:center;justify-content:center;padding:12px}.mBoite{background:#fff;border-radius:16px;padding:16px;width:min(460px,100%);max-height:100%;overflow:auto}.mBoite p{margin:8px 0}.mTete{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}.mToile,.mVideo{display:block;max-width:100%;max-height:56vh;margin:0 auto;background:#111;border-radius:10px}.mToile[hidden],.mVideo[hidden]{display:none}.mFormat{border:0;border-bottom:1px solid #111;background:transparent;font:inherit;padding:4px 0}' +
    '.mBoite.mLarge{width:min(900px,100%)}.mCorps{display:flex;gap:22px;align-items:stretch}.mVue{position:relative;flex:none;width:300px;display:flex;align-items:center;justify-content:center}.mLarge .mToile,.mLarge .mVideo{max-height:min(470px,calc(100vh - 130px))}' +
    '.mJouer{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:56px;height:56px;border-radius:50%;background:rgba(255,255,255,.92);font-size:20px;border:0;cursor:pointer}.mJouer[hidden]{display:none}' +
    '.mCote{flex:1;min-width:0;display:flex;flex-direction:column}.mCote h3{margin:0 0 6px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--doux)}.mPlans{list-style:none;margin:0;padding:0;max-height:min(118px,18vh);overflow:auto}.mRang{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.mCouleur h3{margin:2px 0 4px}.mCouleur .regle{display:inline-flex;align-items:center;gap:6px;margin:0 16px 4px 0;font-size:13px}.mCouleur .regle input{width:110px}' +
    '.mPlans li{display:flex;gap:10px;align-items:center;background:#f5f5f4;border-radius:8px;padding:5px 10px;margin-bottom:3px;font-size:13.5px}.mPlans img,.mPlans .sansImage{width:30px;height:22px;object-fit:cover;border-radius:4px;background:#d8d5d0;flex:none}.mPlans .mDuree{margin-left:auto}' +
    '.mLien{border:0;background:none;padding:0;font:700 14px Inter,system-ui,sans-serif;text-decoration:underline;cursor:pointer}.mBas{margin-top:auto;background:#f5f5f4;border-radius:12px;padding:8px 14px}.mEtat:empty{display:none}.mActions{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.mActions a{text-decoration:none}.mActions .mSuite,.mActions [data-m=fabriquer].n,.mActions [data-m=deposer]{margin-left:auto}' +
    '@media(max-width:700px){.mCorps{flex-direction:column}.mVue{width:100%}.mLarge .mToile,.mLarge .mVideo{max-height:46vh}}';
  document.head.appendChild(style);

  window.ComMontage = { ouvrir, ajouterLocaux, trouver, locaux, FORMATS, PHOTO_S };
})();
