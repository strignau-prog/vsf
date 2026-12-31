/* Menu de Maurice — une seule définition pour toutes les pages de l'atelier, rangée selon les processus :
   Pilotage · Clients · Chantiers · Communication · Atelier · Formation, puis le prénom.
   Prérequis dans la page : un client Supabase global `sb`.
   Un seul mot est souligné : l'entrée qui contient la page réellement affichée. Les sous-menus s'ouvrent au clic. */
(function(){
  if(document.getElementById('atelierNavCss')) return;
  const police = document.createElement('link');
  police.rel = 'stylesheet';
  police.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@600;700;900&display=swap';
  document.head.appendChild(police);

  const F = "Inter,'Helvetica Neue',Helvetica,Arial,sans-serif";
  const st = document.createElement('style');
  st.id = 'atelierNavCss';
  st.textContent = `
    .app{display:block !important}
    .topbar{top:52px !important}
    @media screen{
      nav.topnav{position:sticky;top:0;z-index:100}
      html nav.topnav{display:flex;flex-wrap:nowrap;align-items:center;gap:0;height:52px;padding:0 clamp(16px,2vw,32px);background:#fff;color:#111;border:0;box-shadow:0 6px 14px -12px rgba(0,0,0,.45);font:700 14px/1.2 ${F};letter-spacing:0;text-transform:none}
      html nav.topnav a.mMarque{flex:none;margin:0 28px 0 0;font:900 17px/1.2 ${F};letter-spacing:-.02em;color:#111;text-decoration:none}
      html nav.topnav .mListe{flex:1;display:flex;align-items:center;gap:clamp(12px,1.8vw,28px);height:100%;min-width:0}
      html nav.topnav .mG{position:relative;display:flex;align-items:center;height:100%}
      html nav.topnav .mT{display:inline-flex;align-items:center;gap:5px;min-height:44px;margin:0;padding:0;background:none;border:0;border-radius:0;box-shadow:none;width:auto;font:700 14px/1.2 ${F};letter-spacing:0;text-transform:none;color:#111;text-decoration:none;white-space:nowrap;cursor:pointer}
      html nav.topnav .mT:hover{color:#555}
      html nav.topnav .mG.on>.mT .mL{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:7px;text-decoration-color:#111}
      html nav.topnav .mChev{font-size:13px;line-height:1;transition:transform .15s}
      html nav.topnav .mG.ouvert>.mT .mChev{transform:rotate(180deg)}
      html nav.topnav .mS{display:none;position:absolute;top:calc(100% - 6px);left:-14px;min-width:220px;padding:6px;background:#fff;border:2px solid #111;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.18);z-index:120}
      html nav.topnav .mG.ouvert>.mS{display:block}
      html nav.topnav .mS a,html nav.topnav .mS button,html nav.topnav .mS .mAvenir{display:block;width:100%;box-sizing:border-box;margin:0;padding:10px 12px;text-align:left;background:none;border:0;border-radius:8px;box-shadow:none;font:700 14px/1.3 ${F};letter-spacing:0;text-transform:none;color:#111;text-decoration:none;white-space:nowrap;cursor:pointer}
      html nav.topnav .mS a:hover,html nav.topnav .mS button:hover{background:#f3f3f3}
      html nav.topnav .mS .mAvenir{color:#a6a6a6;cursor:default}
      html nav.topnav .mAvenir small{margin-left:6px;font-size:11px;font-weight:600}
      html nav.topnav .mUser{margin-left:auto}
      html nav.topnav .mUser>.mS{left:auto;right:-8px}
      html nav.topnav .mToggle{display:none}
      html nav.topnav [hidden]{display:none !important}
      html nav.topnav a:focus-visible,html nav.topnav button:focus-visible{outline:2px solid #111;outline-offset:3px}
    }
    @media screen and (max-width:900px){
      .topbar{position:static !important}
      html nav.topnav .mToggle{display:block;margin:0 0 0 auto;padding:0 4px;min-height:44px;background:none;border:0;font:900 12px/1 ${F};letter-spacing:.08em;text-transform:uppercase;color:#111;cursor:pointer}
      html nav.topnav .mToggle .f,html nav.topnav.navOpen .mToggle .m{display:none}
      html nav.topnav.navOpen .mToggle .f{display:inline}
      html nav.topnav .mListe{display:none;position:absolute;left:0;right:0;top:52px;height:calc(100vh - 52px);height:calc(100dvh - 52px);overflow:auto;box-sizing:border-box;flex-direction:column;align-items:stretch;gap:0;padding:6px 18px 60px;background:#fff}
      html nav.topnav.navOpen .mListe{display:flex}
      html nav.topnav .mG{display:block;height:auto;margin:0}
      html nav.topnav .mT{width:100%;min-height:48px;justify-content:space-between;font-size:17px}
      html nav.topnav .mS{position:static;min-width:0;border:0;box-shadow:none;padding:0 0 6px 16px}
      html nav.topnav .mS a,html nav.topnav .mS button,html nav.topnav .mS .mAvenir{font-size:15px;white-space:normal}
      html nav.topnav .mUser{margin-left:0}
    }
    @media print{ nav.topnav .mS, nav.topnav .mToggle{display:none !important} }`;
  document.head.appendChild(st);

  // Un clic sur un titre ouvre son sous-menu (et ferme les autres) ; un clic ailleurs ou Échap ferme tout.
  function fermer(sauf){
    document.querySelectorAll('nav.topnav .mG.ouvert').forEach(g => {
      if(g === sauf) return;
      g.classList.remove('ouvert'); g.querySelector('button.mT').setAttribute('aria-expanded','false');
    });
  }
  document.addEventListener('click', e => {
    const el = e.target && e.target.closest ? e.target : null;
    const titre = el && el.closest('nav.topnav .mG > button.mT');
    const groupe = titre ? titre.parentElement : null;
    fermer(groupe);
    if(groupe) titre.setAttribute('aria-expanded', String(groupe.classList.toggle('ouvert')));
    const bouton = el && el.closest('nav.topnav .mToggle');
    if(bouton) bouton.setAttribute('aria-expanded', String(bouton.closest('nav.topnav').classList.toggle('navOpen')));
  }, true);
  document.addEventListener('keydown', e => { if(e.key === 'Escape') fermer(null); });
})();

// Quelle entrée contient la page ouverte ? On regarde le nom de la page ; opts.actif ne sert que de secours.
function navAtelierActif(opts){
  const page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  if(page === 'atelier-compte'){
    const onglet = (typeof state !== 'undefined' && state && state.tab) || new URLSearchParams(location.search).get('tab');
    return (onglet === 'equipe' || onglet === 'temps') ? 'atelier' : '';
  }
  if(page === 'dossier-presentation') return '';   // ancienne version : elle n'est dans aucune entrée
  const parPage = {
    'strategie-atelier':'pilotage', 'calendrier':'pilotage', 'prospection':'clients',
    'client-projet':'chantiers', 'devis-client':'chantiers', 'devis-interne':'chantiers', 'dossier-presentation-v2':'chantiers', 'poncifs-optimisation':'chantiers',
    'communication':'communication', 'realisations-atelier':'communication', 'stock-atelier':'atelier', 'constructeur-test':'formation', 'constructeur':'formation'
  };
  const secours = { kanban:'chantiers', strategie:'pilotage', prospection:'clients', realisations:'communication', formation:'formation' };
  return parPage[page] || secours[opts.actif] || '';
}

// opts.base : chemin vers le dossier atelier quand la page est ailleurs ; opts.formation : adresse de « Formation » quand on y est déjà.
function navAtelierHtml(estId, opts){
  opts = opts || {};
  const b = opts.base || '';
  const racine = b ? '' : '../';   // les pages du site (connexion, constructeur, admin) sont un dossier au-dessus
  window.navAtelierBase = b;
  const u = (page)=> b+page+'?est='+encodeURIComponent(estId);
  const actif = navAtelierActif(opts);
  const on = (cle)=> actif === cle ? ' on' : '';
  const chev = '<span class="mChev" aria-hidden="true">⌄</span>';
  const lien = (texte, href, plus)=> `<a href="${href}"${plus||''}>${texte}</a>`;
  const dehors = ' target="_blank" rel="noopener"';
  const bientot = (texte)=> `<span class="mAvenir" aria-disabled="true">${texte}<small>à venir</small></span>`;
  const groupe = (cle, titre, contenu)=> `
      <div class="mG${on(cle)}"><button type="button" class="mT" aria-expanded="false"><span class="mL">${titre}</span>${chev}</button>
        <div class="mS">${contenu}</div></div>`;
  setTimeout(navAtelierDroits, 0);
  return `
    <a class="mMarque" href="${u('atelier-compte.html')}">Maurice</a>
    <button type="button" class="mToggle" aria-expanded="false"><span class="m">Menu</span><span class="f">Fermer</span></button>
    <div class="mListe">${
      groupe('pilotage', 'Pilotage',
        lien('Stratégie atelier', u('strategie-atelier.html')) + lien('Calendrier', b+'calendrier.html', ' class="navCal" hidden') + bientot('Diagnostic') + bientot('Preuves EPV'))}${
      groupe('clients', 'Clients',
        lien('Prospection', b+'prospection.html') +
        lien('Propositions ↗', 'https://propositions.etsgesret.fr/admin', dehors) +
        lien('Estimation en ligne ↗', 'https://estimation.etsgesret.fr', dehors))}${
      groupe('chantiers', 'Chantiers',
        lien('Kanban des chantiers', u('client-projet.html')) +
        lien('Formulaire client', u('devis-client.html')) +
        lien('Devis', u('devis-interne.html')) +
        lien('Présentations PDF', b+'dossier-presentation-v2.html', ' class="navPres" hidden') +
        lien('Poncifs', u('poncifs-optimisation.html')) +
        bientot('BAT'))}${
      groupe('communication', 'Communication',
        lien('Publications', b+'communication.html', ' class="navPubli" hidden') +
        lien('Tutos', b+'communication.html?page=tutos', ' class="navPubli" hidden') +
        '<span class="mAvenir navPubliAvenir" aria-disabled="true">Publications<small>à venir</small></span>' +
        lien('Réalisations', u('realisations-atelier.html')))}${
      groupe('atelier', 'Atelier',
        lien('Stock et commandes', u('stock-atelier.html')) +
        lien('Équipe et rôles', u('atelier-compte.html')+'&tab=equipe') +
        lien('Temps de travail', u('atelier-compte.html')+'&tab=temps'))}
      <div class="mG mFormation${on('formation')}"${opts.formation ? '' : ' hidden'}><a class="mT" href="${opts.formation || racine+'constructeur.html'}"><span class="mL">Formation</span></a></div>
      <div class="mG mUser"><button type="button" class="mT" aria-expanded="false"><span class="mL mPrenom">Mon compte</span>${chev}</button>
        <div class="mS">
          ${lien('Mon compte', racine+'connexion.html')}
          ${lien('Site collectif ↗', b+'federation-accueil.html')}
          ${lien('Admin', racine+'admin-v2.html', ' class="mAdmin" hidden')}
          <button type="button" onclick="navAtelierDeconnexion()">Déconnexion</button>
        </div></div>
    </div>`;
}

/* Ce qui dépend de la personne, lu en base (jamais d'adresse e-mail dans le code) :
   - « Présentations PDF » : comptes autorisés (table dossiers_droits) ;
   - « Formation » : le maître artisan du métier et le super administrateur ;
   - « Admin » : le super administrateur ;
   - le prénom.
   Ces affichages ne donnent aucun droit : chaque page garde ses propres contrôles. */
let navAtelierLecture = null;
function navAtelierLire(){
  if(!navAtelierLecture) navAtelierLecture = (async () => {
    const infos = { tableau:false, pdf:false, formation:false, admin:false, prenom:'' };
    const { data:{ session } } = await sb.auth.getSession(); if(!session) return infos;
    const moi = session.user.id;
    const essayer = async (f) => { try{ await f(); }catch(e){ console.error(e); } };
    await Promise.all([
      essayer(async () => { const d = await sb.from('dossiers_droits').select('user_id').eq('user_id', moi).limit(1); infos.pdf = !!(d.data && d.data.length); }),
      essayer(async () => { const s = await sb.rpc('vsf_est_super_admin'); infos.admin = s.data === true; }),
      // La base ne renvoie les réglages du tableau de bord qu'à ceux qui ont le droit de le lire.
      essayer(async () => { const t = await sb.from('tdb_reglages').select('establishment_id').limit(1); infos.tableau = !!(t.data && t.data.length); }),
      essayer(async () => {
        const p = await sb.from('vsf_form_parcours').select('id').eq('code', 'peintre-en-lettres-test').limit(1);
        if(!p.data || !p.data.length) return;
        const r = await sb.rpc('vsf_form_role_arbre', { p_parcours: p.data[0].id });
        infos.formation = r.data === 'ambassadeur';
      }),
      essayer(async () => {
        const v = await sb.from('vsf_personnes').select('prenom').eq('user_id', moi).limit(1);
        infos.prenom = String((v.data && v.data[0] && v.data[0].prenom) || '').trim();
        if(infos.prenom) return;
        const m = await sb.from('federation_members').select('prenom').eq('user_id', moi).limit(1);
        infos.prenom = String((m.data && m.data[0] && m.data[0].prenom) || '').trim();
      })
    ]);
    if(infos.admin) infos.formation = true;
    return infos;
  })();
  return navAtelierLecture;
}
async function navAtelierDroits(){
  try{
    const infos = await navAtelierLire();
    const montrer = (sel, oui) => { if(oui) document.querySelectorAll('nav.topnav '+sel).forEach(el => { el.hidden = false; }); };
    montrer('.navPres', infos.pdf);
    montrer('.mFormation', infos.formation);
    montrer('.mAdmin', infos.admin);
    // Publications : ouvert au super administrateur et au maître artisan pendant l'essai ; les autres comptes voient « à venir ».
    const publications = infos.admin || infos.tableau;
    montrer('.navPubli', publications);
    if(publications) document.querySelectorAll('nav.topnav .navPubliAvenir').forEach(el => { el.hidden = true; });
    // Maître artisan et super administrateur : « Maurice » ouvre le tableau de bord. Pour les autres comptes, rien ne change.
    montrer('.navCal', infos.tableau);
    if(infos.tableau) document.querySelectorAll('nav.topnav a.mMarque').forEach(el => { el.setAttribute('href', (window.navAtelierBase || '') + 'tableau-de-bord.html'); });
    if(infos.prenom) document.querySelectorAll('nav.topnav .mPrenom').forEach(el => { el.textContent = infos.prenom; });
  }catch(e){ console.error(e); }
}

async function navAtelierDeconnexion(){
  try{ await sb.auth.signOut(); }catch(e){ console.error(e); }
  const b = window.navAtelierBase || '';
  const page = location.pathname.split('/').pop() + location.search;
  window.location.href = b + 'connexion-dossier.html' + (!b && /^[A-Za-z0-9_\-]+\.html(\?[^#]*)?$/.test(page) ? '?suite=' + encodeURIComponent(page) : '');
}
