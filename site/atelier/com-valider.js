/* Maurice · Communication : l'écran du maître artisan, pensé pour le téléphone.
   Sur son accueil, une carte « À valider » par chantier ; un seul écran pour tout le chantier ;
   un seul bouton « Tout est bon ». « Corriger » renvoie la seule publication concernée à l'atelier. */
(function(){
  const FONCTION = 'https://uuuigousvpijskbdhcal.supabase.co/functions/v1/com-drive';
  const CLE = 'sb_publishable__YuNj5XCo5YF8lwhwTu5OQ_RDM1Eesp';
  const DIT = { reel:'le réel', insta:'le carrousel', linkedin_maitre:'ton post LinkedIn', carte:'la carte', blog:'le blog' };
  const NOM = { reel:'Réel', insta:'Carrousel', linkedin_maitre:'LinkedIn', carte:'Carte des réalisations', blog:'Blog' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const enListe = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];
  const jours = d => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86400000));
  const jour = s => s ? new Date(s + 'T12:00').toLocaleDateString('fr-FR', { weekday:'short', day:'numeric' }) : '';
  const titreDe = c => c.nom + (c.ville ? ' · ' + c.ville : '');

  async function appel(opt, action, plus){
    const { data:{ session } } = await opt.sb.auth.getSession();
    if(!session) throw new Error('Reconnectez-vous.');
    let r;
    try { r = await fetch(FONCTION, { method:'POST', headers:{ Authorization:'Bearer ' + session.access_token, apikey:CLE, 'Content-Type':'application/json' }, body:JSON.stringify(Object.assign({ action, est:opt.est }, plus)) }); }
    catch(e){ throw new Error('Pas de réseau : réessaie dans un instant.'); }
    const j = await r.json().catch(() => ({}));
    if(!r.ok) throw new Error(j.erreur === 'action inconnue' ? 'La fonction « com-drive » n’est pas encore mise à jour.' : j.erreur || 'Erreur ' + r.status);
    return j;
  }
  function dire(t){ const d = document.createElement('div'); d.className = 'cv-toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 3800); }

  /* ---------- sur son accueil ---------- */
  function carteValider(c){
    const a = c.publis.filter(p => p.etat === 'a_valider');
    return '<div class="cv-carte fond"><p class="cv-sur">À valider</p><h2>' + esc(titreDe(c)) + '</h2><p>' +
      (a.length > 1 ? a.length + ' publications sont prêtes : ' : 'Une publication est prête : ') + esc(enListe(a.map(p => DIT[p.usage]))) +
      '. Tu vois chaque publi comme elle sortira.</p><button class="cv-noir" data-cv="ouvrir" data-d="' + c.id + '">Voir et valider</button></div>';
  }
  function carteDeposer(d){
    const n = jours(d.depuis), depuis = n > 1 ? ', depuis ' + n + ' jours' : '';
    const dit = !d.fichiers && !d.vocal ? 'Il manque tes photos et ton vocal' + depuis + '.' : !d.vocal ? 'Il manque ton vocal' + depuis + '.' : 'Dépôt commencé : il reste à toucher « C’est tout ».';
    return '<div class="cv-carte"><p class="cv-sur">À déposer</p><h2>' + esc(titreDe(d)) + '</h2><p>' + esc(dit) + '</p><button class="cv-blanc" data-cv="deposer" data-d="' + d.id + '">Déposer</button></div>';
  }
  async function accueil(el, opt){
    const j = await appel(opt, 'a_valider');
    // ces cartes sont les siennes : l'administrateur a son tableau de bord
    if(j.moi !== 'maitre'){ el.innerHTML = ''; return; }
    const rien = !j.chantiers.length && !j.depots.length;
    el.innerHTML = '<div class="cv-accueil">' + (opt.titre ? '<h1>Bonjour ' + esc(j.prenoms.maitre || '') + '</h1>' : '') +
      j.chantiers.map(carteValider).join('') + j.depots.map(carteDeposer).join('') + (rien && opt.titre ? '<p class="cv-doux">Rien à faire pour l’instant.</p>' : '') + '</div>';
    el.onclick = async e => {
      const b = e.target.closest('[data-cv]'); if(!b) return;
      if(b.dataset.cv === 'ouvrir') return ouvrir(b.dataset.d, Object.assign({}, opt, { apres:() => accueil(el, opt).catch(x => dire(x.message)) }));
      if(b.dataset.cv === 'deposer'){
        if(opt.deposer) return opt.deposer(b.dataset.d);
        b.disabled = true;
        try { location.href = (await appel(opt, 'lien_depot', { dossier:b.dataset.d })).url; } catch(x){ dire(x.message); b.disabled = false; }
      }
    };
  }

  /* ---------- un seul écran pour tout le chantier ---------- */
  let E = null;   // l'écran ouvert

  const etiquette = (p, prenoms) => p.etat === 'bon' ? '<p class="cv-etat vert">✓ Validé</p>' : p.etat === 'corrige' ? '<p class="cv-etat">Corrigé par toi · ' + esc(prenoms.admin || 'l’atelier') + ' relit</p>' : '';
  const qui = (p, pr) => p.usage === 'linkedin_maitre' ? [pr.maitre || 'Toi', 'LinkedIn'] : p.usage === 'carte' ? ['Carte des réalisations', ''] : p.usage === 'blog' ? ['Blog', ''] : [pr.atelier || 'Atelier', NOM[p.usage]];
  const rond = (p, pr) => p.usage === 'carte' ? '📍' : p.usage === 'blog' ? '✎' : esc((qui(p, pr)[0] || '?').charAt(0).toUpperCase());
  function entete(p, pr){
    const [n, s] = qui(p, pr), quand = jour(p.le);
    return '<i class="cv-rond ' + p.usage + '">' + rond(p, pr) + '</i><span class="cv-qui"><b>' + esc(n) + '</b> <small>' + esc([s, quand].filter(Boolean).join(' · ')) + '</small></span>';
  }
  function apercu(p){
    const im = p.images || [], t = esc(p.contenu);
    if(p.usage === 'reel') return '<div class="cv-reel"><span class="cv-vig">' + (im[0] ? '<img src="' + im[0] + '" alt="">' : '') + '<em>▶</em></span><p class="cv-txt l5">' + t + '</p></div>';
    if(p.usage === 'insta') return (im.length ? '<div class="cv-rail">' + im.slice(0, 4).map(x => '<img src="' + x + '" alt="">').join('') + (im.length > 4 ? '<span>+' + (im.length - 4) + '</span>' : '') + '</div>' : '') + '<p class="cv-txt l3">' + t + '</p>';
    if(p.usage === 'linkedin_maitre') return '<p class="cv-txt l3">' + t + '</p>' + (im[0] ? '<img class="cv-large" src="' + im[0] + '" alt="">' : '');
    if(p.usage === 'blog'){
      const lignes = p.contenu.trim().split('\n'), mots = p.contenu.trim().split(/\s+/).length;
      return '<p class="cv-titre">' + esc(lignes[0]) + '</p><p class="cv-doux">' + mots + ' mots · environ ' + Math.max(1, Math.round(mots / 200)) + ' min de lecture</p>';
    }
    return '<p class="cv-txt l3">' + t + '</p>';
  }
  function carte(p, pr){
    const edite = E.corrige === p.usage;
    return '<div class="cv-pub" data-u="' + p.usage + '"><div class="cv-tete">' + entete(p, pr) + (edite ? '' : '<button class="cv-lien" data-cv="corriger" data-u="' + p.usage + '">Corriger</button>') + '</div>' +
      (edite ? '<textarea id="cvTexte" aria-label="Ton texte">' + esc(E.brouillon) + '</textarea><div class="cv-deux"><button class="cv-noir petit" data-cv="enregistrer">Enregistrer ma correction</button><button class="cv-lien" data-cv="annuler">Annuler</button></div>'
        : '<div class="cv-corps" data-cv="plein" data-u="' + p.usage + '" role="button" tabindex="0" aria-label="Voir en grand">' + apercu(p) + '</div>' + etiquette(p, pr)) + '</div>';
  }
  function dessin(){
    const s = E.el.querySelector('.cv-defile'), haut = s ? s.scrollTop : 0;
    const c = E.c, pr = E.prenoms;
    if(!c){ E.el.innerHTML = '<div class="cv-ecran"><div class="cv-barre"><button data-cv="fermer" aria-label="Retour">‹</button><b>' + (E.erreur ? 'Rien à valider' : 'Chargement…') + '</b><span></span></div><div class="cv-defile"><p class="cv-doux">' + esc(E.erreur || '') + '</p></div></div>'; return; }
    const attente = c.publis.filter(p => p.etat === 'a_valider').length;
    const plein = E.plein && c.publis.find(p => p.usage === E.plein);
    if(plein){
      E.el.innerHTML = '<div class="cv-ecran"><div class="cv-barre"><button data-cv="reduire" aria-label="Retour">‹</button><b>' + esc(NOM[plein.usage]) + '</b><button class="cv-lien" data-cv="corriger" data-u="' + plein.usage + '">Corriger</button></div><div class="cv-defile">' +
        '<div class="cv-tete">' + entete(plein, pr) + '</div>' + (plein.images || []).map(x => '<img class="cv-plein" src="' + x + '" alt="">').join('') +
        (plein.video ? '<p><a class="cv-blanc" href="' + esc(plein.video) + '" target="_blank" rel="noopener">▶ Voir le montage</a></p>' : plein.usage === 'reel' ? '<p class="cv-doux">La vidéo n’est pas encore fabriquée : tu valides ici le texte.</p>' : '') +
        '<p class="cv-tout">' + esc(plein.contenu) + '</p></div></div>';
      return;
    }
    E.el.innerHTML = '<div class="cv-ecran"><div class="cv-barre"><button data-cv="fermer" aria-label="Retour">‹</button><b>' + esc(c.nom) + ' · tout le chantier</b><span class="cv-doux">' + c.publis.length + (c.publis.length > 1 ? ' publis' : ' publi') + '</span></div>' +
      '<div class="cv-defile"><p class="cv-doux">Touche une publi pour la voir en grand.</p>' + c.publis.map(p => carte(p, pr)).join('') + '</div>' +
      '<div class="cv-pied">' + (attente ? '<button class="cv-noir" data-cv="tout"' + (E.corrige || E.envoi ? ' disabled' : '') + '>' + (E.envoi ? 'Envoi…' : 'Tout est bon') + '</button><small>Tu corriges une publi ? Elle repart chez ' + esc(pr.admin || 'l’atelier') + ', qui la relit.</small>'
        : '<p><b>✓ C’est validé, merci.</b></p><button class="cv-blanc" data-cv="fermer">Revenir à l’accueil</button>') + '</div></div>';
    const n = E.el.querySelector('.cv-defile'); if(n) n.scrollTop = haut;
  }
  async function charger(){
    const j = await appel(E.opt, 'a_valider', { dossier:E.id });
    if(!E) return;
    E.prenoms = j.prenoms; E.c = j.chantiers[0] && j.chantiers[0].publis.length ? j.chantiers[0] : null;
    E.erreur = E.c ? '' : 'Ce chantier ne t’a pas été envoyé.';
    dessin();
  }
  function fermer(){
    if(!E) return;
    const apres = E.opt.apres; E.el.remove(); document.body.style.overflow = E.avant; E = null;
    if(apres) apres();
  }
  async function geste(e){
    const b = e.target.closest('[data-cv]'); if(!b || !E) return;
    const a = b.dataset.cv, u = b.dataset.u;
    if(a === 'fermer') return fermer();
    if(a === 'plein'){ E.plein = u; return dessin(); }
    if(a === 'reduire'){ E.plein = null; return dessin(); }
    if(a === 'annuler'){ E.corrige = null; return dessin(); }
    if(a === 'corriger'){
      E.plein = null; E.corrige = u; E.brouillon = E.c.publis.find(p => p.usage === u).contenu; dessin();
      const t = E.el.querySelector('#cvTexte'); t.focus(); t.scrollIntoView({ block:'center' }); return;
    }
    if(E.envoi) return;
    E.envoi = true; b.disabled = true;
    try {
      if(a === 'enregistrer'){
        const contenu = E.el.querySelector('#cvTexte').value.trim();
        E.brouillon = contenu;
        await appel(E.opt, 'corriger_maitre', { dossier:E.id, usage:E.corrige, contenu });
        E.corrige = null; dire('Correction envoyée.');
      } else {
        // on ne valide que ce qui a été affiché
        const vus = {}; E.c.publis.forEach(p => vus[p.usage] = p.contenu);
        dessin();
        await appel(E.opt, 'valider_maitre', { dossier:E.id, vus });
      }
      await charger();
    } catch(x){ dire(x.message); if(a === 'tout') await charger().catch(() => {}); }
    if(E){ E.envoi = false; dessin(); }
  }
  async function ouvrir(id, opt){
    if(E) return;
    const el = document.createElement('div'); document.body.appendChild(el);
    E = { id, opt, el, c:null, prenoms:{}, corrige:null, plein:null, brouillon:'', avant:document.body.style.overflow };
    document.body.style.overflow = 'hidden';
    el.addEventListener('click', geste);
    el.addEventListener('input', e => { if(e.target.id === 'cvTexte') E.brouillon = e.target.value; });
    el.addEventListener('keydown', e => { if(e.key === 'Enter' && e.target.dataset.cv === 'plein') geste(e); });
    dessin();
    try { await charger(); } catch(x){ if(E){ E.erreur = x.message; dessin(); } }
  }

  const style = document.createElement('style');
  style.textContent = [
    '.cv-accueil{max-width:520px;margin:0 auto;padding:8px 20px 4px;text-align:left;color:#111}.cv-accueil h1{font-size:28px;font-weight:900;margin:10px 0 6px}',
    '.cv-carte{border:1.5px solid #e4e1dc;border-radius:16px;padding:16px 18px;margin:14px 0}.cv-carte.fond{background:#f5f4f1;border-color:#f5f4f1}',
    '.cv-carte h2{font-size:19px;font-weight:900;margin:6px 0 8px;text-transform:uppercase}.cv-carte p{margin:0 0 12px;font-size:15px;line-height:1.5}.cv-carte .cv-sur{margin:0;font-size:11.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#6b665e}',
    '.cv-noir,.cv-blanc{font:800 16px Inter,system-ui,sans-serif;border-radius:99px;cursor:pointer;border:1.5px solid #111;padding:13px 24px;text-decoration:none;display:inline-block;text-align:center}',
    '.cv-noir{background:#111;color:#fff;width:100%}.cv-blanc{background:#fff;color:#111;padding:10px 22px;font-size:14.5px}.cv-noir.petit{width:auto;font-size:14px;padding:10px 18px}.cv-noir:disabled{opacity:.4;cursor:default}',
    '.cv-lien{background:none;border:0;padding:6px 0;font:800 14px Inter,system-ui,sans-serif;text-decoration:underline;cursor:pointer;color:#111}',
    '.cv-doux{color:#6b665e;font-size:13.5px;margin:6px 0}',
    '.cv-ecran{position:fixed;inset:0;z-index:600;background:#fff;color:#111;display:flex;flex-direction:column;max-width:520px;margin:0 auto;box-shadow:0 0 0 100vmax rgba(0,0,0,.45);font-family:Inter,system-ui,sans-serif;text-align:left}',
    '.cv-barre{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:8px;align-items:center;padding:10px 16px;border-bottom:1px solid #e4e1dc}.cv-barre>button:first-child{font-size:30px;line-height:1;background:none;border:0;cursor:pointer;color:#111;padding:0}',
    '.cv-barre b{font-size:16px;font-weight:900;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    '.cv-defile{flex:1;min-height:0;overflow-y:auto;padding:4px 16px 16px}',
    '.cv-pub{border:1.5px solid #e4e1dc;border-radius:16px;padding:10px 12px;margin:10px 0}.cv-tete{display:flex;align-items:center;gap:9px;margin-bottom:8px}.cv-qui{flex:1;min-width:0;font-size:14px}.cv-qui small{color:#6b665e;font-size:12.5px;margin-left:4px}',
    '.cv-rond{width:26px;height:26px;border-radius:50%;background:#111;color:#fff;display:inline-flex;align-items:center;justify-content:center;font:800 12px Inter,sans-serif;font-style:normal;flex:none}.cv-rond.linkedin_maitre{background:#8A6A3E}.cv-rond.carte,.cv-rond.blog{background:#f1efeb;color:#111}',
    '.cv-corps{cursor:pointer}.cv-txt{margin:0;font-size:14px;line-height:1.45;white-space:pre-line;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden}.cv-txt.l3{-webkit-line-clamp:3}.cv-txt.l5{-webkit-line-clamp:5}',
    '.cv-reel{display:flex;gap:10px;align-items:flex-start}.cv-vig{position:relative;flex:none;width:66px;height:112px;border-radius:9px;overflow:hidden;background:#3a342d}.cv-vig img{width:100%;height:100%;object-fit:cover}.cv-vig em{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-style:normal;text-shadow:0 1px 4px #000}',
    '.cv-rail{display:flex;gap:5px;margin-bottom:8px;align-items:center}.cv-rail img{width:66px;height:82px;object-fit:cover;border-radius:8px}.cv-rail span{font-weight:800;font-size:13px;color:#6b665e}',
    '.cv-large{display:block;width:100%;height:92px;object-fit:cover;border-radius:9px;margin-top:8px}',
    '.cv-titre{margin:0;font-weight:900;font-size:15.5px;line-height:1.35}',
    '.cv-etat{margin:8px 0 0;font-size:12.5px;font-weight:800;color:#6b665e}.cv-etat.vert{color:#2e7d32}',
    '.cv-pub textarea{width:100%;box-sizing:border-box;min-height:190px;font:16px/1.5 Inter,system-ui,sans-serif;border:1.5px solid #111;border-radius:10px;padding:10px;resize:vertical}.cv-deux{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-top:8px}',
    '.cv-plein{display:block;width:100%;border-radius:10px;margin:0 0 8px}.cv-tout{white-space:pre-line;font-size:16px;line-height:1.55}',
    '.cv-pied{border-top:1px solid #e4e1dc;padding:10px 16px 12px;text-align:center}.cv-pied p{margin:0 0 8px;font-size:13.5px;color:#6b665e}.cv-pied small{display:block;margin-top:7px;font-size:12px;color:#6b665e}',
    '.cv-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:24px;z-index:700;background:#111;color:#fff;border-radius:99px;padding:10px 20px;font:700 14px Inter,system-ui,sans-serif;max-width:90vw;text-align:center}'
  ].join('');
  document.head.appendChild(style);

  window.ComValider = { accueil, ouvrir };
})();
