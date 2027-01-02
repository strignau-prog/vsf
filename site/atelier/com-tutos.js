/* Maurice · Communication › Tutos : la page des tutos (@skolantreuz), à part des réalisations.
   Un tuto s'appuie sur une réalisation (neuve ou de la réserve) : mêmes fichiers, même montage, avec sa case « Tuto ».
   Un même chantier peut donner plusieurs tutos : chacun a son numéro, son thème, ses images, ses textes et ses dates. */
(function(){
  let C = null;   // { state, faire, appel, rendre, toast, esc, images, grille14, etatTexte, texteDe, compteDe, quandEst }
  const S = () => C.state;
  const E = s => C.esc(s);
  const INTEL = ['Opérationnelle', 'Organisationnelle', 'Émotionnelle', 'Collective'];
  const CIBLES = ['Chacun de nous', 'Managers', 'Dirigeants'];
  const liste = () => (S().tutos && S().tutos.tutos) || [];
  const theme = id => ((S().tutos && S().tutos.themes) || []).find(t => t.id === id);
  const cp = (t, c) => t.comptes.find(x => x.compte === c) || {};
  const enLigne = t => cp(t, 'tuto_insta').en_ligne_le && cp(t, 'tuto').en_ligne_le;
  const sorti = t => cp(t, 'tuto_insta').en_ligne_le || cp(t, 'tuto').en_ligne_le;
  const nomDe = t => t.nom.toUpperCase() + (t.annee ? ' ' + t.annee : '');

  /* la prochaine chose à faire sur un tuto, et l'onglet où la faire */
  function aFaire(t){
    const tx = u => t.textes.find(x => x.usage === u), a = cp(t, 'tuto_insta'), b = cp(t, 'tuto');
    if(enLigne(t)) return ['en ligne', 'calendrier'];
    if(!t.theme) return ['choisir le thème', 'theme'];
    if(!t.images) return ['choisir les images', 'visuels'];
    if(!tx('tuto') || !tx('tuto_insta')) return ['écrire les textes', 'textes'];
    if(!tx('tuto').valide || !tx('tuto_insta').valide) return ['textes à valider', 'textes'];
    if(!a.prevu_le || !b.prevu_le) return ['choisir les dates', 'calendrier'];
    if(!(a.programme_le || a.en_ligne_le) || !(b.programme_le || b.en_ligne_le)) return ['à programmer', 'calendrier'];
    return ['à mettre en ligne', 'calendrier'];
  }
  const sorties = () => liste().flatMap(t => t.comptes.filter(c => c.prevu_le || c.en_ligne_le).map(c => ({
    compte:c.compte, le:c.prevu_le || c.en_ligne_le, etat:c.en_ligne_le ? 'publie' : c.programme_le ? 'programme' : 'prevu',
    texte:String(t.numero || '?'), attr:'data-k="ouvrir" data-d="' + t.dossier + '" data-o="calendrier"', titre:'Tuto ' + (t.numero || '') + ' · ' + t.nom })));

  function ligne(t){
    const [quoi, onglet] = aFaire(t), th = theme(t.theme);
    return '<button class="kLigne' + (t.reserve ? ' reserve' : '') + '" data-k="ouvrir" data-d="' + t.dossier + '" data-o="' + onglet + '"><b>Tuto ' + (t.numero || '?') + '</b><span><b>' + E(nomDe(t)) + '</b> <small>' + E(t.ville) + (t.reserve ? ' · réserve' : '') + '</small></span><span class="doux">' + E(th ? th.titre : 'pas encore de thème') + '</span><span class="quoi">' + E(quoi) + '</span></button>';
  }
  const tutosDe = mere => liste().filter(t => t.mere === mere && t.numero).map(t => t.numero).sort((a, b) => a - b);
  function nouveau(){
    const q = (S().kQui || '').toLowerCase(), l = S().tutos.chantiers.filter(d => (d.nom + ' ' + d.ville).toLowerCase().includes(q));
    return l.length ? l.slice(0, 12).map(d => { const n = tutosDe(d.mere);
      return '<button class="kChoix' + (d.reserve ? ' reserve' : '') + '" data-k="creer" data-d="' + d.dossier + '"><b>' + E(d.nom.toUpperCase()) + (d.annee ? ' ' + d.annee : '') + '</b> <small>' + E(d.ville) + (d.reserve ? ' · réserve' : '') + (n.length ? ' · déjà tuto ' + n.join(', ') : '') + '</small></button>'; }).join('') : '<p class="doux">Aucun chantier à ce nom.</p>';
  }
  function html(){
    const T = S().tutos; if(!T) return '<p class="doux">Chargement…</p>';
    const l = liste().slice().sort((a, b) => (a.numero || 1e9) - (b.numero || 1e9)), faits = l.filter(enLigne), ouverts = l.filter(t => !enLigne(t));
    let h = '<div class="tete"><h1>Tutos <span class="doux">· ' + E(S().prenoms.compte_tuto || 'compte du tuto') + '</span></h1><b>Fiers du geste : ' + l.filter(sorti).length + ' / 365</b><button class="b n" data-k="nouveau">+ Nouveau tuto</button></div>';
    if(S().kNouveau) h += '<div class="kNouveau"><p><label>Numéro <input id="kNum" type="number" min="1" max="9999" value="' + T.prochain + '"></label> <label class="grand">Sur quelle réalisation ? <input id="kQui" autocomplete="off" placeholder="chercher un nom ou une ville" value="' + E(S().kQui || '') + '"></label></p><div id="kLibres">' + nouveau() + '</div></div>';
    h += '<h2>À faire</h2>' + (ouverts.length ? ouverts.map(ligne).join('') : '<p class="doux">Rien à faire. « + Nouveau tuto » pour commencer, ou cochez « Tuto » sous une photo d’une réalisation.</p>');
    const s = sorties();
    h += C.grille14('Calendrier des tutos', [
      { nom:'Instagram', sorties:s.filter(x => x.compte === 'tuto_insta') },
      { nom:'LinkedIn', sorties:s.filter(x => x.compte === 'tuto') }
    ]);
    if(faits.length) h += '<details><summary>En ligne (' + faits.length + ')</summary>' + faits.map(ligne).join('') + '</details>';
    return h;
  }

  /* ---------- le volet d'un tuto ---------- */
  const moi = () => liste().find(t => t.dossier === S().tuto);
  // un tuto ajouté par erreur se retire tant qu'il est vide
  const vide = t => t && t.sous && !t.theme && !t.images && !t.textes.length && !t.comptes.some(x => x.prevu_le || x.programme_le || x.en_ligne_le);
  const pris = () => new Set(liste().filter(t => t.dossier !== S().tuto && t.theme).map(t => t.theme));
  function cartes(){
    const q = (S().kCherche || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), p = pris(), mien = S().v.carte.tuto_theme;
    const tous = S().tutos.themes.filter(t => !p.has(t.id) && t.id !== mien && (!S().kIntel || t.intelligence === S().kIntel) && (!S().kCible || t.cibles.includes(S().kCible)) &&
      (t.titre + ' ' + t.idee + ' ' + t.famille).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().includes(q));
    return '<p class="doux">' + tous.length + ' thème' + (tous.length > 1 ? 's' : '') + (tous.length > 12 ? ' · les 12 premiers' : '') + '</p><div class="kThemes">' + tous.slice(0, 12).map(t =>
      '<div class="kCarte"><h5>' + E(t.titre) + '</h5><p class="doux">' + E(t.intelligence + ' · ' + t.famille) + (t.cibles ? ' · ' + E(t.cibles) : '') + (t.statut === 'écrit' ? ' · <b>déjà écrit</b>' : '') + '</p>' + (t.idee ? '<p>' + E(t.idee) + '</p>' : '') + '<button class="b" data-k="theme" data-t="' + E(t.id) + '">Choisir</button></div>').join('') + '</div>';
  }
  function equilibre(){
    const faits = liste().map(t => theme(t.dossier === S().tuto ? S().v.carte.tuto_theme : t.theme)).filter(Boolean);
    return '<h2>Équilibre des tutos choisis</h2><div class="kEqui"><span></span>' + CIBLES.map(c => '<b>' + c + '</b>').join('') +
      INTEL.map(i => '<b>' + i + '</b>' + CIBLES.map(c => { const n = faits.filter(t => t.intelligence === i && t.cibles.includes(c)).length; return '<button class="' + (n ? '' : 'vide') + (S().kIntel === i && S().kCible === c ? ' on' : '') + '" data-k="case" data-i="' + i + '" data-c="' + c + '">' + n + '</button>'; }).join('')).join('') + '</div><p class="doux">Touchez une case pour voir ses thèmes.</p>';
  }
  function ongletTheme(){
    const mien = theme(S().v.carte.tuto_theme), puce = (k, v, n) => '<button class="puce' + ((S()[k] || '') === v ? ' on' : '') + '" data-k="filtre" data-n="' + k + '" data-v="' + v + '">' + n + '</button>';
    return (mien ? '<div class="kChoisi"><h5>' + E(mien.titre) + '</h5><p>' + E(mien.intelligence + ' · ' + mien.famille) + (mien.cibles ? ' · ' + E(mien.cibles) : '') + '</p>' + (mien.idee ? '<p>' + E(mien.idee) + '</p>' : '') + '<button class="suppr" data-k="theme" data-t="">Retirer ce thème</button></div>' : '') +
      '<div class="kDeux"><div><p><input id="kCherche" class="kRecherche" autocomplete="off" placeholder="' + (mien ? 'chercher un autre thème' : 'chercher un thème') + '" value="' + E(S().kCherche || '') + '"></p><p>' + puce('kIntel', '', 'Toutes') + INTEL.concat('Centre').map(i => puce('kIntel', i, i === 'Centre' ? 'La boussole' : i)).join('') + '</p><p>' + puce('kCible', '', 'Pour tous') + CIBLES.map(c => puce('kCible', c, c)).join('') + '</p><div id="kResultat">' + cartes() + '</div></div><div>' + equilibre() + '</div></div>';
  }
  /* rien ne part d'une case vide : tant qu'aucun texte n'est enregistré, on propose le titre et l'idée du thème */
  function propose(u){
    const th = theme(S().v.carte.tuto_theme); if(!th) return '';
    if(u === 'tuto') return [th.titre, th.idee].filter(Boolean).join('\n\n');
    const debut = (String(th.idee || th.titre).match(/[^.!?…]+[.!?…]*/g) || []).slice(0, 2).join('').trim();
    return debut + (S().v.carte.tuto_numero ? '\n\nTuto ' + S().v.carte.tuto_numero + '/365' : '');
  }
  function ongletTextes(){
    const champ = (u, titre, aide) => { const t = C.texteDe(u), p = t ? '' : propose(u), v = u in S().brouillon ? S().brouillon[u] : t ? t.contenu : p, e = p ? ['proposé, à relire', ' a'] : C.etatTexte(u);
      return '<div class="kTexte"><h2>' + titre + ' <span class="et' + e[1] + '">' + E(e[0]) + '</span></h2><p class="doux">' + aide + '</p><textarea data-tt="' + u + '" data-propose="' + E(p) + '" aria-label="' + titre + '">' + E(v) + '</textarea><p><button class="b" data-k="valider" data-u="' + u + '">C’est bon pour moi</button></p></div>'; };
    return '<div class="kTextes">' + champ('tuto', 'Texte du tuto', 'Ce que vous lisez dans la vidéo. Il sert aussi de post LinkedIn.') + champ('tuto_insta', 'Légende Instagram', 'Le texte écrit sous la vidéo, sur Instagram.') + '</div><p class="doux">Une correction après validation remet le texte « à valider ».</p>';
  }
  function ongletCalendrier(){
    const ok = u => { const t = C.texteDe(u); return !!(t && t.contenu.trim() && t.valide_admin_le); };
    const rang = (compte, nom) => { const x = C.compteDe(compte), v = ok(compte);
      return '<tr><td><b>' + nom + '</b></td><td><input type="date" data-prevu="' + compte + '" value="' + E(x.prevu_le || '') + '"></td><td>' +
        (v || x.programme_le ? '<input type="checkbox" data-programme="' + compte + '" aria-label="programmé"' + (x.programme_le ? ' checked' : '') + '>' : '<small class="doux">texte à valider</small>') + '</td><td>' +
        (v || x.en_ligne_le ? '<input type="checkbox" data-ligne="' + compte + '" aria-label="en ligne"' + (x.en_ligne_le ? ' checked' : '') + '>' + (!x.en_ligne_le ? '' : x.lien ? ' <a href="' + E(x.lien) + '" target="_blank" rel="noopener">Voir ↗</a>' : ' <input type="url" data-lien="' + compte + '" placeholder="coller le lien">') : '<input type="checkbox" disabled aria-label="en ligne">') + '</td></tr>'; };
    return '<div class="defile"><table><tr><th>Publication</th><th>Quand</th><th>Metricool</th><th>En ligne</th></tr>' + rang('tuto_insta', 'Instagram') + rang('tuto', 'LinkedIn') + '</table></div><p class="doux">Instagram d’abord ; LinkedIn est proposé le lendemain. Rien n’est publié tout seul.</p>';
  }
  function volet(){
    const V = S().v; if(!V || !S().tutos) return '';
    const c = V.carte, o = S().ongletTuto, t = moi();
    const corps = o === 'theme' ? ongletTheme() : o === 'visuels' ? ComTri.tuto() : o === 'textes' ? ongletTextes() : ongletCalendrier();
    return '<div class="voile" data-a="fermer"></div><div class="volet" id="volet"><div class="tete"><h1>Tuto <input class="kNum" type="number" min="1" max="9999" data-knum value="' + E(c.tuto_numero || '') + '" aria-label="numéro du tuto" placeholder="?"> · ' + E(c.nom.toUpperCase()) + (c.ville ? ' · ' + E(c.ville) : '') + '</h1><span class="doux">' + E(t ? aFaire(t)[0] : 'nouveau') + '</span>' + (vide(t) ? '<button class="suppr" data-k="retirer">' + (S().kRetirer ? 'Confirmer : retirer ce tuto' : 'Retirer ce tuto') + '</button>' : '') + '<button class="b" data-a="fermer">Fermer</button></div>' +
      '<div class="onglets">' + [['theme', '1 · Thème'], ['visuels', '2 · Visuels et montage'], ['textes', '3 · Textes'], ['calendrier', '4 · Calendrier']].map(x => '<button class="' + (o === x[0] ? 'on' : '') + '" data-k="onglet" data-o="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>' + corps + '</div>';
  }

  /* la liste est relue après chaque geste : le « à faire » et le calendrier suivent */
  async function charger(){ S().tutos = await C.appel('tutos'); S().prenoms = S().tutos.prenoms; }
  const suivre = () => charger().then(C.rendre).catch(e => C.toast(e.message));
  // relire après l'enregistrement : les autres écouteurs mettent d'abord leur geste dans la file
  const apresGeste = () => setTimeout(() => C.quandEst(suivre), 0);
  async function ouvrir(id, onglet){
    ComTri.oublier();
    Object.assign(S(), { brouillon:{}, kCherche:'', kIntel:'', kCible:'', kNouveau:false, kRetirer:false, url:null });
    try { if(!S().tutos) await charger(); const j = await C.appel('carte', { dossier:id }); S().tuto = id; S().ongletTuto = onglet || 'theme'; S().v = j; } catch(e){ return C.toast(e.message); }
    C.rendre(); C.images(id);
    const avant = S().v.fichiers.map(f => f.id).join();
    C.faire('relire', {}, () => { if(S().v && S().v.carte.id === id && S().v.fichiers.map(f => f.id).join() !== avant){ delete S().images[id]; C.images(id); } });
  }

  document.addEventListener('click', async e => {
    if(!C || S().page !== 'tutos' || e.target.closest('.mFen, .tri')) return;
    // un geste sur les images (case « Tuto », montage) change aussi le « à faire » de la liste
    if(e.target.closest('[data-bascule], [data-el], .mBoite, [data-tx="plus"]') && S().tuto) return void apresGeste();
    const b = e.target.closest('[data-k]'); if(!b) return;
    const d = b.dataset;
    if(d.k === 'ouvrir') return ouvrir(d.d, d.o);
    if(d.k === 'nouveau'){ S().kNouveau = !S().kNouveau; S().kQui = ''; C.rendre(); const i = document.getElementById('kQui'); if(i) i.focus(); return; }
    if(d.k === 'creer'){
      const n = document.getElementById('kNum').value;
      let cree;
      try { cree = await C.appel('tuto_nouveau', { dossier:d.d, numero:n }); await charger(); } catch(x){ return C.toast(x.message); }
      return ouvrir(cree.dossier, 'theme');
    }
    if(d.k === 'retirer'){
      if(!S().kRetirer){ S().kRetirer = true; return C.rendre(); }
      try { await C.appel('tuto_retirer', { dossier:S().tuto }); await charger(); } catch(x){ return C.toast(x.message); }
      Object.assign(S(), { v:null, tuto:null, kRetirer:false }); return C.rendre();
    }
    if(d.k === 'onglet'){ C.rendre(); S().ongletTuto = d.o; return C.rendre(); }
    if(d.k === 'filtre'){ S()[d.n] = d.v; return C.rendre(); }
    if(d.k === 'case'){ const meme = S().kIntel === d.i && S().kCible === d.c; S().kIntel = meme ? '' : d.i; S().kCible = meme ? '' : d.c; return C.rendre(); }
    // un thème choisi : ses textes s'ouvrent aussitôt, déjà remplis
    if(d.k === 'theme') return C.faire('tuto_theme', { theme:d.t }, () => { if(d.t){ S().ongletTuto = 'textes'; const v = document.getElementById('volet'); if(v) v.scrollTop = 0; } suivre(); });
    if(d.k === 'valider'){
      const u = d.u, t = document.querySelector('textarea[data-tt="' + u + '"]'), avant = C.texteDe(u);
      if(t && t.value !== (avant ? avant.contenu : '')) C.faire('texte', { usage:u, contenu:t.value });
      return C.faire('valider_texte', { usage:u }, suivre);
    }
  });
  document.addEventListener('input', e => {
    if(!C || S().page !== 'tutos') return;
    if(e.target.id === 'kQui'){ S().kQui = e.target.value; document.getElementById('kLibres').innerHTML = nouveau(); }
    if(e.target.id === 'kCherche'){ S().kCherche = e.target.value; document.getElementById('kResultat').innerHTML = cartes(); }
  });
  document.addEventListener('change', e => {
    if(!C || S().page !== 'tutos' || !S().v || e.target.closest('.tri')) return;
    const x = e.target, d = x.dataset;
    if(d.knum !== undefined) return C.faire('tuto_numero', { numero:x.value }, suivre);
    if(d.tt) return C.faire('texte', { usage:d.tt, contenu:x.value }, suivre);
    // Instagram choisi : LinkedIn est proposé le lendemain, s'il n'a pas encore de date
    if(d.prevu === 'tuto_insta' && x.value && !C.compteDe('tuto').prevu_le){
      const j = new Date(x.value + 'T12:00:00Z'); j.setUTCDate(j.getUTCDate() + 1);
      C.faire('prevu', { compte:'tuto', date:j.toISOString().slice(0, 10) });
    }
    if(d.prevu || d.programme || d.ligne || d.lien) apresGeste();
  });

  const style = document.createElement('style');
  style.textContent = [
    '.kLigne{display:grid;grid-template-columns:90px minmax(180px,1fr) minmax(0,2fr) 170px;gap:14px;align-items:center;width:100%;text-align:left;background:var(--fond);border-radius:9px;padding:9px 14px;margin-bottom:4px}.kLigne .quoi{font-weight:800;text-align:right}.kLigne.reserve,.kChoix.reserve{background:var(--kraft)}',
    '.kNouveau{background:var(--fond);border-radius:12px;padding:12px 16px;margin:8px 0 12px}.kNouveau label{font-weight:700;margin-right:22px}.kNouveau input{border:0;border-bottom:1px solid #111;background:transparent;padding:4px 0}#kNum{width:80px}#kQui{width:280px}.kChoix{display:inline-block;background:#fff;border-radius:99px;padding:6px 14px;margin:0 4px 4px 0}',
    '.kNum{width:74px;border:0;border-bottom:2px solid #111;background:transparent;font:inherit;text-align:center}',
    '.kDeux{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:28px;align-items:start}.kRecherche{width:100%;border:0;border-bottom:1.5px solid #111;background:transparent;padding:6px 0;font-size:16px}',
    '.kThemes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.kCarte{border:1.5px solid #111;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:6px}.kCarte h5,.kChoisi h5{margin:0;font-size:16px;font-weight:900;line-height:1.25}.kCarte p,.kChoisi p{margin:0;font-size:13px}.kCarte .b{align-self:flex-start;margin-top:auto}',
    '.kChoisi{background:#111;color:#fff;border-radius:14px;padding:14px 16px;margin-bottom:16px;display:flex;flex-direction:column;gap:6px}.kChoisi .suppr{color:#fff;align-self:flex-start}',
    '.kEqui{display:grid;grid-template-columns:126px repeat(3,1fr);gap:4px;font-size:12px;text-align:center;align-items:center}.kEqui button{background:var(--fond);border-radius:6px;padding:8px 0;font-weight:800;border:1.5px solid transparent}.kEqui button.vide{background:#fff;border:1.5px dashed #111}.kEqui button.on{background:#111;color:#fff}.kEqui b:nth-child(n+5){text-align:left}',
    '.kTextes{display:grid;grid-template-columns:1fr 1fr;gap:28px}.kTexte textarea{width:100%;min-height:240px;border:2px dashed #cbb893;border-radius:8px;padding:10px;resize:vertical}',
    '@media(max-width:1000px){.kDeux,.kTextes{grid-template-columns:1fr}.kThemes{grid-template-columns:1fr}.kLigne{grid-template-columns:1fr}.kLigne .quoi{text-align:left}}'
  ].join('');
  document.head.appendChild(style);

  window.ComTutos = { html, volet, charger, ouvrir, brancher:contexte => { C = contexte; } };
})();
