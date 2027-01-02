/* Maurice · Communication : le tri en une passe et le récapitulatif.
   Chaque fichier va sur un ou plusieurs supports (cases à cocher, ou un par un en grand) ; les montages se construisent tout seuls. */
(function(){
  let C = null;                       // { state, faire, appel, rendre, toast, esc, chez, suppr, poids, envoyerFichier, envoyerMontage, images }
  const TOUCHES = { c:'carrousel', r:'reel', s:'story', l:'post', t:'tuto' };
  const ORDRE_BANDES = ['story', 'reel', 'carrousel', 'tuto', 'post'];   // l'ordre voulu, le même partout
  const AVEC_SON = ['tuto', 'reel', 'blog'];

  const V = () => C.state.v;
  const E = s => C.esc(s);
  const P = () => C.state.prenoms;
  const fich = id => V().fichiers.find(f => f.id === id);
  const vig = f => (C.state.images[V().carte.id] || {})[f.id];
  const dureeDe = f => Number(f.duree_s || (C.state.durees[V().carte.id] || {})[f.id] || 0);
  // même nom ET même poids : deux vidéos d'un téléphone peuvent porter le même nom
  const local = f => [...ComMontage.locaux.values()].find(x => x.fichier.name === f.nom && (!f.taille || x.fichier.size === Number(f.taille))) || null;
  const mm = s => { s = Math.round(s * 10) / 10; const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + String(Math.round(r * 10) / 10).replace('.', ','); };
  const quandDe = f => String(f.pris_le || f.depose_le || '');
  const visuels = () => V().fichiers.filter(f => f.type !== 'son' && f.rangement !== 'montages').sort((a, b) => quandDe(a).localeCompare(quandDe(b)) || a.nom.localeCompare(b.nom));

  /* ---------- la liste des publications : la même partout ---------- */
  function publications(){
    const p = P(), atelier = p.atelier || 'l’atelier', maitre = p.maitre || 'Le maître artisan', admin = p.admin || 'L’administrateur', tuto = p.compte_tuto || 'compte du tuto';
    const j = n => n ? 'J+' + n : 'J';
    return [
      { id:'story', nom:'Story', court:'Story', compte:'story', texte:null, bande:'story', quand:j(p.j_story), ou:'Instagram ' + atelier },
      { id:'reel', nom:'Réel', court:'Réel', compte:'reel', texte:'reel', nomTexte:'légende', bande:'reel', quand:j(p.j_reel ?? 3), ou:'Insta + Facebook ' + atelier },
      { id:'carrousel', nom:'Carrousel', court:'Carrousel', compte:'instagram', texte:'insta', nomTexte:'légende', bande:'carrousel', quand:'J', ou:'Insta + Facebook ' + atelier },
      { id:'tuto_insta', nom:'Tuto · Insta', court:'Tuto', suite:'Insta', compte:'tuto_insta', texte:'tuto_insta', nomTexte:'légende Instagram', bande:'tuto', quand:j(p.j_tuto ?? 1), ou:tuto },
      { id:'tuto_linkedin', nom:'Tuto · LinkedIn', court:'Tuto', suite:'LinkedIn', compte:'tuto', texte:'tuto', nomTexte:'texte lu · texte du post', bande:'tuto', quand:j(p.j_tuto2 ?? 2), ou:admin + ', repartagé par ' + tuto },
      { id:'linkedin', nom:'LinkedIn', court:'LinkedIn', compte:'linkedin_maitre', texte:'linkedin_maitre', nomTexte:'texte du post', bande:'post', quand:j(p.j_linkedin), ou:maitre + ', repartagé par ' + atelier },
      { id:'blog', nom:'Blog', court:'Blog', compte:'blog', texte:'blog', nomTexte:'article', bande:'carrousel', quand:'plus tard', ou:'site ' + atelier },
      { id:'carte', nom:'Carte des réalisations', court:'Carte', compte:'carte', texte:'carte', nomTexte:'texte de la carte', bande:'carrousel', quand:'avec le carrousel', ou:'realisations.etsgesret.fr' }
    ];
  }
  const DEST = () => { const p = P(); return [
    { id:'story', k:'S', nom:'Story', ou:'Insta' }, { id:'reel', k:'R', nom:'Réel', ou:'Insta + Facebook' }, { id:'carrousel', k:'C', nom:'Carrousel', ou:'Insta + Facebook' },
    { id:'tuto', k:'T', nom:'Tuto', ou:'vers la page Tutos' }, { id:'post', k:'L', nom:'LinkedIn', ou:(p.maitre || 'maître artisan') + ' / ' + (p.atelier || 'atelier') }]; };
  const CHOIX = ORDRE_BANDES;
  const nomDest = id => (DEST().find(d => d.id === id) || {}).nom || '';
  const lettre = id => (DEST().find(d => d.id === id) || {}).k || '';

  /* les éléments d'une publication, dans l'ordre de prise de vue, sauf si on les a rangés à la main */
  const siens = fid => (V().passages || []).filter(p => p.fichier_id === fid && p.bande !== 'blog');
  function elements(bande){
    const l = (V().passages || []).filter(p => p.bande === bande && fich(p.fichier_id));
    const temps = p => quandDe(fich(p.fichier_id)) + ' ' + String(1e6 + Number(p.debut_s || 0));
    const main = l.some(p => p.ordre > 0);
    return l.sort((a, b) => (main ? (a.ordre || 1e9) - (b.ordre || 1e9) : 0) || temps(a).localeCompare(temps(b)));
  }
  const dureeBande = l => l.reduce((t, p) => t + (p.debut_s == null ? ComMontage.PHOTO_S : Number(p.fin_s) - Number(p.debut_s)), 0);

  /* ---------- les réglages : le plus précis gagne ---------- */
  const NEUTRE = { filtre:'original', lumiere:0, contraste:0 };
  const reglageDe = portee => (V().reglages || []).find(r => r.portee === portee);
  const general = () => reglageDe('general') || NEUTRE;
  const effectif = () => NEUTRE;   // au tri et dans les bandes, les images sont montrées telles quelles
  // couleur et lumière : un seul réglage pour tout le montage, choisi à la fin, juste avant de publier
  const triplet = r => ({ filtre:r.filtre || 'original', lumiere:r.lumiere || 0, contraste:r.contraste || 0 });
  const duMontage = b => triplet(reglageDe(b) || general());
  const signe = n => (n > 0 ? '+' : '') + n;
  const dire = r => [ComFiltres.FILTRES[r.filtre || 'original'].nom.replace('Spectaculaire ', ''), r.lumiere ? 'Lumière ' + signe(r.lumiere) : '', r.contraste ? 'Contraste ' + signe(r.contraste) : ''].filter(Boolean).join(' · ');
  const court = n => n.replace('Spectaculaire ', '');

  function controles(r){
    const chips = Object.entries(ComFiltres.FILTRES).map(([k, v]) => '<button class="puce' + (r.filtre === k ? ' on' : '') + '" data-rg="filtre" data-v="' + k + '">' + court(v.nom) + '</button>').join('');
    const regle = (k, n) => '<label class="regle">' + n + ' <input type="range" data-rg="' + k + '" min="-2" max="2" step="1" value="' + r[k] + '"><b data-vu="' + k + '">' + signe(r[k]) + '</b></label>';
    return '<div class="chips">' + chips + '</div>' + regle('lumiere', 'Lumière') + regle('contraste', 'Contraste');
  }

  /* ---------- les images en grand (pour le tri, le montage et le téléchargement) ---------- */
  const grandes = new Map();
  async function chargerGrandes(ids){
    const manque = ids.filter(id => !grandes.has(id));
    for(let i = 0; i < manque.length; i += 4){
      const r = await C.appel('images', { dossier:V().carte.id, fichiers:manque.slice(i, i + 4) });
      Object.entries(r.vignettes).forEach(([k, v]) => grandes.set(k, v));
    }
    return Object.fromEntries(ids.map(id => [id, grandes.get(id)]));
  }
  const charger = src => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });

  /* dès qu'un fichier est choisi pour une publication, on le cherche sur Drive sans attendre le montage */
  const demandes = new Set();
  const grandEcran = () => window.matchMedia('(min-width:900px)').matches;
  function precharger(){
    if(!V()) return;
    const dossier = V().carte.id;
    const choisis = [...new Set((V().passages || []).filter(p => p.bande !== 'ecarte').map(p => p.fichier_id))].map(id => V().fichiers.find(f => f.id === id)).filter(Boolean);
    const photos = choisis.filter(f => f.type === 'photo' && !grandes.has(f.id) && !demandes.has(f.id));
    photos.forEach(f => demandes.add(f.id));
    if(photos.length) chargerGrandes(photos.map(f => f.id)).catch(() => photos.forEach(f => demandes.delete(f.id)));
    if(!grandEcran()) return;                        // au téléphone, on ne télécharge pas les vidéos d'avance
    choisis.filter(f => f.type === 'video' && !local(f) && !demandes.has(f.id)).forEach(f => { demandes.add(f.id);
      ComMedias.obtenir(f, dossier).then(() => C.rendre()).catch(() => demandes.delete(f.id)); });
  }
  const enRoute = l => l.filter(p => p.debut_s != null).map(p => V().fichiers.find(f => f.id === p.fichier_id)).filter(f => f && !local(f)).length;

  /* =================================== le tri =================================== */
  let tri = null;
  const MARQUES = () => { tri.a = null; tri.b = null; };
  const courant = () => visuels()[tri.i];

  function ouvrirTri(fid){
    if(tri || !V()) return;
    const l = visuels();
    if(!l.length) return C.toast('Rien à trier pour l’instant.');
    const el = document.createElement('div'); el.className = 'tri';
    el.innerHTML = '<div class="triTete"><b data-z="titre"></b><span data-z="rang" class="doux"></span><button class="b" data-tr="avant" aria-label="précédent">←</button><button class="b" data-tr="apres" aria-label="suivant">→</button><button class="b n" data-tr="fini">Montage →</button></div>' +
      '<div class="triCorps"><div class="triImage"><div data-z="media"></div><div data-z="video"></div></div><div class="triChoix"><div data-z="dest"></div><div data-z="reglage"></div></div></div>' +
      '<div class="triBande" data-z="bande"></div><p class="triComptes" data-z="comptes"></p>';
    document.body.appendChild(el);
    tri = { el, retouche:false, i:Math.max(0, l.findIndex(f => f.id === fid)), passage:null, a:null, b:null, video:null, pinceau:null, essai:null, source:null };
    el.addEventListener('click', clicTri); el.addEventListener('input', saisieTri);
    montrer();
  }
  function fermerTri(){
    if(!tri) return;
    arreterMedia(); tri.el.remove(); tri = null;
    C.faire('tri_fait', {});
    C.rendre();
  }
  function arreterMedia(){
    if(tri.video){ tri.video.pause(); tri.video.removeAttribute('src'); tri.video.load(); tri.video = null; }
    cancelAnimationFrame(tri.tour); tri.source = null;
    if(tri.pinceau){ tri.pinceau.liberer(); tri.pinceau = null; }
  }
  const z = nom => tri.el.querySelector('[data-z="' + nom + '"]');

  /* la vidéo arrive de Drive toute seule ; les autres du chantier suivent, sur un grand écran seulement */
  function chercher(f){
    const moi = f.id, dossier = V().carte.id;
    const zone = () => tri && tri.fid === moi && z('video').querySelector('[data-z="drive"]');
    ComMedias.obtenir(f, dossier, t => { const p = zone(); if(p) p.textContent = t; }, true)
      .then(() => { if(tri && tri.fid === moi && !tri.video) montrer(); })
      .catch(e => { const p = zone(); if(p) p.innerHTML = E(e.message) + ' <button class="suppr" data-tr="reessayer">Réessayer</button> · <button class="suppr" data-tr="ajouter">la choisir sur cet appareil</button>'; });
    if(window.matchMedia('(min-width:900px)').matches) visuels().filter(x => x.type === 'video' && x.id !== moi).forEach(x => ComMedias.obtenir(x, dossier).catch(() => {}));
  }
  /* la même chose depuis une fenêtre (couper, voir le montage) ; en cas d'échec, on revient au choix sur l'appareil */
  async function depuisDrive(fichiers, ensuite, sinon, plus){
    const w = fenetre('<p><b>Chargement depuis Drive…</b></p><p class="doux" data-w="avance"></p><p>' + (plus ? '<button class="b" data-w="telle">' + plus.texte + '</button> ' : '') + '<button class="b" data-w="annuler">Annuler</button></p>');
    let stop = false;
    w.addEventListener('click', e => { const t = e.target.closest('[data-w="annuler"], [data-w="telle"]'); if(!t) return; stop = true; w.remove(); if(t.dataset.w === 'telle') plus.faire(); });
    try {
      for(const f of fichiers) await ComMedias.obtenir(f, V().carte.id, t => { w.querySelector('[data-w="avance"]').textContent = f.nom + ' · ' + t; }, true);
    } catch(e){ if(stop) return; w.remove(); C.toast(e.message); return sinon(); }
    if(stop) return;
    w.remove(); ensuite();
  }

  /* l'image ou la vidéo en grand : construite une fois par fichier, pour ne pas couper la lecture */
  function montrer(){
    arreterMedia(); tri.passage = null; tri.essai = null; tri.retouche = false; MARQUES();
    const f = courant(); if(!f) return fermerTri();
    tri.fid = f.id;
    const loc = f.type === 'video' ? local(f) : null;
    z('media').innerHTML = '<canvas class="triToile"></canvas>';
    z('video').innerHTML = f.type !== 'video' ? '' : loc
      ? '<div class="lecture"><button class="b" data-tr="lire">Lecture</button><input type="range" data-tr="temps" min="0" max="' + (dureeDe(f) || 1) + '" step="0.05" value="0"><span data-z="temps">0:00</span></div>' +
        '<div class="marques"><button class="b" data-tr="debut">Début (I)</button><button class="b" data-tr="fin">Fin (O)</button><span data-z="marque" class="doux"></span></div><div data-z="passages"></div>'
      : '<p class="doux" data-z="drive">Chargement de la vidéo depuis Drive…</p><div data-z="passages"></div>';
    if(f.type === 'video' && !loc) chercher(f);
    const toile = z('media').querySelector('canvas'), moi = f.id;
    const poser = (source, l, h) => { if(!tri || tri.fid !== moi) return; const max = 1100, k = Math.min(1, max / Math.max(l, h));
      if(!tri.pinceau || tri.pinceau.toile.width !== Math.round(l * k) || tri.pinceau.toile.height !== Math.round(h * k)){ if(tri.pinceau) tri.pinceau.liberer(); tri.pinceau = ComFiltres.peintre(Math.round(l * k), Math.round(h * k)); toile.width = tri.pinceau.toile.width; toile.height = tri.pinceau.toile.height; }
      tri.source = [source, l, h]; dessiner(); };
    if(loc){
      const v = document.createElement('video'); v.preload = 'auto'; v.playsInline = true; tri.video = v;
      v.onloadedmetadata = () => { const t = z('video').querySelector('[data-tr="temps"]'); if(t && isFinite(v.duration)) t.max = v.duration; const p = siens(f.id).find(x => x.debut_s != null); v.currentTime = p ? Number(p.debut_s) + .01 : .01; };
      v.onseeked = () => { poser(v, v.videoWidth, v.videoHeight); horloge(); };
      v.onplay = () => { const tour = () => { if(!tri || tri.video !== v) return; poser(v, v.videoWidth, v.videoHeight); horloge(); if(!v.paused) tri.tour = requestAnimationFrame(tour); }; tour(); const b = z('video').querySelector('[data-tr="lire"]'); if(b) b.textContent = 'Pause'; };
      v.onpause = () => { const b = tri && z('video').querySelector('[data-tr="lire"]'); if(b) b.textContent = 'Lecture'; };
      v.onerror = () => C.toast('« ' + f.nom + ' » ne se lit pas dans ce navigateur.');
      v.src = loc.url;
    } else {
      const afficher = async src => { if(!src) return; const i = await charger(src); poser(i, i.naturalWidth, i.naturalHeight); };
      if(vig(f)) afficher(vig(f));
      if(f.type === 'photo') chargerGrandes([f.id]).then(x => tri && tri.fid === moi && afficher(x[f.id])).catch(() => {});
      const suivant = visuels()[tri.i + 1];
      if(suivant && suivant.type === 'photo') chargerGrandes([suivant.id]).catch(() => {});
    }
    peindre();
  }
  function horloge(){
    const t = z('video').querySelector('[data-tr="temps"]'), s = z('temps');
    if(t && document.activeElement !== t) t.value = tri.video.currentTime;
    if(s) s.textContent = mm(tri.video.currentTime);
  }
  /* le réglage montré : celui qu'on essaie, sinon celui qui s'appliquerait */
  function reglageMontre(){
    if(tri.essai) return tri.essai;
    const l = siens(tri.fid), p = l.find(x => x.id === tri.passage) || l.find(x => x.filtre) || l[0];
    return triplet(effectif(p, p && p.bande));
  }
  function dessiner(){
    if(!tri || !tri.source || !tri.pinceau) return;
    const x = z('media').querySelector('canvas').getContext('2d'), r = reglageMontre(), t = tri.pinceau.toile;
    if(ComFiltres.neutre(r || {})) return ComFiltres.poser(x, tri.source[0], tri.source[1], tri.source[2], t.width, t.height);
    tri.pinceau.dessiner(tri.source[0], tri.source[1], tri.source[2], r);
    x.drawImage(t, 0, 0);
  }

  /* tout ce qui change avec les choix : destinations, passages, réglage, pellicule */
  function peindre(){
    if(!tri || !V()) return;
    const l = visuels(), f = l.find(x => x.id === tri.fid);
    if(!f){ tri.i = Math.min(tri.i, l.length - 1); return l.length ? montrer() : fermerTri(); }
    tri.i = l.indexOf(f);
    const mes = siens(f.id), sel = mes.find(p => p.id === tri.passage), actifs = new Set((sel ? [sel] : mes).map(p => p.bande));
    z('titre').textContent = 'TRIER · ' + V().carte.nom.toUpperCase();
    z('rang').textContent = (f.type === 'video' ? 'vidéo ' : 'photo ') + (tri.i + 1) + ' / ' + l.length;
    z('dest').innerHTML = '<h2>Où va-t-elle ? <small>(un ou plusieurs)</small></h2>' + DEST().map(d => '<button class="dest' + (actifs.has(d.id) ? ' on' : '') + '" data-tr="dest" data-v="' + d.id + '"><kbd>' + d.k + '</kbd><b>' + d.nom + '</b><small>' + E(d.ou) + '</small><i>' + (actifs.has(d.id) ? '✓' : '') + '</i></button>').join('') +
      '<p><button class="suppr' + (C.state.aSupprimer === f.id ? ' sur' : '') + '" data-tr="corbeille">' + (C.state.aSupprimer === f.id ? 'Confirmer : à la corbeille du Drive' : 'Supprimer ce fichier') + '</button></p>';
    z('reglage').innerHTML = '';
    const pz = z('passages');
    if(pz) pz.innerHTML = mes.filter(p => p.debut_s != null && p.bande !== 'ecarte').sort((a, b) => a.debut_s - b.debut_s).map(p => '<span class="passage' + (p.id === tri.passage ? ' on' : '') + '"><button data-tr="passage" data-v="' + p.id + '">' + mm(p.debut_s) + ' → ' + mm(p.fin_s) + ' · ' + nomDest(p.bande) + (p.propose ? ' (proposé)' : '') + '</button><button data-tr="oter" data-v="' + p.id + '" aria-label="retirer ce passage">✕</button></span>').join('');
    const m = z('marque');
    if(m) m.textContent = tri.a == null && tri.b == null ? 'Pour garder un passage : Début, Fin, puis le support.' : 'passage : ' + (tri.a == null ? '…' : mm(tri.a)) + ' → ' + (tri.b == null ? '…' : mm(tri.b));
    z('bande').innerHTML = l.map((x, i) => { const s = siens(x.id), src = vig(x), lettres = [...new Set(s.map(p => lettre(p.bande)))].join(' ');
      return '<button class="mini' + (i === tri.i ? ' on' : '') + (s.every(p => p.bande === 'ecarte') && s.length ? ' hors' : '') + '" data-tr="voir" data-v="' + i + '">' + (src ? '<img src="' + src + '" alt="">' : '<span>' + (x.type === 'video' ? '▶' : 'photo') + '</span>') + '<em>' + lettres + '</em>' + '</button>'; }).join('');
    const bas = z('bande').children[tri.i]; if(bas && bas.scrollIntoView) bas.scrollIntoView({ block:'nearest', inline:'nearest' });
    z('comptes').textContent = ORDRE_BANDES.map(b => nomDest(b) + ' ' + elements(b).length).join(' · ');
    dessiner();
  }

  /* cocher ou décocher un support : montré tout de suite, la base suit */
  function basculer(fid, dest, apres){
    const f = fich(fid); if(!f) return;
    const dedans = siens(fid).some(p => p.bande === dest);
    V().passages = dedans ? V().passages.filter(p => !(p.fichier_id === fid && p.bande === dest))
      : V().passages.filter(p => !(p.fichier_id === fid && p.bande === 'ecarte')).concat({ id:'attente-' + fid + dest, fichier_id:fid, bande:dest, ordre:0, debut_s:f.type === 'video' ? 0 : null, fin_s:f.type === 'video' ? 8 : null });
    C.faire('trier', { fichier:fid, dest, mode:dedans ? 'moins' : 'plus' }, apres);
  }
  /* une lettre ou un bouton, dans le tri en grand */
  function envoyer(dest){
    const f = courant(); if(!f) return;
    tri.passage = null;
    if(f.type === 'video' && (tri.a != null || tri.b != null)){
      const max = dureeDe(f) || (tri.video && tri.video.duration) || 600;
      const a = tri.a != null ? tri.a : Math.max(0, tri.b - 8), b = tri.b != null ? tri.b : Math.min(max, a + 8);
      if(b <= a) return C.toast('La fin doit suivre le début.');
      MARQUES(); peindre();
      return C.faire('trier', { fichier:f.id, dest, debut:a, fin:b }, () => peindre());
    }
    basculer(f.id, dest, () => peindre());
    peindre();
  }
  const aller = pas => { const n = tri.i + pas; if(n < 0) return; if(n >= visuels().length) return fermerTri(); tri.i = n; montrer(); };

  function clicTri(e){
    const rg = e.target.closest('button[data-rg="filtre"]');
    if(rg){ tri.essai = Object.assign({}, reglageMontre(), { filtre:rg.dataset.v }); return peindre(); }
    const b = e.target.closest('button[data-tr]'); if(!b) return;
    const a = b.dataset.tr, v = b.dataset.v, f = courant();
    b.blur();
    if(a === 'fini') return fermerTri();
    if(a === 'avant') return aller(-1);
    if(a === 'apres') return aller(1);
    if(a === 'voir'){ tri.i = Number(v); return montrer(); }
    if(a === 'dest') return envoyer(v);
    if(a === 'lire') return tri.video && (tri.video.paused ? tri.video.play() : tri.video.pause());
    if(a === 'debut'){ tri.a = Math.round(tri.video.currentTime * 10) / 10; if(tri.b != null && tri.b <= tri.a) tri.b = null; return peindre(); }
    if(a === 'fin'){ tri.b = Math.round(tri.video.currentTime * 10) / 10; return peindre(); }
    if(a === 'passage'){ tri.passage = tri.passage === v ? null : v; tri.essai = null; const p = siens(f.id).find(x => x.id === v); if(tri.video && p) tri.video.currentTime = Number(p.debut_s) + .01; return peindre(); }
    if(a === 'oter'){ const p = siens(f.id).find(x => x.id === v); tri.passage = null; return p && C.faire('trier', { fichier:f.id, dest:p.bande, passage:p.id, mode:'moins' }, () => peindre()); }
    if(a === 'retouche'){ tri.retouche = !tri.retouche; tri.essai = null; return peindre(); }
    if(a === 'ajouter') return entree.click();
    if(a === 'reessayer') return montrer();
    if(a === 'corbeille'){
      if(C.state.aSupprimer !== f.id){ C.state.aSupprimer = f.id; peindre(); setTimeout(() => { if(C.state.aSupprimer === f.id){ C.state.aSupprimer = null; if(tri) peindre(); } }, 5000); return; }
      C.state.aSupprimer = null; return C.faire('retirer', { fichier:f.id }, () => peindre());
    }
    if(a === 'seul'){
      const r = reglageMontre(); tri.essai = null; tri.retouche = false;
      return C.faire('reglage', Object.assign({ portee:'fichier', fichier:f.id }, r), () => peindre());
    }
    if(a === 'rendre'){ tri.essai = null; return C.faire('reglage', { portee:'fichier', fichier:f.id, effacer:true }, () => peindre()); }
  }
  function saisieTri(e){
    const k = e.target.dataset.rg;
    if(k){ tri.essai = Object.assign({}, reglageMontre(), { [k]:Number(e.target.value) }); tri.el.querySelector('[data-vu="' + k + '"]').textContent = signe(Number(e.target.value)); return dessiner(); }
    if(e.target.dataset.tr === 'temps' && tri.video) tri.video.currentTime = Number(e.target.value);
  }
  document.addEventListener('keydown', e => {
    if(!tri || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(), dansSaisie = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if(k === 'escape') return fermerTri();
    if(dansSaisie && (k.startsWith('arrow') || k === ' ')) return;
    if(TOUCHES[k]){ e.preventDefault(); return envoyer(TOUCHES[k]); }
    if(k === 'arrowleft'){ e.preventDefault(); return aller(-1); }
    if(k === 'arrowright'){ e.preventDefault(); return aller(1); }
    if(tri.video && (k === 'i' || k === 'o')){ e.preventDefault(); const t = Math.round(tri.video.currentTime * 10) / 10; if(k === 'i'){ tri.a = t; if(tri.b != null && tri.b <= t) tri.b = null; } else tri.b = t; return peindre(); }
    if(tri.video && k === ' '){ e.preventDefault(); return tri.video.paused ? tri.video.play() : tri.video.pause(); }
  });

  /* =================================== le récapitulatif =================================== */
  let ouverte = null, porte = null, etatAjout = '';

  function cadre(f, reglage){
    const src = vig(f), img = src ? '<img src="' + ComFiltres.vignette(src, reglage, C.rendre) + '" alt="">' : '<span class="secours">' + (f.type === 'video' ? '▶' : 'photo') + '</span>';
    return '<div class="im">' + img + '</div>';
  }
  /* un même fichier dans deux publications du fil : on le dit, sans rien bloquer (la story reprend tout) */
  const FIL = ['carrousel', 'reel', 'post'], NOM_FIL = { carrousel:'le carrousel', reel:'le réel' };
  const dejaDans = (fid, bande) => { const mes = FIL.filter(b => siens(fid).some(p => p.bande === b)), i = bande ? FIL.indexOf(bande) : 1;
    return mes.length > 1 && i > 0 && FIL.indexOf(mes[0]) < i ? '<small class="deja">déjà dans ' + NOM_FIL[mes[0]] + '</small>' : ''; };
  function vignetteDe(p, bande, rang, n){
    const f = fich(p.fichier_id); if(!f) return '';
    const outil = (a, signe, titre, off) => '<button data-el="' + a + '" data-v="' + p.id + '" title="' + titre + '" aria-label="' + titre + '"' + (off ? ' disabled' : '') + '>' + signe + '</button>';
    return '<div class="pas" draggable="true" data-pas="' + p.id + '" title="' + E(f.nom) + '">' + cadre(f, triplet(effectif(p, bande))) +
      (p.debut_s != null ? '<span class="duree">▶ ' + Math.round(Number(p.fin_s) - Number(p.debut_s)) + ' s</span>' : '') + (p.zoom ? '<small class="deja">zoom</small>' : '') + (bande ? dejaDans(f.id, bande) : '') +
      (bande ? '<div class="outils">' + outil('avant', '‹', 'Avancer dans la publication', rang === 0) + (p.debut_s != null ? outil('couper', '✂', 'Couper et zoomer') : ['story', 'reel', 'tuto'].includes(bande) ? outil('zoom', '⌕', 'Zoomer sur un point') : '') + outil('oter', '✕', 'Retirer de cette publication') + outil('apres', '›', 'Reculer dans la publication', rang === n - 1) + '</div>' : '') + '</div>';
  }
  const sonDe = b => (V().son || []).find(s => s.bande === b) || { bande:b, source:'videos', vocal_id:null, vocal_debut_s:0, cartons:'' };
  const resumeSon = b => ({ videos:'son des vidéos', vocal:'voix (vocal)', muet:'muet + cartons' }[sonDe(b).source]);
  const vocaux = () => V().fichiers.filter(f => f.type === 'son' && f.rangement !== 'montages');

  function panneauSon(b){
    const s = sonDe(b);
    const r = (v, t) => '<label><input type="radio" name="son-' + b + '" data-son="' + b + '" value="' + v + '"' + (s.source === v ? ' checked' : '') + '> ' + t + '</label>';
    let h = '<div class="son"><b>Son' + (b === 'blog' ? ' (voix)' : '') + '</b>' + r('videos', 'son des vidéos') + r('vocal', 'un vocal déposé') + r('muet', 'muet + cartons');
    if(s.source === 'vocal') h += '<p><select data-vocal="' + b + '"><option value="">choisir un vocal</option>' + vocaux().map(f => '<option value="' + f.id + '"' + (s.vocal_id === f.id ? ' selected' : '') + '>' + E(f.nom) + (dureeDe(f) ? ' (' + mm(dureeDe(f)) + ')' : '') + '</option>').join('') + '</select> à partir de <input type="number" min="0" step="0.5" data-debut="' + b + '" value="' + Number(s.vocal_debut_s || 0) + '"> s</p>';
    if(s.source === 'muet') h += '<textarea data-cartons="' + b + '" rows="4" placeholder="Un carton par ligne">' + E(s.cartons || '') + '</textarea>';
    return h + '</div>';
  }

  function ligne(b, nom, sous){
    const l = elements(b), photos = l.filter(p => p.debut_s == null).length, videos = l.length - photos;
    const compte = !l.length ? (b === 'story' ? 'pas de story' : 'vide') : [photos ? photos + (photos > 1 ? ' photos' : ' photo') : '', videos ? videos + (videos > 1 ? ' vidéos' : ' vidéo') : '', (b === 'reel' || b === 'tuto') ? '≈ ' + Math.round(dureeBande(l)) + ' s · ' + resumeSon(b) : '', videos && grandEcran() ? (enRoute(l) ? 'chargement…' : 'prêt à monter') : ''].filter(Boolean).join(' · ');
    let h = '<div class="pub' + (ouverte === b ? ' ouverte' : '') + '"><button class="nom" data-tx="ligne" data-b="' + b + '"><b>' + nom + (ouverte === b ? ' ▾' : ' ▸') + '</b><small>' + E(sous) + '</small></button>' +
      '<div class="piste" data-piste="' + b + '">' + l.map((p, i) => vignetteDe(p, b, i, l.length)).join('') + '<button class="plus" data-tx="plus" data-b="' + b + '" aria-label="Ajouter à ' + nom + '">+<small>Ajouter</small></button></div>' +
      '<span class="compte">' + E(compte) + (l.length ? '<br>' + (b === 'tuto' && C.state.page === 'tutos' ? '<button class="b" data-tx="monter" data-b="tuto">▶ Instagram 9:16</button> <button class="b" data-tx="monter45" data-b="tuto">▶ LinkedIn 4:5</button>' : videos || AVEC_SON.includes(b) || b === 'story' ? '<button class="b" data-tx="monter" data-b="' + b + '">▶ Voir le montage</button>' : '<button class="b" data-tx="photos" data-b="' + b + '">Télécharger</button>') : '') + '</span>';
    if(ouverte === b){
      h += '<div class="detail">';
      if(b === 'tuto' && C.state.page !== 'tutos') h += '<p>Tuto n° <input type="number" min="1" max="9999" data-numero value="' + E(V().carte.tuto_numero || '') + '"></p>';
      if(AVEC_SON.includes(b)) h += panneauSon(b);
      if(b === 'carrousel' && videos) h += '<p class="doux">Pour LinkedIn, seules les photos sont reprises.</p>';
      if(b === 'reel') h += '<p><button class="suppr" data-a="montage" id="bMontage">ou : déposer un réel déjà monté</button></p>';
      h += '</div>';
    }
    return h + '</div>';
  }

  /* tous les fichiers, chacun avec ses supports à cocher */
  // une photo déjà prise par un autre tuto du chantier : un signal doux, rien n'est bloqué
  const dejaTuto = fid => { const l = (V().deja_tuto || {})[fid]; if(!l) return ''; const n = l.filter(Boolean).sort((a, b) => a - b);
    return '<small class="deja">déjà dans ' + (n.length ? 'le tuto ' + n.join(', ') : 'un autre tuto') + '</small>'; };
  function grille(choix){
    return '<div class="grille6">' + visuels().map(f => {
      const mes = siens(f.id).filter(p => p.bande !== 'ecarte' && (!choix || choix.includes(p.bande))), src = vig(f);
      return '<div class="carte6' + (mes.length ? '' : ' rien') + '"><button class="voir" data-voir="' + f.id + '" title="Voir en grand · ' + E(f.nom) + '">' + (src ? '<img src="' + src + '" alt="' + E(f.nom) + '">' : '<span>' + (f.type === 'video' ? '▶' : 'photo') + '</span>') +
        (f.type === 'video' ? '<em>▶ ' + (dureeDe(f) ? mm(Math.round(dureeDe(f))) : 'vidéo') + '</em>' : '') + '</button><div class="sous6">' + (choix ? dejaTuto(f.id) : dejaDans(f.id)) + '</div><div class="cases">' +
        (choix || CHOIX).map(d => { const n = mes.filter(p => p.bande === d).length; return '<button data-bascule="' + d + '" data-f="' + f.id + '"' + (d === 'tuto' ? ' title="envoyer ce fichier à la page Tutos"' : '') + ' aria-pressed="' + !!n + '"' + (n ? ' class="on"' : '') + '>' + nomDest(d) + (n > 1 ? ' ×' + n : '') + '</button>'; }).join('') + '</div></div>';
    }).join('') + '</div>';
  }

  /* la page Tutos : les mêmes fichiers et le même montage, avec la seule case « Tuto » */
  function tuto(){
    const c = V().carte;
    setTimeout(precharger, 0);
    return '<p class="barre"><button class="b n" data-tx="ajouter">Ajouter des fichiers</button>' + (etatAjout ? '<span class="doux">' + E(etatAjout) + '</span>' : '') +
      '<span class="fin"><button data-a="relire" title="Relire le Drive">↻</button><a href="' + E(c.lien || '#') + '" target="_blank" rel="noopener">Drive ↗</a></span></p>' +
      '<h2 class="titre6">1 · Cochez les images du tuto</h2>' + grille(['tuto']) +
      '<h2 class="titre6">2 · Montage <small>+ ajouter · ✕ retirer · ‹ › changer l’ordre · ✂ couper une vidéo</small></h2>' + ligne('tuto', 'Tuto', 'Instagram, puis LinkedIn');
  }

  function html(){
    const c = V().carte, pubs = publications(), de = id => pubs.find(x => x.id === id);
    const montages = V().fichiers.filter(f => f.rangement === 'montages'), sons = vocaux();
    const neufs = c.trie_le ? new Set((V().passages || []).filter(p => p.propose && String(p.ajoute_le) > String(c.trie_le)).map(p => p.fichier_id)).size : 0;
    setTimeout(precharger, 0);
    let h = '<p class="barre"><button class="b' + (visuels().length ? '' : ' n') + '" data-tx="ajouter">Ajouter des fichiers</button><button class="b" data-tx="trier">Voir un par un en grand' + (neufs ? ' (' + neufs + (neufs > 1 ? ' nouveaux)' : ' nouveau)') : '') + '</button>' +
      (etatAjout ? '<span class="doux" data-z="ajout">' + E(etatAjout) + '</span>' : '') +
      '<span class="fin"><button class="suppr" data-a="lien_depot">Lien pour le téléphone</button><button data-a="relire" title="Relire le Drive">↻</button><a href="' + E(c.lien || '#') + '" target="_blank" rel="noopener">Drive ↗</a></span></p>' +
      '<h2 class="titre6">1 · Cochez les supports de chaque fichier <small>(un ou plusieurs)</small></h2>' + grille() +
      '<h2 class="titre6">2 · Montage <small>+ ajouter · ✕ retirer · ‹ › changer l’ordre · ✂ couper une vidéo</small></h2>';
    h += ligne('story', 'Story', 'Insta · ' + de('story').quand) + ligne('reel', 'Réel', 'Insta + Facebook · ' + de('reel').quand) + ligne('carrousel', 'Carrousel', 'Insta + Facebook · J') +
      ligne('tuto', 'Tuto', 'envoyés à la page Tutos') + ligne('post', 'LinkedIn', (P().maitre || 'maître artisan') + ' · ' + de('linkedin').quand);
    h += '<div class="pub' + (ouverte === 'blog' ? ' ouverte' : '') + '"><button class="nom" data-tx="ligne" data-b="blog"><b>Blog' + (ouverte === 'blog' ? ' ▾' : ' ▸') + '</b><small>plus tard</small></button><div class="doux reprise">reprend le carrousel</div>' + (ouverte === 'blog' ? '<div class="detail">' + panneauSon('blog') + '</div>' : '') + '</div>';
    h += '<div class="pub"><span class="nom"><b>Carte</b><small>des réalisations</small></span><div class="doux reprise">reprend le carrousel</div></div>';
    if(sons.length) h += '<h2>Vocaux</h2>' + sons.map(f => '<p class="vocal">● ' + E(f.nom) + (dureeDe(f) ? ' · ' + mm(dureeDe(f)) : '') + ' ' + C.suppr(f) + '</p>').join('');
    if(montages.length) h += '<h2>Montages</h2><div class="piste">' + montages.map(f => '<div class="mont"><a href="' + f.lien + '" target="_blank" rel="noopener">' + cadre(f, NEUTRE) + '</a><small>' + E(f.nom) + '</small><small>' + C.poids(f.taille) + '</small>' + C.suppr(f) + '</div>').join('') + '</div>';
    if(visuels().length) h += '<p class="suite"><button class="b n" data-onglet="textes">Suite : 2 · Textes →</button></p>';
    return h;
  }

  /* ---------- couleur et lumière, juste avant de télécharger les photos ---------- */
  function fenetre(contenu){ const w = document.createElement('div'); w.className = 'mFen'; w.innerHTML = '<div class="mBoite">' + contenu + '</div>'; document.body.appendChild(w); return w; }
  function avantDeTelecharger(b){
    const pub = publications().find(x => x.bande === b), l = elements(b).filter(p => p.debut_s == null), premier = l[0] && fich(l[0].fichier_id);
    const r = duMontage(b), avant = JSON.stringify(r);
    const w = fenetre('<p><b>Avant de télécharger · ' + E(pub.court) + '</b></p><canvas class="mToile"></canvas><p class="doux">Couleur et lumière, pour ' + (l.length > 1 ? 'les ' + l.length + ' photos' : 'la photo') + ' ensemble.</p><div data-z="c">' + controles(r) + '</div>' +
      '<p><button class="b n" data-w="dl">Télécharger</button> <button class="b" data-w="annuler">Fermer</button></p>');
    let source = null, pinceau = null;
    const peindreW = () => { if(!source) return; const t = w.querySelector('canvas');
      if(!pinceau){ const k = Math.min(1, 640 / source.naturalWidth); pinceau = ComFiltres.peintre(Math.round(source.naturalWidth * k), Math.round(source.naturalHeight * k)); t.width = pinceau.toile.width; t.height = pinceau.toile.height; }
      pinceau.dessiner(source, source.naturalWidth, source.naturalHeight, r); t.getContext('2d').drawImage(pinceau.toile, 0, 0); };
    if(premier && vig(premier)) charger(vig(premier)).then(i => { source = i; peindreW(); });
    w.addEventListener('input', e => { const k = e.target.dataset.rg; if(k){ r[k] = Number(e.target.value); w.querySelector('[data-vu="' + k + '"]').textContent = signe(r[k]); peindreW(); } });
    w.addEventListener('click', e => {
      const f = e.target.closest('button[data-rg="filtre"]');
      if(f){ r.filtre = f.dataset.v; w.querySelectorAll('button[data-rg="filtre"]').forEach(x => x.classList.toggle('on', x === f)); return peindreW(); }
      const t = e.target.closest('button[data-w]'); if(!t) return;
      if(pinceau) pinceau.liberer(); w.remove();
      if(t.dataset.w !== 'dl') return;
      if(JSON.stringify(r) !== avant) C.faire('reglage', Object.assign({ portee:b }, r));
      telecharger(b, r);
    });
  }

  /* ---------- montage et photos ---------- */
  const nomFichier = b => (V().carte.nom + ' ' + (b === 'post' ? 'linkedin' : b === 'tuto' && V().carte.tuto_numero ? 'tuto ' + V().carte.tuto_numero : b)).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase();
  async function monter(b, sansDrive, format){
    const l = elements(b).map(p => ({ p, f:fich(p.fichier_id) }));
    const s = sonDe(b), vocal = AVEC_SON.includes(b) && s.source === 'vocal' ? fich(s.vocal_id) : null;
    if(AVEC_SON.includes(b) && s.source === 'vocal' && !vocal) return C.toast('Choisissez d’abord le vocal.');
    const manquent = l.filter(x => x.f.type === 'video' && !local(x.f)).map(x => x.f).concat(vocal && !local(vocal) ? [vocal] : []);
    if(manquent.length){
      if(!sansDrive) return depuisDrive([...new Set(manquent)], () => monter(b, false, format), () => monter(b, true, format));
      const w = fenetre('<p><b>Pour voir le montage, choisissez ces fichiers sur cet ordinateur :</b></p><p>' + [...new Set(manquent.map(f => E(f.nom)))].join('<br>') +
        '</p><p class="doux">Puis cliquez de nouveau sur « Voir le montage ».</p><p><button class="b n" data-w="fichiers">Choisir les fichiers</button> <button class="b" data-w="annuler">Fermer</button></p>');
      w.addEventListener('click', e => { const t = e.target.closest('[data-w]'); if(!t) return; w.remove(); if(t.dataset.w === 'fichiers') entree.click(); });
      return;
    }
    let photos = {};
    try { const ids = [...new Set(l.filter(x => x.f.type === 'photo').map(x => x.f.id))]; if(ids.length){ C.toast('Je charge les photos…'); photos = await chargerGrandes(ids); } } catch(e){ return C.toast(e.message); }
    const plans = l.map(x => { const reglage = duMontage(b), vignette = vig(x.f) || '';
      const z = { zoom:x.p.zoom || '', zoom_x:x.p.zoom_x, zoom_y:x.p.zoom_y, zoom_force:x.p.zoom_force };
      return x.f.type === 'video' ? { ...z, vignette, type:'video', nom:x.f.nom, url:local(x.f).url, debut:Number(x.p.debut_s), fin:Number(x.p.fin_s), reglage } : { ...z, vignette, type:'photo', nom:x.f.nom, src:photos[x.f.id] || vig(x.f), reglage }; }).filter(q => q.type === 'video' || q.src);
    ComMontage.ouvrir({ titre:V().carte.nom + ' · ' + publications().find(x => x.bande === b).court, nom:nomFichier(b), plans,
      son:{ source:AVEC_SON.includes(b) ? s.source : 'videos', url:vocal ? local(vocal).url : null, nom:vocal && vocal.nom, debut:Number(s.vocal_debut_s || 0) },
      couleur:{ r:duMontage(b), html:controles, garder:r => C.faire('reglage', Object.assign({ portee:b }, r)) },
      cartons:String(s.cartons || '').split('\n').map(x => x.trim()), format:format || (b === 'carrousel' || b === 'post' ? '4:5' : '9:16'),
      deposer:async (fichier, d) => {
        await C.envoyerMontage(fichier, d, b);
        if(!V().fichiers.some(f => f.rangement === 'montages' && f.nom === fichier.name)) throw new Error('Le fichier n’a pas pu être rangé sur le Drive.');
      },
      suite:C.state.page === 'tutos' ? null : () => apresMontage(b) });
  }
  // après un montage rangé : le suivant qui reste à faire, sinon les textes
  function apresMontage(fait){
    const reste = (V().publications || []).find(x => x.a_monter && x.etat === 'monter' && x.id !== fait);
    if(reste) return { texte:'Montage suivant : ' + publications().find(x => x.bande === reste.id).court + ' →', faire:() => monter(reste.id) };
    return { texte:'Passer aux textes →', faire:() => { C.state.onglet = 'textes'; C.state.url = null; C.rendre(); const v = document.getElementById('volet'); if(v) v.scrollTop = 0; } };
  }
  async function telecharger(b, reglage){
    const l = elements(b).filter(p => p.debut_s == null);
    try{
      C.toast('Je prépare les photos…');
      const grands = await chargerGrandes([...new Set(l.map(p => p.fichier_id))]);
      let n = 0;
      for(const p of l){
        const src = grands[p.fichier_id]; if(!src) continue;
        const im = await charger(src);
        const x = ComFiltres.peintre(im.naturalWidth, im.naturalHeight); x.dessiner(im, im.naturalWidth, im.naturalHeight, reglage || duMontage(b));
        const a = document.createElement('a'); a.href = x.toile.toDataURL('image/jpeg', .92); a.download = nomFichier(b) + '-' + (++n) + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); x.liberer();
        await new Promise(ok => setTimeout(ok, 400));
      }
      C.toast(n + ' photo(s) dans vos Téléchargements.');
    }catch(e){ C.toast(e.message || 'Une photo n’a pas pu être préparée.'); }
  }

  /* ---------- un seul bouton « Ajouter », depuis le téléphone comme depuis l'ordinateur ---------- */
  const entree = document.createElement('input');
  entree.type = 'file'; entree.multiple = true; entree.accept = 'image/*,video/*,audio/*'; entree.hidden = true;
  const annoncer = t => { etatAjout = t; C.rendre(); };
  entree.onchange = async () => {
    const liste = [...entree.files]; entree.value = '';
    if(!liste.length || !V()) return;
    const dossier = V().carte.id;
    ComMontage.ajouterLocaux(liste);                 // ils servent aussitôt au tri et au montage
    if(tri) montrer();
    let envoyes = 0, deja = 0, rates = 0;
    for(let i = 0; i < liste.length; i++){
      try {
        const r = await C.envoyerFichier(dossier, liste[i], t => annoncer('Fichier ' + (i + 1) + ' sur ' + liste.length + ' · ' + t));
        ComMedias.garder({ nom:liste[i].name, taille:liste[i].size }, liste[i]);   // déjà sur cet appareil : on le garde
        if(r === 'deja') deja++; else envoyes++;
      } catch(e){ rates++; C.toast(liste[i].name + ' : ' + e.message); }
    }
    annoncer([envoyes ? envoyes + ' envoyé(s)' : '', deja ? deja + ' déjà là, prêt(s) sur cet appareil' : '', rates ? rates + ' en échec' : ''].filter(Boolean).join(' · '));
    if(envoyes){ await C.faire('carte', {}); delete C.state.images[dossier]; await C.images(dossier); }
    if(tri) montrer();
  };
  document.body.appendChild(entree);

  /* ---------- ajouter à un support ---------- */
  function ajouterA(b){
    const w = fenetre('<p><b>Ajouter à : ' + nomDest(b) + '</b></p><div class="choisir">' + visuels().map(f => {
        const s = siens(f.id).filter(p => p.bande !== 'ecarte'), deja = s.some(p => p.bande === b), src = vig(f);
        const ou = deja ? (f.type === 'video' ? 'autre séquence' : 'déjà ici') : [...new Set(s.map(p => nomDest(p.bande)))].join(', ') || 'pas utilisé';
        return '<button data-f="' + f.id + '"' + (deja && f.type === 'photo' ? ' disabled' : '') + '>' + (src ? '<img src="' + src + '" alt="">' : '<span>▶</span>') + '<small>' + (f.type === 'video' ? '▶ ' : '') + E(ou) + '</small></button>';
      }).join('') + '</div><p><button class="b" data-w="fichiers">Depuis cet appareil…</button> <button class="b" data-w="annuler">Fermer</button></p>');
    w.addEventListener('click', e => {
      if(e.target.closest('[data-w="fichiers"]')){ w.remove(); return entree.click(); }
      if(e.target.closest('[data-w]')) return w.remove();
      const t = e.target.closest('[data-f]'); if(!t || t.disabled) return;
      const f = fich(t.dataset.f); w.remove();
      if(f.type === 'video') return couper(f.id, b, siens(f.id).find(p => p.bande === b && p.propose) || null);
      basculer(f.id, b); C.rendre();
    });
  }
  /* ---------- couper une vidéo : une ou plusieurs séquences ---------- */
  const RATIO = b => b === 'carrousel' || b === 'post' ? 4 / 5 : 9 / 16;
  const zoomDe = p => ({ zoom:p.zoom || '', x:p.zoom_x == null ? .5 : Number(p.zoom_x), y:p.zoom_y == null ? .5 : Number(p.zoom_y), force:Number(p.zoom_force) || 1.5 });
  const sequences = (fid, b) => (V().passages || []).filter(p => p.fichier_id === fid && p.bande === b && p.debut_s != null).sort((x, y) => x.debut_s - y.debut_s);
  function couper(fid, b, p, sansDrive){
    const f = fich(fid), loc = local(f);
    if(!loc && !sansDrive) return depuisDrive([f], () => couper(fid, b, p), () => couper(fid, b, p, true),
      sequences(fid, b).length ? null : { texte:'L’ajouter sans couper', faire:() => { basculer(fid, b); C.rendre(); } });
    if(!loc){
      const w = fenetre('<p><b>' + E(f.nom) + '</b></p><p class="doux">Pour la couper, la vidéo doit être sur cet appareil.</p><p><button class="b n" data-w="fichiers">Choisir la vidéo…</button> ' + (sequences(fid, b).length ? '' : '<button class="b" data-w="telle">L’ajouter sans couper</button> ') + '<button class="b" data-w="annuler">Annuler</button></p>');
      w.addEventListener('click', e => { const t = e.target.closest('[data-w]'); if(!t) return; w.remove();
        if(t.dataset.w === 'fichiers') entree.click(); if(t.dataset.w === 'telle'){ basculer(fid, b); C.rendre(); } });
      return;
    }
    const gardes = sequences(fid, b).filter(x => !x.propose);
    ComCouper.ouvrir({ titre:'Couper et zoomer · ' + nomDest(b), type:'video', url:loc.url, ratio:RATIO(b), depart:p && !p.propose ? Number(p.debut_s) : 0,
      morceaux:gardes.map(x => ({ debut:Number(x.debut_s), fin:Number(x.fin_s), ...zoomDe(x) })),
      // le morceau coupé, on passe tout de suite au montage de cette publication
      suite:'Terminé : voir le montage →',
      terminer:liste => C.faire('decoupe', { fichier:fid, dest:b, morceaux:liste }).then(() => { if(V() && elements(b).length) return monter(b); }) });
  }
  async function zoomerPhoto(p){
    const f = fich(p.fichier_id); let grande = null;
    try { C.toast('Je charge la photo…'); grande = (await chargerGrandes([f.id]))[f.id]; } catch(e){ return C.toast(e.message); }
    ComCouper.ouvrir({ titre:'Zoomer · ' + nomDest(p.bande), type:'photo', src:grande || vig(f), ratio:RATIO(p.bande), morceaux:[zoomDe(p)],
      terminer:liste => C.faire('zoom', { passage:p.id, ...liste[0] }) });
  }
  function geste(a, id){
    const p = (V().passages || []).find(y => y.id === id); if(!p) return;
    if(a === 'oter') return C.faire('trier', { fichier:p.fichier_id, dest:p.bande, passage:p.id, mode:'moins' });
    if(a === 'couper') return couper(p.fichier_id, p.bande, p);
    if(a === 'zoom') return zoomerPhoto(p);
    const ids = elements(p.bande).map(y => y.id), i = ids.indexOf(id), j = i + (a === 'avant' ? -1 : 1);
    if(i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    C.faire('passage_ordre', { passages:ids });
  }

  /* ---------- gestes du récapitulatif ---------- */
  document.addEventListener('click', e => {
    if(!C || !V() || tri || e.target.closest('.mFen')) return;
    const bas = e.target.closest('[data-bascule]');
    if(bas){ basculer(bas.dataset.f, bas.dataset.bascule); return C.rendre(); }
    const voir = e.target.closest('[data-voir]');
    if(voir) return ouvrirTri(voir.dataset.voir);
    const el = e.target.closest('[data-el]');
    if(el) return geste(el.dataset.el, el.dataset.v);
    const b = e.target.closest('[data-tx]');
    if(!b){
      const p = e.target.closest('[data-pas]');
      if(p){ const x = (V().passages || []).find(y => y.id === p.dataset.pas); if(x) ouvrirTri(x.fichier_id); }
      return;
    }
    const a = b.dataset.tx, v = b.dataset.b;
    if(a === 'trier') return ouvrirTri();
    if(a === 'plus') return ajouterA(v);
    if(a === 'ajouter') return entree.click();
    if(a === 'ligne'){ ouverte = ouverte === v ? null : v; return C.rendre(); }
    if(a === 'monter') return monter(v);
    if(a === 'monter45') return monter(v, false, '4:5');
    if(a === 'photos') return avantDeTelecharger(v);
  });
  document.addEventListener('change', e => {
    if(!C || !V() || tri) return;
    if(e.target.dataset.numero !== undefined) return C.faire('tuto_numero', { numero:e.target.value });
    const d = e.target.dataset, b = d.son || d.vocal || d.debut || d.cartons; if(!b) return;
    const s = Object.assign({}, sonDe(b));
    if(d.son) s.source = e.target.value;
    if(d.vocal) s.vocal_id = e.target.value || null;
    if(d.debut) s.vocal_debut_s = +e.target.value;
    if(d.cartons) s.cartons = e.target.value;
    C.faire('son', { bande:b, source:s.source, vocal:s.vocal_id, debut:s.vocal_debut_s, cartons:s.cartons });
  });
  /* glisser, pour les exceptions : changer l'ordre, ou passer d'une publication à une autre */
  document.addEventListener('dragstart', e => {
    const t = e.target.closest && e.target.closest('[data-pas]');
    porte = t ? t.dataset.pas : null;
    if(porte && e.dataTransfer) e.dataTransfer.setData('text/plain', 'x');
  });
  document.addEventListener('dragover', e => { if(porte && e.target.closest && e.target.closest('[data-piste]')) e.preventDefault(); });
  document.addEventListener('drop', e => {
    const z_ = e.target.closest && e.target.closest('[data-piste]'); if(!porte || !z_ || !C || !V()) return;
    e.preventDefault();
    const b = z_.dataset.piste, p = (V().passages || []).find(y => y.id === porte); porte = null;
    if(!p) return;
    if(p.bande !== b){
      if(!CHOIX.includes(b)) return;
      C.faire('trier', Object.assign({ fichier:p.fichier_id, dest:b }, p.debut_s != null ? { debut:Number(p.debut_s), fin:Number(p.fin_s) } : {}));
      return C.faire('trier', { fichier:p.fichier_id, dest:p.bande, passage:p.id, mode:'moins' });
    }
    const ids = elements(b).map(y => y.id).filter(i => i !== p.id), sur = e.target.closest('[data-pas]');
    const j = sur ? ids.indexOf(sur.dataset.pas) : -1;
    ids.splice(j < 0 ? ids.length : j, 0, p.id); C.faire('passage_ordre', { passages:ids });
  });

  const style = document.createElement('style');
  style.textContent = [
    '.tri{position:fixed;inset:0;background:#fff;z-index:350;display:flex;flex-direction:column;padding:14px 22px;overflow:auto}',
    '.triTete{display:flex;gap:10px;align-items:center}.triTete>b{font-size:20px;font-weight:900;margin-right:6px}.triTete [data-z="rang"]{flex:1}',
    '.triCorps{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:26px;margin-top:12px;align-items:start}',
    '.triImage{display:flex;flex-direction:column;align-items:center;gap:8px}.triToile{display:block;max-width:100%;max-height:58vh;background:#e7e5e4;border-radius:10px;min-width:220px}',
    '.triImage [data-z="video"]{width:100%;max-width:900px}.lecture,.marques{display:flex;gap:10px;align-items:center;margin:4px 0}.lecture input{flex:1;accent-color:#111}',
    '.passage{display:inline-flex;border:1.5px solid #111;border-radius:99px;margin:3px 6px 3px 0;overflow:hidden;font-size:13px}.passage button{padding:4px 10px}.passage.on{background:#111;color:#fff}.passage.on button{color:#fff}',
    '.triChoix h2{margin:4px 0 8px}',
    '.dest{display:grid;grid-template-columns:30px 90px 1fr 18px;gap:8px;align-items:center;width:100%;text-align:left;padding:7px 10px;border-radius:10px;margin-bottom:3px}.dest:hover{background:#f5f5f4}.dest.on{background:#111;color:#fff}.dest small{font-size:12px;opacity:.7}.dest i{font-style:normal;font-weight:800}',
    'kbd{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:1.5px solid currentColor;border-radius:6px;font:800 13px Inter,sans-serif}',
    '.chips{display:flex;flex-wrap:wrap;gap:3px}.regle{display:flex;gap:10px;align-items:center;font-weight:700;font-size:14px}.regle input{flex:1;accent-color:#111}.regle b{width:24px;text-align:right}',
    '.triBande{display:flex;gap:6px;overflow-x:auto;padding:10px 0 4px;margin-top:auto}',
    '.mini{position:relative;flex:none;width:92px;height:68px;border-radius:6px;overflow:hidden;background:#d6d3d1;border:3px solid transparent;padding:0}.mini.on{border-color:#111}.mini img{width:100%;height:100%;object-fit:cover}.mini.hors img{opacity:.3}.mini em{position:absolute;left:3px;bottom:3px;background:#111;color:#fff;font:800 11px Inter,sans-serif;border-radius:4px;padding:0 5px}',
    '.triComptes{font-size:13px;color:#57534e;margin:2px 0}',
    '.point{display:inline-block;width:9px;height:9px;border-radius:50%;background:#111;border:2px solid #fff;box-shadow:0 0 0 1px #111;vertical-align:middle}.mini .point,.pas .point{position:absolute;right:4px;top:4px}',
    '.barre{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.barre .fin{margin-left:auto;display:flex;gap:14px;align-items:center}.general{font-weight:700}',
    '.reg{font-size:13px;border-bottom:1px solid transparent;text-align:left;padding:2px 0}.reg:hover{border-bottom-color:#111}.reg.propre{font-weight:800}',
    '.pub{display:grid;grid-template-columns:170px minmax(0,1fr) 190px 160px;gap:14px;align-items:center;border-top:1px solid #111;padding:10px 0}',
    '.pub .nom{text-align:left}.pub .nom b{display:block;text-transform:uppercase}.pub .nom small{display:block;color:#57534e}.pub .compte{font-size:13px;color:#57534e}',
    '.pub .detail{grid-column:2/-1}.pub .reprise{grid-column:2/-1}',
    '.piste{display:flex;gap:6px;flex-wrap:wrap;min-height:58px;align-items:flex-start}',
    '.pas{position:relative;width:104px;cursor:grab}.pas .im,.mont .im{display:flex;align-items:center;justify-content:center;background:#d6d3d1;border-radius:6px;overflow:hidden;color:#57534e}.pas .im{height:70px}.pas img,.mont img{width:100%;height:100%;object-fit:cover}.pas .duree{position:absolute;right:4px;top:50px;background:#111;color:#fff;border-radius:5px;padding:0 5px;font-size:11px;font-weight:700}',
    '.pub.hors .pas{opacity:.45}.mont{width:128px}.mont .im{height:90px}.mont small{display:block;font-size:11px;color:#57534e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.son{background:#f5f5f4;border-radius:10px;padding:10px 12px;margin-top:6px;max-width:520px;font-size:14px}.son label{display:block;margin:3px 0}',
    '.son select,.son input[type=number],.detail input[data-numero]{border:0;border-bottom:1px solid #111;background:transparent;font:inherit}.son input[type=number],.detail input[data-numero]{width:80px}.son textarea{width:100%;border:0;border-bottom:1px solid #111;background:transparent;font:inherit;resize:vertical}',
    '.vocal{font-size:14px;margin:3px 0}',
    '.mFen .mBoite.large{width:min(600px,100%)}',
    '.deja{display:block;font:500 10px Inter,sans-serif;color:#8a5a12;line-height:1.2;text-align:left}.sous6{min-height:13px}',
    '.titre6{font-size:15px;font-weight:900;margin:14px 0 8px}.titre6 small{font-weight:500;color:#57534e;margin-left:8px;text-transform:none;letter-spacing:0;font-size:13px}',
    '.grille6{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:10px}',
    '.carte6 .voir{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100px;border:0;padding:0;border-radius:8px;overflow:hidden;background:#d6d3d1;cursor:zoom-in}.carte6 .voir img{width:100%;height:100%;object-fit:cover}.carte6 .voir em{position:absolute;right:4px;bottom:4px;background:#111;color:#fff;font:700 11px Inter,sans-serif;border-radius:5px;padding:0 5px}.carte6.rien .voir img{opacity:.4}',
    '.cases{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}.cases button{flex:1 0 auto;border:1px solid #111;background:#fff;border-radius:99px;font:600 12px Inter,sans-serif;padding:2px 7px;cursor:pointer}.cases button.on{background:#111;color:#fff}',
    '.seqs{display:flex;flex-wrap:wrap;gap:4px;align-items:center;font-size:13px}',
    '.triChoix h2 small{font-weight:500;text-transform:none;letter-spacing:0}',
    '.outils{display:flex;gap:2px;margin-top:2px}.outils button{flex:1;border:0;background:#f5f5f4;font-size:15px;line-height:24px;padding:0;cursor:pointer}.outils button:hover{background:#111;color:#fff}.outils button:disabled{opacity:.25;cursor:default;background:#f5f5f4;color:#111}',
    '.plus{width:70px;height:70px;border:1.5px dashed #111;border-radius:6px;background:#fff;font-size:24px;line-height:1;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center}.plus small{font-size:11px}',
    '.choisir{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;max-height:46vh;overflow:auto}.choisir button{border:0;background:none;padding:0;cursor:pointer;text-align:left}.choisir button:disabled{opacity:.35;cursor:default}.choisir img,.choisir span{display:flex;align-items:center;justify-content:center;width:100%;height:68px;object-fit:cover;border-radius:6px;background:#d6d3d1}.choisir small{display:block;font-size:11px}',
    '.mVideo{width:100%;max-height:36vh;background:#000;border-radius:8px}',
    // tout tient sur l’écran : l’image prend la place qui reste, la bande de vignettes reste visible
    '@media(min-width:901px){.triCorps{flex:1;min-height:0;grid-template-rows:minmax(0,1fr);align-items:stretch}.triImage,.triChoix{min-height:0;overflow:auto}',
    '.triToile{max-height:calc(100vh - 225px)}.triImage:has(.lecture) .triToile{max-height:calc(100vh - 340px)}.triBande{flex:none}}',
    '@media(min-width:901px) and (max-height:760px){.tri{padding-top:8px;padding-bottom:6px}.triCorps{margin-top:6px}.dest{padding:2px 8px;margin-bottom:1px}kbd{width:22px;height:22px}.triChoix h2{margin:2px 0 3px}.triBande{padding-top:6px}.mini{width:72px;height:52px}.triComptes{margin:0}.triToile{max-height:calc(100vh - 185px)}.triImage:has(.lecture) .triToile{max-height:calc(100vh - 300px)}.triImage:has(.lecture){gap:2px}.triImage .lecture,.triImage .marques{margin:2px 0}}',
    '@media(max-width:900px){.triCorps{grid-template-columns:1fr}.pub{grid-template-columns:1fr}.pub .detail,.pub .reprise{grid-column:1}.triToile{max-height:44vh}}'
  ].join('');
  document.head.appendChild(style);

  window.ComTri = { html, tuto, publications, ouvrir:ouvrirTri, ouvert:() => !!tri, rafraichir:() => { if(tri) peindre(); }, elements, brancher:contexte => { C = contexte; }, oublier:() => { ouverte = null; etatAjout = ''; grandes.clear(); demandes.clear(); } };
})();
