/* Maurice · Communication : l'onglet Visuels, pensé par publication.
   Un bac (tout ce qui a été déposé) et une bande par publication. */
(function(){
  let C = null;                       // { state, faire, appel, rendre, toast, esc, chez, images, envoyerMontage, suppr, poids }
  let vise = null, porte = null;
  const SOCIALES = ['carrousel', 'post', 'tuto', 'reel'];
  const AVEC_SON = ['tuto', 'reel', 'blog'];
  const NOM_PRIS = { carrousel:'au carrousel', post:'au post', tuto:'au tuto', reel:'au réel', blog:'au blog' };
  const mm = s => { s = Math.round(s * 10) / 10; const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + String(Math.round(r * 10) / 10).replace('.', ','); };

  const V = () => C.state.v;
  const fich = id => V().fichiers.find(f => f.id === id);
  const passages = b => (V().passages || []).filter(p => p.bande === b).sort((a, z) => a.ordre - z.ordre);
  const sonDe = b => (V().son || []).find(s => s.bande === b) || { bande:b, source:'videos', vocal_id:null, vocal_debut_s:0, cartons:'' };
  const vig = f => (C.state.images[V().carte.id] || {})[f.id];
  const dureeDe = f => Number(f.duree_s || (C.state.durees[V().carte.id] || {})[f.id] || 0);
  const local = f => ComMontage.trouver(f);

  function bandes(){
    const P = C.state.prenoms, atelier = P.atelier || 'l’atelier', maitre = P.maitre;
    return [
      { id:'carrousel', nom:'Carrousel', ou:atelier + ' · jour J' },
      { id:'post', nom:'Post ' + C.chez(maitre, 'du maître artisan'), ou:'LinkedIn ' + C.chez(maitre, 'du maître artisan') + ' · jour J' },
      { id:'tuto', nom:'Tuto', ou:(P.admin || 'LinkedIn') + ' + ' + (P.compte_tuto || 'Instagram du tuto') + ' · J+' + (P.j_tuto ?? 1) },
      { id:'reel', nom:'Réel', ou:'Instagram ' + atelier + ' · J+' + (P.j_reel ?? 3) },
      { id:'blog', nom:'Blog', ou:'site ' + atelier + ' · plus tard' }
    ];
  }

  const icone = (f) => f.type === 'video' ? '▶' : f.type === 'son' ? '●' : 'photo';
  function cadre(f, reglage, attrs){
    const src = vig(f), img = src ? '<img src="' + (reglage ? ComFiltres.vignette(src, reglage, C.rendre) : src) + '" alt="">' : '<span class="secours">' + icone(f) + '</span>';
    const d = f.type !== 'photo' && dureeDe(f) ? '<span class="duree">' + (f.type === 'video' ? '▶ ' : '') + mm(dureeDe(f)) + '</span>' : '';
    return '<div class="im"' + (attrs || '') + '>' + img + d + '</div>';
  }

  function bac(){
    const tous = V().fichiers.filter(f => f.rangement !== 'montages');
    const ordre = { photo:0, video:1, son:2 };
    tous.sort((a, b) => ordre[a.type] - ordre[b.type] || a.nom.localeCompare(b.nom));
    if(!tous.length) return '<p class="doux">Rien pour l’instant.</p>';
    return '<div class="bac">' + tous.map(f => {
      const pris = f.type === 'photo' ? (V().passages || []).find(p => p.fichier_id === f.id && SOCIALES.includes(p.bande)) : null;
      const ou = [...new Set((V().passages || []).filter(p => p.fichier_id === f.id && SOCIALES.includes(p.bande)).map(p => NOM_PRIS[p.bande]))].join(', ');
      const note = ou ? ou : f.type === 'son' ? 'pour le son' : f.type === 'video' ? (local(f) ? 'prête pour le montage' : 'glisser : choisir un passage') : 'glisser vers une bande';
      return '<div class="el' + (pris ? ' pris' : '') + '"' + (f.type === 'son' ? '' : ' draggable="true" data-bac="' + f.id + '"') + '>' + cadre(f) +
        '<small title="' + C.esc(f.nom) + '">' + C.esc(f.nom) + '</small><small class="pourquoi">' + note + '</small>' + C.suppr(f) + '</div>';
    }).join('') + '</div>';
  }

  function panneauSon(b){
    const s = sonDe(b), sons = V().fichiers.filter(f => f.type === 'son' && f.rangement !== 'montages');
    const r = (v, t) => '<label><input type="radio" name="son-' + b + '" data-son="' + b + '" value="' + v + '"' + (s.source === v ? ' checked' : '') + '> ' + t + '</label>';
    let h = '<div class="son"><b>Son</b>' + r('videos', 'son des vidéos') + r('vocal', 'un vocal déposé') + r('muet', 'muet + cartons');
    if(s.source === 'vocal') h += '<p><select data-vocal="' + b + '"><option value="">choisir un vocal</option>' + sons.map(f => '<option value="' + f.id + '"' + (s.vocal_id === f.id ? ' selected' : '') + '>' + C.esc(f.nom) + (dureeDe(f) ? ' (' + mm(dureeDe(f)) + ')' : '') + '</option>').join('') + '</select> à partir de <input type="number" min="0" step="0.5" data-debut="' + b + '" value="' + Number(s.vocal_debut_s || 0) + '"> s</p>';
    if(s.source === 'muet') h += '<textarea data-cartons="' + b + '" rows="4" placeholder="Un carton par ligne">' + C.esc(s.cartons || '') + '</textarea>';
    return h + '</div>';
  }

  function bande(b){
    const l = passages(b.id);
    const duree = l.reduce((t, p) => t + (p.debut_s == null ? ComMontage.PHOTO_S : Number(p.fin_s) - Number(p.debut_s)), 0);
    let h = '<div class="bande"><div class="nom"><b>' + C.esc(b.nom) + '</b><small>' + C.esc(b.ou) + '</small>' + (AVEC_SON.includes(b.id) && l.length ? '<small>≈ ' + Math.round(duree) + ' s</small>' : '') + '</div><div>' +
      '<div class="piste' + (vise === b.id ? ' vise' : '') + '" data-piste="' + b.id + '">' + l.map(p => { const f = fich(p.fichier_id); if(!f) return '';
        const nomF = ComFiltres.neutre(p) ? '' : ' · ' + ComFiltres.FILTRES[p.filtre].nom;
        return '<div class="pas" draggable="true" data-pas="' + p.id + '">' + cadre(f, p, ' data-bx="filtre" data-p="' + p.id + '" title="filtre"') +
          '<small>' + (p.debut_s == null ? 'photo' : mm(p.debut_s) + ' → ' + mm(p.fin_s)) + C.esc(nomF) + '</small>' +
          '<div class="outils"><button data-bx="avant" data-p="' + p.id + '" aria-label="avancer">◀</button><button data-bx="oter" data-p="' + p.id + '" aria-label="retirer">✕</button><button data-bx="apres" data-p="' + p.id + '" aria-label="reculer">▶</button></div></div>'; }).join('') +
      '<button class="plus' + (vise === b.id ? ' on' : '') + '" data-bx="viser" data-b="' + b.id + '" title="ajouter">+</button></div>';
    if(b.id === 'carrousel' && l.some(p => p.debut_s != null)) h += '<p class="alerte">LinkedIn ne reçoit que les photos : les passages de vidéo restent sur Instagram et Facebook.</p>';
    if(AVEC_SON.includes(b.id)) h += panneauSon(b.id);
    if(l.length) h += '<p>' + (AVEC_SON.includes(b.id) || l.some(p => p.debut_s != null) ? '<button class="b n" data-bx="monter" data-b="' + b.id + '">Voir et fabriquer le montage</button> ' : '') +
      (l.some(p => p.debut_s == null) && !AVEC_SON.includes(b.id) ? '<button class="b" data-bx="photos" data-b="' + b.id + '">Télécharger les photos</button>' : '') + '</p>';
    if(b.id === 'reel') h += '<p><button class="suppr" data-a="montage" id="bMontage">ou : déposer un réel déjà monté</button></p>';
    return h + '</div></div>';
  }

  function html(){
    const c = V().carte, montages = V().fichiers.filter(f => f.rangement === 'montages');
    const videos = V().fichiers.filter(f => (f.type === 'video' || f.type === 'son') && f.rangement !== 'montages'), pretes = videos.filter(local).length;
    return '<h2>Le bac : tout ce qui a été déposé</h2><p class="barre"><button class="b n" data-a="lien_depot">Ajouter</button> <button data-a="relire" title="Relire le Drive">↻</button> <a href="' + C.esc(c.lien || '#') + '" target="_blank" rel="noopener">Drive ↗</a>' +
      (videos.length ? ' <button class="b" data-bx="locaux">Vidéos et sons de cet ordinateur' + (pretes ? ' (' + pretes + ' sur ' + videos.length + ')' : '') + '</button>' : '') + '</p>' +
      bac() + '<p class="doux">Glissez vers une bande, ou cliquez « + » puis un élément du bac. Cliquez une image dans une bande pour son filtre.</p>' +
      bandes().map(bande).join('') +
      (montages.length ? '<h2>Montages</h2><div class="bac">' + montages.map(f => '<div class="el"><a href="' + f.lien + '" target="_blank" rel="noopener">' + cadre(f) + '</a><small>' + C.esc(f.nom) + '</small><small>' + C.poids(f.taille) + '</small>' + C.suppr(f) + '</div>').join('') + '</div>' : '');
  }

  /* ---------- ajouter un élément à une bande ---------- */
  function ajouter(b, id){
    const f = fich(id); if(!f || f.type === 'son') return;
    if(f.type === 'video') return choisirPassage(b, f);
    C.faire('passage_ajouter', { bande:b, fichier:id });
  }
  function fenetre(contenu){
    const w = document.createElement('div'); w.className = 'mFen'; w.innerHTML = '<div class="mBoite">' + contenu + '</div>'; document.body.appendChild(w); return w;
  }
  function choisirPassage(b, f){
    const loc = local(f), max = dureeDe(f) || 600;
    const w = fenetre('<p><b>' + C.esc(f.nom) + '</b> · pour : ' + C.esc(bandes().find(x => x.id === b).nom) + '</p>' +
      (loc ? '<video class="mVideo" controls playsinline src="' + loc.url + '#t=0.1"></video><p><button class="b" data-q="ici-a">Début ici</button> <button class="b" data-q="ici-b">Fin ici</button></p>'
           : (vig(f) ? '<img class="mVideo" src="' + vig(f) + '" alt="">' : '') + '<p class="doux">Pour voir la vidéo ici, chargez-la depuis cet ordinateur (bouton au-dessus du bac). Sinon, réglez les temps à l’aveugle.</p>') +
      '<p>Garder de <b data-q="va"></b> à <b data-q="vb"></b> <span data-q="lg" class="doux"></span></p>' +
      '<p><input type="range" data-q="ra" min="0" max="' + max + '" step="0.1" value="0" aria-label="début" style="width:100%"><input type="range" data-q="rb" min="0" max="' + max + '" step="0.1" value="' + Math.min(5, max) + '" aria-label="fin" style="width:100%"></p>' +
      '<p><button class="b n" data-q="garder">Garder ce passage</button> <button class="b" data-q="annuler">Annuler</button></p>');
    const q = s => w.querySelector('[data-q="' + s + '"]'), video = w.querySelector('video');
    const dire = () => { const a = +q('ra').value, z = +q('rb').value; q('va').textContent = mm(a); q('vb').textContent = mm(z); q('lg').textContent = z > a ? '(' + mm(z - a) + ')' : '(la fin doit suivre le début)'; };
    q('ra').oninput = () => { dire(); if(video) video.currentTime = +q('ra').value; };
    q('rb').oninput = () => { dire(); if(video) video.currentTime = +q('rb').value; };
    if(video) video.onloadedmetadata = () => { if(!dureeDe(f)) q('ra').max = q('rb').max = video.duration; };
    w.addEventListener('click', e => {
      const t = e.target.closest('[data-q]'); if(!t) return; const a = t.dataset.q;
      if(a === 'annuler') return w.remove();
      if(a === 'ici-a'){ q('ra').value = video.currentTime; if(+q('rb').value <= video.currentTime) q('rb').value = video.currentTime + 5; return dire(); }
      if(a === 'ici-b'){ q('rb').value = video.currentTime; return dire(); }
      if(a === 'garder'){ const d = +q('ra').value, z = +q('rb').value; if(z <= d) return; w.remove(); C.faire('passage_ajouter', { bande:b, fichier:f.id, debut:d, fin:z }); }
    });
    dire();
  }

  /* ---------- le filtre d'un élément ---------- */
  function choisirFiltre(id){
    const p = V().passages.find(x => x.id === id), f = p && fich(p.fichier_id); if(!f) return;
    const r = { filtre:p.filtre || 'original', lumiere:p.lumiere || 0, contraste:p.contraste || 0 };
    const regle = (k, n) => '<label class="regle">' + n + ' <input type="range" data-q="' + k + '" min="-2" max="2" step="1" value="' + r[k] + '"> <b data-q="v-' + k + '"></b></label>';
    const w = fenetre('<p><b>' + C.esc(f.nom) + '</b></p><canvas class="mToile"></canvas><p data-q="choix"></p>' + regle('lumiere', 'Lumière') + regle('contraste', 'Contraste') +
      '<p><button class="b" data-q="toute">Appliquer à toute la bande</button> <button class="b n" data-q="garder">Garder</button> <button class="b" data-q="annuler">Annuler</button></p><p class="doux">L’original n’est jamais modifié.</p>');
    const q = s => w.querySelector('[data-q="' + s + '"]');
    let source = null, sl = 0, sh = 0, pinceau = null;
    const peindre = () => {
      q('choix').innerHTML = Object.entries(ComFiltres.FILTRES).map(([k, v]) => '<button class="puce' + (r.filtre === k ? ' on' : '') + '" data-q="f" data-v="' + k + '">' + v.nom + '</button>').join('');
      ['lumiere', 'contraste'].forEach(k => q('v-' + k).textContent = (r[k] > 0 ? '+' : '') + r[k]);
      if(!source) return;
      if(!pinceau){ const l = Math.min(640, sl); pinceau = ComFiltres.peintre(l, Math.round(sh * l / sl)); const t = w.querySelector('canvas'); t.width = pinceau.toile.width; t.height = pinceau.toile.height; }
      pinceau.dessiner(source, sl, sh, r); w.querySelector('canvas').getContext('2d').drawImage(pinceau.toile, 0, 0);
    };
    const image = src => { const i = new Image(); i.onload = () => { source = i; sl = i.naturalWidth; sh = i.naturalHeight; peindre(); }; i.src = src; };
    const loc = f.type === 'video' ? local(f) : null;
    if(loc){ const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.onloadedmetadata = () => v.currentTime = Math.max(.01, Number(p.debut_s)); v.onseeked = () => { source = v; sl = v.videoWidth; sh = v.videoHeight; peindre(); }; v.src = loc.url; }
    else if(vig(f)) image(vig(f));
    const fermer = () => { if(pinceau) pinceau.liberer(); w.remove(); };
    w.addEventListener('input', e => { const k = e.target.dataset.q; if(k === 'lumiere' || k === 'contraste'){ r[k] = +e.target.value; peindre(); } });
    w.addEventListener('click', e => {
      const t = e.target.closest('button[data-q]'); if(!t) return; const a = t.dataset.q;
      if(a === 'f'){ r.filtre = t.dataset.v; return peindre(); }
      if(a === 'annuler') return fermer();
      if(a === 'garder' || a === 'toute'){ fermer(); C.faire('passage_filtre', Object.assign({ passage:id, toute:a === 'toute' }, r)); }
    });
    peindre();
  }

  /* ---------- montage et photos ---------- */
  async function grandes(ids){
    const tout = {};
    for(let i = 0; i < ids.length; i += 4) Object.assign(tout, (await C.appel('images', { dossier:V().carte.id, fichiers:ids.slice(i, i + 4) })).vignettes);
    return tout;
  }
  const nomFichier = b => (V().carte.nom + ' ' + b).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase();
  async function monter(b){
    const l = passages(b).map(p => ({ p, f:fich(p.fichier_id) })).filter(x => x.f);
    const s = sonDe(b), vocal = s.source === 'vocal' ? fich(s.vocal_id) : null;
    if(s.source === 'vocal' && !vocal) return C.toast('Choisissez d’abord le vocal.');
    const manquent = l.filter(x => x.f.type === 'video' && !local(x.f)).map(x => x.f).concat(vocal && !local(vocal) ? [vocal] : []);
    if(manquent.length) return C.toast('Chargez d’abord depuis cet ordinateur : ' + [...new Set(manquent.map(f => f.nom))].join(', '));
    const ids = [...new Set(l.filter(x => x.f.type === 'photo').map(x => x.f.id))];
    let photos = {};
    try { if(ids.length){ C.toast('Je charge les photos…'); photos = await grandes(ids); } } catch(e){ return C.toast(e.message); }
    const plans = l.map(x => { const reglage = { filtre:x.p.filtre, lumiere:x.p.lumiere, contraste:x.p.contraste };
      return x.f.type === 'video' ? { type:'video', nom:x.f.nom, url:local(x.f).url, debut:Number(x.p.debut_s), fin:Number(x.p.fin_s), reglage } : { type:'photo', nom:x.f.nom, src:photos[x.f.id] || vig(x.f), reglage }; }).filter(q => q.type === 'video' || q.src);
    ComMontage.ouvrir({ titre:V().carte.nom + ' · ' + bandes().find(x => x.id === b).nom, nom:nomFichier(b), plans,
      son:{ source:AVEC_SON.includes(b) ? s.source : 'videos', url:vocal ? local(vocal).url : null, nom:vocal && vocal.nom, debut:Number(s.vocal_debut_s || 0) },
      cartons:String(s.cartons || '').split('\n').map(x => x.trim()), format:b === 'carrousel' || b === 'post' ? '4:5' : '9:16',
      deposer:(fichier, dire) => C.envoyerMontage(fichier, dire) });
  }
  async function telecharger(b){
    const l = passages(b).filter(p => p.debut_s == null && fich(p.fichier_id));
    try{
      C.toast('Je prépare les photos…');
      const grands = await grandes([...new Set(l.map(p => p.fichier_id))]);
      let n = 0;
      for(const p of l){
        const src = grands[p.fichier_id]; if(!src) continue;
        const im = await new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });
        const x = ComFiltres.peintre(im.naturalWidth, im.naturalHeight); x.dessiner(im, im.naturalWidth, im.naturalHeight, p);
        const a = document.createElement('a'); a.href = x.toile.toDataURL('image/jpeg', .92); a.download = nomFichier(b) + '-' + (++n) + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); x.liberer();
        await new Promise(ok => setTimeout(ok, 400));
      }
      C.toast(n + ' photo(s) dans vos Téléchargements.');
    }catch(e){ C.toast(e.message || 'Une photo n’a pas pu être préparée.'); }
  }

  /* ---------- gestes ---------- */
  const entree = document.createElement('input');
  entree.type = 'file'; entree.multiple = true; entree.hidden = true;
  entree.onchange = () => { ComMontage.ajouterLocaux([...entree.files]); entree.value = ''; C.rendre(); };
  document.body.appendChild(entree);

  document.addEventListener('click', e => {
    if(!C || !V() || e.target.closest('.mFen')) return;
    const b = e.target.closest('[data-bx]');
    if(!b){
      const t = e.target.closest('[data-bac]');
      if(t && !e.target.closest('button,a')){ if(!vise) return C.toast('Cliquez d’abord « + » sur une bande, ou glissez.'); return ajouter(vise, t.dataset.bac); }
      return;
    }
    const d = b.dataset, a = d.bx;
    if(a === 'locaux') return entree.click();
    if(a === 'viser'){ vise = vise === d.b ? null : d.b; return C.rendre(); }
    if(a === 'oter') return C.faire('passage_retirer', { passage:d.p });
    if(a === 'avant' || a === 'apres'){
      const p = V().passages.find(x => x.id === d.p), ids = passages(p.bande).map(x => x.id), i = ids.indexOf(d.p), j = i + (a === 'avant' ? -1 : 1);
      if(j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]]; return C.faire('passage_ordre', { passages:ids });
    }
    if(a === 'filtre') return choisirFiltre(d.p);
    if(a === 'monter') return monter(d.b);
    if(a === 'photos') return telecharger(d.b);
  });
  document.addEventListener('change', e => {
    if(!C || !V()) return;
    const d = e.target.dataset, b = d.son || d.vocal || d.debut || d.cartons; if(!b) return;
    const s = Object.assign({}, sonDe(b));
    if(d.son) s.source = e.target.value;
    if(d.vocal) s.vocal_id = e.target.value || null;
    if(d.debut) s.vocal_debut_s = +e.target.value;
    if(d.cartons) s.cartons = e.target.value;
    C.faire('son', { bande:b, source:s.source, vocal:s.vocal_id, debut:s.vocal_debut_s, cartons:s.cartons });
  });
  document.addEventListener('dragstart', e => {
    const t = e.target.closest && e.target.closest('[data-bac],[data-pas]');
    porte = t ? (t.dataset.bac ? { bac:t.dataset.bac } : { pas:t.dataset.pas }) : null;
    if(porte && e.dataTransfer) e.dataTransfer.setData('text/plain', 'x');
  });
  document.addEventListener('dragover', e => { if(porte && e.target.closest && e.target.closest('[data-piste]')) e.preventDefault(); });
  document.addEventListener('drop', e => {
    const z = e.target.closest && e.target.closest('[data-piste]'); if(!porte || !z || !C || !V()) return;
    e.preventDefault();
    const b = z.dataset.piste, x = porte; porte = null;
    if(x.bac) return ajouter(b, x.bac);
    const p = V().passages.find(y => y.id === x.pas);
    if(!p || p.bande !== b) return C.toast('Retirez-le, puis ajoutez-le depuis le bac.');
    const ids = passages(b).map(y => y.id).filter(i => i !== p.id), sur = e.target.closest('[data-pas]');
    const j = sur ? ids.indexOf(sur.dataset.pas) : -1;
    ids.splice(j < 0 ? ids.length : j, 0, p.id); C.faire('passage_ordre', { passages:ids });
  });

  const style = document.createElement('style');
  style.textContent = [
    '.barre{display:flex;gap:12px;align-items:center;flex-wrap:wrap}',
    '.bac{display:flex;gap:10px;flex-wrap:wrap;background:#f5f5f4;border-radius:12px;padding:12px}',
    '.el{width:128px}.el .im,.pas .im{position:relative;background:#d6d3d1;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:6px;color:#57534e}',
    '.el .im{height:90px}.pas .im{height:84px;cursor:pointer}.el .im img,.pas .im img{width:100%;height:100%;object-fit:cover}',
    '.el .duree,.pas .duree{position:absolute;right:5px;bottom:5px;background:#111;color:#fff;border-radius:5px;padding:0 6px;font-size:11px;font-weight:700}',
    '.el small,.pas small{display:block;font-size:11px;color:#57534e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:2px}',
    '.el .secours,.pas .secours{font-size:24px}',
    '.el.pris .im{opacity:.4}.el.pris .pourquoi{color:#111;font-weight:800}.el[draggable]{cursor:grab}',
    '.bande{display:grid;grid-template-columns:170px minmax(0,1fr);gap:14px;border-top:1px solid #111;padding:14px 0;margin-top:6px}',
    '.bande .nom b{display:block;text-transform:uppercase}.bande .nom small{display:block;color:#57534e}',
    '.piste{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start;min-height:92px;border-radius:10px;padding:3px}.piste.vise{background:#f5f5f4}',
    '.pas{width:112px}.pas .outils{display:flex;justify-content:space-between}',
    '.plus{width:58px;height:84px;border:1.5px dashed #111;border-radius:6px;font-size:22px}.plus.on{background:#111;color:#fff;border-style:solid}',
    '.son{background:#f5f5f4;border-radius:10px;padding:10px 12px;margin-top:10px;max-width:520px;font-size:14px}.son label{display:block;margin:3px 0}',
    '.son select,.son input[type=number]{border:0;border-bottom:1px solid #111;background:transparent;font:inherit}.son input[type=number]{width:70px}.son textarea{width:100%;border:0;border-bottom:1px solid #111;background:transparent;font:inherit;resize:vertical}',
    '.alerte{font-size:13px;font-weight:700}.regle{display:flex;gap:10px;align-items:center;font-weight:700}.regle input{flex:1;accent-color:#111}',
    'img.mVideo{max-height:220px}',
    '@media(max-width:760px){.bande{grid-template-columns:1fr}}'
  ].join('');
  document.head.appendChild(style);

  window.ComBandes = { html, brancher:contexte => { C = contexte; }, oublier:() => { vise = null; } };
})();
