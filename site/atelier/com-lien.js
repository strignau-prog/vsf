/* Le lien de dépôt d'un chantier : la même petite fenêtre depuis le Kanban, la page Communication et la fiche réalisation.
   comLien.ouvrir({ est, projet | dossier | realisation | nom + ville, apres }). La page doit avoir un client Supabase global `sb`.
   Pendant l'essai, les boutons ne se montrent qu'à l'administrateur. */
(function(){
  const URL_F = 'https://uuuigousvpijskbdhcal.supabase.co/functions/v1/com-drive', APIKEY = 'sb_publishable__YuNj5XCo5YF8lwhwTu5OQ_RDM1Eesp';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = '.comBtn{display:none}body.comChef .comBtn{display:inline-flex !important;align-items:center;gap:6px;border:1px solid #cfcdc7;border-radius:99px;background:#fff;color:#111;font:600 12px Inter,system-ui,sans-serif;padding:4px 10px;margin-top:6px;cursor:pointer}.comBtn svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.comVoile{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:400;display:flex;align-items:center;justify-content:center;padding:16px}.comFen{width:min(360px,100%);background:#fff;color:#111;border-radius:16px;padding:18px;font:15px/1.4 Inter,system-ui,sans-serif}#comQr{text-align:center}#comQr svg{width:170px;height:170px}#comQr small{display:block;color:#66625c;font-size:12px;margin-bottom:10px}.comFen{max-height:calc(100vh - 32px);overflow:auto}.comFen h3{margin:0;font-size:18px;overflow-wrap:anywhere;font-family:inherit}.comFen p{margin:4px 0 12px;color:#66625c;font-size:13px}' +
    '.comFen .a{display:block;width:100%;text-align:left;border:0;border-radius:10px;background:#f5f5f4;color:#111;font:700 15px Inter,system-ui,sans-serif;padding:13px 14px;margin-bottom:8px;cursor:pointer;text-decoration:none}.comFen .a.j{background:#111;color:#fff}.comFen .p{border:0;background:none;color:#111;text-decoration:underline;font:13px Inter,system-ui,sans-serif;cursor:pointer;padding:6px 0;margin-right:16px}.comFen .ko{color:#b3261e;font-weight:700}.comFen input{width:100%;border:0;border-bottom:1px solid #111;font:13px Inter,system-ui,sans-serif;padding:6px 0;margin-bottom:8px}';
  document.head.appendChild(css);

  let fen = null, courant = null;
  async function appel(plus){
    const { data:{ session } } = await sb.auth.getSession();
    let r;
    try { r = await fetch(URL_F, { method:'POST', headers:{ Authorization:'Bearer ' + session.access_token, apikey:APIKEY, 'Content-Type':'application/json' }, body:JSON.stringify(Object.assign({ action:'lien_chantier' }, plus)) }); }
    catch(e){ throw new Error('La fonction « com-drive » ne répond pas.'); }
    const j = await r.json().catch(() => ({}));
    if(!r.ok) throw new Error(j.erreur === 'action inconnue' || j.erreur === 'fiche inconnue' ? 'La fonction « com-drive » n’est pas encore mise à jour.' : j.erreur || 'Erreur ' + r.status);
    return j;
  }
  // sur un ordinateur : un QR code à viser avec le téléphone, dessiné ici (le lien ne part nulle part)
  function qr(adresse){
    const place = () => document.getElementById('comQr');
    const dessiner = () => { if(!place() || !window.qrcode) return; const c = window.qrcode(0, 'M'); c.addData(adresse); c.make();
      place().innerHTML = c.createSvgTag({ cellSize:4, margin:8, scalable:true }) + '<small>Visez avec l’appareil photo du téléphone</small>'; };
    if(window.qrcode) return dessiner();
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
    s.integrity = 'sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k'; s.crossOrigin = 'anonymous';
    s.onload = dessiner; document.head.appendChild(s);
  }
  const corps = q => { const o = Object.assign({}, q); delete o.apres; return o; };
  function montrer(h){ fen.innerHTML = '<div class="comFen">' + h + '<p><button type="button" class="p" data-l="fermer">Fermer</button></p></div>'; }
  function fermer(){ if(fen){ fen.remove(); fen = null; } const q = courant; courant = null; if(q && q.apres) q.apres(); }
  async function ouvrir(q){
    if(fen) fen.remove();
    courant = q; fen = document.createElement('div'); fen.className = 'comVoile'; document.body.appendChild(fen);
    montrer('<h3>Le lien du chantier</h3><p>Un instant : le dossier se prépare…</p>');
    try {
      const j = await appel(corps(q));
      if(courant !== q) return;
      q.url = j.url; q.titre = j.ville ? j.nom + ' · ' + j.ville : j.nom; q.dossier = j.dossier;
      const texte = 'Dépose ici tes photos, tes vidéos et ton vocal pour ' + q.titre + ' :';
      montrer('<h3>' + esc(q.titre) + '</h3><p>Le lien du chantier, toujours le même. On y ajoute des fichiers quand on veut.</p>' +
        (matchMedia('(pointer:fine)').matches ? '<div id="comQr"></div>' : '') +
        '<a class="a j" href="' + esc(j.url) + '" target="_blank" rel="noopener">Déposer moi-même</a>' +
        (navigator.share ? '<button type="button" class="a" data-l="envoyer">' + (matchMedia('(pointer:fine)').matches ? 'Envoyer (WhatsApp, e-mail)' : 'Envoyer (SMS, WhatsApp, e-mail)') + '</button>' : '<a class="a" href="mailto:?subject=' + encodeURIComponent('Dépôt · ' + q.titre) + '&body=' + encodeURIComponent(texte + '\n' + j.url) + '">Envoyer par e-mail</a>') +
        '<button type="button" class="a" data-l="copier">Copier le lien</button><input id="comAdresse" readonly value="' + esc(j.url) + '"><button type="button" class="p" data-l="couper">Couper ce lien</button>');
      qr(j.url);
    } catch(e){ if(courant === q) montrer('<h3>Le lien du chantier</h3><p class="ko">' + esc(e.message) + '</p>'); }
  }
  async function clic(b){
    const a = b.dataset.l, q = courant;
    if(a === 'fermer') return fermer();
    if(a === 'envoyer'){ try { await navigator.share({ title:'Dépôt · ' + q.titre, text:'Dépose ici tes photos, tes vidéos et ton vocal pour ' + q.titre + ' :', url:q.url }); } catch(e){} return; }
    if(a === 'copier'){ const c = document.getElementById('comAdresse'); c.select(); try { await navigator.clipboard.writeText(q.url); } catch(e){ document.execCommand('copy'); } b.textContent = 'Copié'; return; }
    if(a === 'couper'){
      if(b.dataset.sur !== '1'){ b.dataset.sur = '1'; b.textContent = 'Toucher encore : personne ne pourra plus s’en servir'; return; }
      try { await appel(Object.assign({ est:q.est, dossier:q.dossier }, { couper:true })); montrer('<h3>' + esc(q.titre) + '</h3><p>Ce lien est coupé. Un nouveau sera créé au prochain clic sur « Déposer des fichiers ».</p>'); }
      catch(e){ b.textContent = e.message; }
    }
  }
  // en capture : un bouton posé sur une carte du Kanban ne doit pas ouvrir la carte
  document.addEventListener('click', e => {
    const carte = e.target.closest('[data-com-projet]');
    if(carte){ e.preventDefault(); e.stopPropagation(); ouvrir({ est:ESTABLISHMENT_ID, projet:carte.dataset.comProjet }); return; }
    if(!fen || !fen.contains(e.target)) return;
    e.stopPropagation();
    if(e.target === fen) return fermer();
    const b = e.target.closest('[data-l]'); if(b) clic(b);
  }, true);
  window.comLien = { ouvrir };
  (async () => { try { if((await sb.auth.getSession()).data.session && (await sb.rpc('vsf_est_super_admin')).data === true) document.body.classList.add('comChef'); } catch(e){} })();
})();
