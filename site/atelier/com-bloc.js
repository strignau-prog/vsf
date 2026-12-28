/* Le bloc « Communication » d'une fiche réalisation : son dossier Drive, ce qui y est arrivé, le lien de dépôt.
   Visible de l'administrateur seul pendant l'essai. Il se place dans <div id="comBloc" data-r="identifiant de la fiche">. */
(function(){
  const URL_F = 'https://uuuigousvpijskbdhcal.supabase.co/functions/v1/com-drive', APIKEY = 'sb_publishable__YuNj5XCo5YF8lwhwTu5OQ_RDM1Eesp';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const poids = n => n == null ? '' : n >= 1073741824 ? (n / 1073741824).toFixed(1).replace('.', ',') + ' Go' : n >= 1048576 ? Math.round(n / 1048576) + ' Mo' : Math.max(1, Math.round(n / 1024)) + ' Ko';
  const quand = s => s ? new Date(s).toLocaleString('fr-FR', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }) : '';
  const SORTE = { photos:'Photo', videos:'Vidéo', audio:'Audio', montages:'Montage' };
  const I = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICO = { photos:I('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'), videos:I('<path d="M3 6h12v12H3z"/><path d="M15 10l6-3v10l-6-3"/>'),
    audio:I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>'), montages:I('<path d="M4 5h16v14H4z"/><path d="M4 9h16M9 5v4M15 5v4"/>'),
    lien:I('<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'), tour:I('<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v5h-5"/>') };
  const css = document.createElement('style');
  css.textContent = '#comBloc:not(:empty){background:#f5f5f4;border-radius:12px;padding:14px 16px;margin-bottom:16px}#comBloc h3{margin:0 0 10px;font-size:17px}' +
    '#comBloc .cz{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0}#comBloc .cz div{background:#fff;padding:8px 10px;border-radius:8px}#comBloc .cz b{display:block;font-size:22px}#comBloc .cz span{display:flex;gap:6px;align-items:center;font-size:13px;font-weight:700}' +
    '#comBloc svg{width:16px;height:16px;fill:none;stroke:#111;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}#comBloc .cb{display:inline-flex;gap:8px;align-items:center;border:0;border-radius:8px;background:#fff;color:#111;font:700 14px Inter,system-ui,sans-serif;padding:10px 14px;margin:0 6px 6px 0;cursor:pointer}' +
    '#comBloc .cb.j{background:#F5C518}#comBloc .cb:disabled{opacity:.5}#comBloc .cl{border:0;background:none;padding:0;text-decoration:underline;cursor:pointer;font:inherit;font-size:13px}#comBloc .cd{color:#666;font-size:13px}#comBloc .ko{color:#b3261e;font-weight:700}' +
    '#comBloc input{font:inherit;border:0;border-bottom:1px solid #111;background:transparent;padding:8px 2px;width:100%;margin:6px 0}#comBloc table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}#comBloc td{padding:5px 6px;background:#fff;vertical-align:top;overflow-wrap:anywhere}#comBloc tr:nth-child(even) td{background:#fafaf9}#comBloc .tag{font-size:11px;font-weight:700;border-radius:5px;padding:1px 6px;background:#f5f5f4;white-space:nowrap}#comBloc .tag.m{background:#F5C518}';
  document.head.appendChild(css);

  let chef = null, DRIVE_OK = {};
  async function appel(action, id, plus){
    const { data:{ session } } = await sb.auth.getSession();
    let r;
    try { r = await fetch(URL_F, { method:'POST', headers:{ Authorization:'Bearer ' + session.access_token, apikey:APIKEY, 'Content-Type':'application/json' }, body:JSON.stringify(Object.assign({ action, est:state.estId, realisation:id }, plus)) }); }
    catch(e){ throw new Error('La fonction « com-drive » ne répond pas.'); }
    const j = await r.json().catch(() => ({}));
    if(!r.ok) throw new Error(j.erreur === 'action inconnue' ? 'La fonction « com-drive » n’est pas encore mise à jour.' : j.erreur || 'Erreur ' + r.status);
    return j;
  }
  function dessiner(z, id){
    const j = DRIVE_OK[id];
    let h = '<h3>Communication</h3>';
    if(!j){ z.innerHTML = h + '<p class="cd">Un instant…</p>'; return; }
    if(j.erreur){ z.innerHTML = h + '<p class="ko">' + esc(j.erreur) + '</p>'; return; }
    if(!j.connecte){ z.innerHTML = h + '<p>Aucun Drive relié. <a href="communication-essai.html">Relier le Drive</a></p>'; return; }
    const d = j.dossier;
    if(!d){
      z.innerHTML = h + (j.erreur_auto ? '<p class="ko">La création automatique a échoué : ' + esc(j.erreur_auto) + '</p>' : '') +
        '<button type="button" class="cb j" data-com="creer">Créer le dossier</button><span class="cd">ou relier un dossier qui existe :</span>' +
        '<input id="comLien" placeholder="coller le lien du dossier Drive"><button type="button" class="cb" data-com="relier">Relier</button><p class="cd">Rien n’est déplacé ni effacé. Les sous-dossiers manquants sont ajoutés.</p>';
      return;
    }
    const n = d.compte, cz = [['photos', 'Photos', n.photos], ['videos', 'Vidéos', n.videos], ['audio', 'Audio', n.sons], ['montages', 'Montages', n.montages]];
    h += '<p><b>' + esc(d.nom) + (d.ville ? ' ' + esc(d.ville) : '') + '</b> · <a href="' + esc(d.lien) + '" target="_blank" rel="noopener">Ouvrir dans Drive</a>' + (d.id ? ' · <a href="communication.html?est=' + encodeURIComponent(state.estId) + '&d=' + d.id + '">Ouvrir le suivi</a>' : '') + '</p>' +
      '<div class="cz">' + cz.map(c => '<div><span>' + ICO[c[0]] + c[1] + '</span><b>' + c[2] + '</b></div>').join('') + '</div>' +
      '<button type="button" class="cb j" data-com="lien">' + ICO.lien + 'Créer le lien de dépôt</button><button type="button" class="cb" data-com="rafraichir">' + ICO.tour + 'Rafraîchir</button>' +
      '<span class="cd">' + (d.relu_le ? 'Vu le ' + esc(quand(d.relu_le)) : '') + '</span>';
    if(j.url) h += '<p><input id="comUrl" readonly value="' + esc(j.url) + '"><button type="button" class="cb" data-com="copier">Copier</button><a class="cb" style="text-decoration:none" href="mailto:?subject=' + encodeURIComponent('Dépôt · ' + d.nom) + '&body=' + encodeURIComponent('Dépose ici tes photos, vidéos et ton vocal :\n' + j.url) + '">M’envoyer par e-mail</a></p><p class="cd">Ce lien remplace le précédent. Valable 14 jours.</p>';
    else if(d.jusqu) h += '<p class="cd">Un lien est ouvert jusqu’au ' + esc(quand(d.jusqu)) + '. <button type="button" class="cl" data-com="couper">Le couper</button></p>';
    if(d.fichiers.length) h += '<table>' + d.fichiers.map(f => '<tr><td>' + esc(f.nom) + '</td><td>' + esc(SORTE[f.rangement] || '') + '</td><td>' + esc(poids(f.taille)) + '</td><td>' + esc(quand(f.depose_le)) + '</td><td><span class="tag' + (f.ajoute_main ? ' m' : '') + '">' + (f.ajoute_main ? 'ajouté dans Drive' : 'déposé') + '</span></td></tr>').join('') + '</table>';
    z.innerHTML = h;
  }
  const bloc = id => { const z = document.getElementById('comBloc'); return z && z.dataset.r === id ? z : null; };
  async function charger(id, action, plus){
    try { DRIVE_OK[id] = await appel(action || 'fiche', id, plus); }
    catch(e){ DRIVE_OK[id] = action && action !== 'fiche' && DRIVE_OK[id] && !DRIVE_OK[id].erreur ? DRIVE_OK[id] : { erreur:e.message }; if(action && action !== 'fiche') boiteErreur(e.message); }
    const z = bloc(id); if(z) dessiner(z, id);
  }
  function boiteErreur(m){ if(typeof toast === 'function') toast(m); else alert(m); }
  async function remplir(){
    const z = document.getElementById('comBloc');
    if(!z || z.dataset.fait || !z.dataset.r) return;
    z.dataset.fait = '1';
    if(chef === null){ chef = sb.rpc('vsf_est_super_admin').then(r => r.data === true); }
    if(!(await chef)) return;
    const id = z.dataset.r, deja = !!DRIVE_OK[id];
    dessiner(z, id);
    if(!deja) charger(id);
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('#comBloc [data-com]'); if(!b) return;
    const z = document.getElementById('comBloc'), id = z.dataset.r, a = b.dataset.com;
    if(a === 'copier'){ const c = document.getElementById('comUrl'); c.select(); try { await navigator.clipboard.writeText(c.value); b.textContent = 'Copié'; } catch(x){ document.execCommand('copy'); } return; }
    const plus = {};
    if(a === 'relier'){ plus.lien = document.getElementById('comLien').value.trim(); if(!plus.lien){ document.getElementById('comLien').focus(); return; } }
    b.disabled = true;
    if(a === 'lien' || a === 'couper'){
      try { const r = await appel(a, id, plus); if(a === 'lien') DRIVE_OK[id] = Object.assign({}, DRIVE_OK[id], { url:r.url }); else { DRIVE_OK[id].url = null; DRIVE_OK[id].dossier.jusqu = null; } } catch(x){ boiteErreur(x.message); }
      const y = bloc(id); if(y) dessiner(y, id); return;
    }
    await charger(id, a, plus);
    b.disabled = false;
  });
  new MutationObserver(remplir).observe(document.documentElement, { childList:true, subtree:true });
  remplir();
})();
