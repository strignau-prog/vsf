/* Maurice · Communication : l'accueil.
   « À toi maintenant » (la prochaine action), puis une ligne par chantier et une case par publication. */
(function(){
  const COL = [['story', 'Story'], ['reel', 'Réel'], ['carrousel', 'Carrousel'], ['linkedin', 'LinkedIn'], ['blog', 'Blog'], ['carte', 'Carte']];
  const NOM = { story:'les stories', reel:'le réel', carrousel:'le carrousel', linkedin:'le LinkedIn', blog:'le blog', carte:'la carte' };
  const M = () => state.prenoms.maitre || 'le maître artisan';
  const initiale = () => esc((state.prenoms.maitre || 'M').charAt(0).toUpperCase());
  const rond = () => '<i class="pm">' + initiale() + '</i>';
  const de_ = (c, etat) => (c.cases || []).filter(x => x.etat === etat);
  const enListe = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];
  const auj = () => jourIso(new Date());
  const jourCourt = s => new Date(s + 'T12:00').toLocaleDateString('fr-FR', { weekday:'short', day:'numeric' });

  // un chantier quitte « En cours » quand toutes ses cases sont vertes ou « pas prévues »
  const fini = c => c.etape === 'publie' || (!!(c.cases || []).length && c.cases.every(x => x.etat === 'publie' || x.etat === 'non'));

  /* ce que j'ai à faire sur ce chantier (rien si on attend quelqu'un d'autre ou une date) */
  function moi(c){
    if(c.etape === 'attendu') return null;
    const monter = de_(c, 'monter'), texte = de_(c, 'texte'), pret = de_(c, 'pret'), sortis = de_(c, 'programme').filter(x => x.le && x.le < auj());
    // avec le compte du maître artisan : ce qu'on lui a envoyé passe avant tout le reste
    const valider = state.moi === 'maitre' ? de_(c, 'maitre') : [];
    if(valider.length) return { vers:'textes', seul:true, titre:'Voir et valider', court:'valider', sous:enListe(valider.map(x => NOM[x.id])) };
    if(monter.length){
      const p = monter[0];
      return { vers:'visuels', titre:'Monter ' + enListe(monter.map(x => NOM[x.id])), court:'monter ' + enListe(monter.map(x => NOM[x.id])), ensuite:!!texte.length,
        sous:[p.videos ? p.videos + (p.videos > 1 ? ' vidéos triées, ' : ' vidéo triée, ') + p.secondes + ' s' : '', texte.length ? 'ensuite, les textes du chantier' : ''].filter(Boolean).join(' · ') };
    }
    const corriges = texte.filter(x => x.corrige);
    if(corriges.length) return { vers:'textes', titre:'Relire la correction de ' + M(), court:'relire la correction', sous:enListe(corriges.map(x => NOM[x.id])) };
    if(texte.length) return { vers:'textes', titre:'Écrire les textes', court:'les textes', sous:enListe(texte.map(x => NOM[x.id])) + (c.vocal ? ' · le vocal est là' : '') };
    // rien ne se programme tant qu'une publication du chantier est encore chez le maître artisan
    if(pret.length && !de_(c, 'maitre').length) return { vers:'calendrier', titre:'Programmer', court:'programmer', sous:enListe(pret.map(x => NOM[x.id])) };
    if(sortis.length) return { vers:'calendrier', titre:'Cocher « en ligne »', court:'cocher « en ligne »', sous:enListe(sortis.map(x => NOM[x.id])) };
    if(!(c.cases || []).length && c.attend === 'admin') return { vers:'visuels', titre:'Préparer', court:'préparer', sous:'' };
    return null;
  }

  /* la colonne « Prochaine action » */
  function prochaine(c){
    if(c.etape === 'attendu') return rond() + (c.fichiers && !c.vocal ? 'Attend le vocal de ' + esc(M()) : c.fichiers ? 'Dépôt en cours' : 'Attend le dépôt');
    const a = moi(c);
    if(a) return '<b>' + esc(a.titre) + (a.ensuite ? ', puis les textes' : '') + '</b>';
    const chez = de_(c, 'maitre');
    if(chez.length) return rond() + esc(M()) + ' valide ' + (chez.length > 1 ? 'les ' + chez.length + ' publis' : 'la publi');
    const prog = de_(c, 'programme').filter(x => x.le).sort((x, y) => x.le.localeCompare(y.le))[0];
    if(prog) return esc(COL.find(x => x[0] === prog.id)[1] + ' sort ' + jourCourt(prog.le));
    return de_(c, 'programme').length ? 'Attend la mise en ligne' : '—';
  }

  function boite(c, col){
    const x = (c.cases || []).find(v => v.id === col[0]);
    if(!x) return '<span class="cx"><i class="vide">·</i></span>';
    if(x.etat === 'non') return '<span class="cx"><i class="vide" title="' + col[1] + ' : pas prévue">—</i></span>';
    const tard = enRetard(c) && ['monter', 'texte', 'maitre', 'pret'].includes(x.etat);
    const dit = { monter:'à monter', texte:'texte à écrire', maitre:'chez ' + M(), pret:'prêt', programme:'programmé', publie:'publié' }[x.etat] + (tard ? ', en retard' : '');
    return '<span class="cx"><i class="bx ' + x.etat + (tard ? ' tard' : '') + '" title="' + esc(col[1] + ' : ' + dit) + '">' + (x.nombre > 1 ? x.nombre : '') + (x.etat === 'maitre' ? '<em>' + initiale() + '</em>' : '') + '</i></span>';
  }

  function tutosDe(c){
    const l = c.tutos || [];
    if(!l.length) return '<span class="tu doux">·</span>';
    const ouvert = l.find(t => t.reste), t = ouvert || l[l.length - 1];
    return '<span class="tu" data-a="tutos" data-d="' + t.id + '" title="Ouvrir le tuto">' + esc(ouvert ? (ouvert.numero || '?') + ' · ' + ouvert.reste : l.map(v => v.numero || '?').join(', ') + ' ✓') + '</span>';
  }

  function ligne(c){
    const tard = enRetard(c), a = moi(c), vers = a ? a.vers : de_(c, 'maitre').length ? 'textes' : de_(c, 'programme').length ? 'calendrier' : 'visuels';
    const t = secondes(c.temps), calme = !a && !de_(c, 'maitre').length && c.etape !== 'attendu';
    return '<button class="tb rang' + (c.reserve ? ' reserve' : '') + '" ' + vise(c, a, vers) + '><span class="nom"><b>' + esc(c.nom) + (c.annee ? ' · ' + c.annee : '') + '</b> <small>' + esc(c.ville) + (t ? ' · ' + duree(t) : '') + '</small></span>' +
      COL.map(col => boite(c, col)).join('') + tutosDe(c) + '<span class="act">' + prochaine(c) + '</span><span class="dep' + (tard ? ' tard' : '') + '">' + (calme ? '—' : jours(c.depuis) + ' j') + '</span></button>';
  }

  // pour valider, le maître artisan a son écran à lui ; sinon on ouvre le chantier
  const vise = (c, a, vers) => a && a.seul ? 'data-a="voir_valider" data-d="' + c.id + '"' : 'data-ouvrir="' + c.id + '" data-vers="' + vers + '"';

  /* la bande du haut : la prochaine action en grand, et au plus trois suites */
  function bandeau(cartes){
    const miens = cartes.map(c => ({ c, a:moi(c) })).filter(x => x.a).sort((x, y) => (y.a.court === 'valider') - (x.a.court === 'valider') || x.c.depuis.localeCompare(y.c.depuis));
    const tutos = [];
    state.cartes.forEach(c => (c.tutos || []).forEach(t => { if(t.reste === 'thème' || t.reste === 'textes') tutos.push({ id:t.id, texte:'Tuto ' + (t.numero || '?') + ' · ' + (t.reste === 'thème' ? 'choisir le thème' : 'relire les textes') }); }));
    const chez = state.moi === 'maitre' ? [] : cartes.filter(c => de_(c, 'maitre').length).map(c => c.nom + ' à valider'), depots = cartes.filter(c => c.etape === 'attendu').length;
    if(depots) chez.push(depots + (depots > 1 ? ' dépôts' : ' dépôt'));
    const suites = [];
    const p = miens[0];
    if(p && p.a.ensuite) suites.push({ texte:p.c.nom + ' · les textes', attr:'data-ouvrir="' + p.c.id + '" data-vers="textes"' });
    miens.slice(1).forEach(x => suites.push({ texte:x.c.nom + ' · ' + x.a.court, attr:vise(x.c, x.a, x.a.vers) }));
    const unTuto = tutos[p ? 0 : 1];
    const montrees = suites.slice(0, unTuto ? 1 : 2);
    if(unTuto) montrees.push({ texte:unTuto.texte, attr:'data-a="tutos" data-d="' + unTuto.id + '"' });
    const tete = p ? { titre:p.c.nom + ' · ' + p.a.titre, sous:p.a.sous, attr:vise(p.c, p.a, p.a.vers) }
      : tutos[0] ? { titre:tutos[0].texte, sous:'', attr:'data-a="tutos" data-d="' + tutos[0].id + '"' } : null;
    const pied = montrees.map(x => '<span>' + esc(x.texte) + ' <button class="ouvrir" ' + x.attr + '>Ouvrir</button></span>');
    if(chez.length) pied.push('<span>Chez ' + esc(M()) + ' : ' + esc(chez.join(', ')) + '</span>');
    return '<div class="maintenant"><h2>À toi maintenant</h2><div class="quoi">' + (tete ? '<b>' + esc(tete.titre) + '</b><span class="doux">' + esc(tete.sous) + '</span>' : '<b>Rien à faire pour l’instant</b>') + '</div>' +
      (tete ? '<button class="b n" ' + tete.attr + '>Reprendre →</button>' : '<span></span>') +
      (pied.length ? '<div class="puis">' + (montrees.length ? '<span class="doux">Puis :</span>' : '') + pied.join('') + '</div>' : '') + '</div>';
  }

  // les miens d'abord, puis ce qui est chez le maître artisan, puis ce qui attend une date, puis les dépôts
  const rang = c => moi(c) ? 0 : de_(c, 'maitre').length ? 1 : c.etape === 'attendu' ? 3 : 2;

  function haut(){
    const encours = state.cartes.filter(c => !fini(c)).sort((x, y) => rang(x) - rang(y) || x.depuis.localeCompare(y.depuis));
    let h = bandeau(encours);
    h += '<div class="leg"><h2>En cours · une case par publication</h2>' +
      [['monter', 'à monter'], ['texte', 'texte à écrire'], ['maitre', 'chez ' + M()], ['pret', 'prêt'], ['programme', 'programmé'], ['publie', 'publié']]
        .map(x => '<span><i class="bx ' + x[0] + '">' + (x[0] === 'maitre' ? '<em>' + initiale() + '</em>' : '') + '</i>' + esc(x[1]) + '</span>').join('') +
      '<span><i class="bx publie">2</i>nombre de stories</span><span>— pas prévue</span></div>';
    if(!encours.length) return h + '<p class="doux">Rien en cours. Une réalisation apparaît ici quand son dossier est créé, ou quand le Kanban passe une fiche en « Terminé ».</p>';
    h += '<div class="tb tetes"><span class="nom">Chantier</span>' + COL.map(x => '<span class="cx">' + x[1] + '</span>').join('') + '<span class="tu">Tutos</span><span class="act">Prochaine action</span><span class="dep">Depuis</span></div>';
    return h + '<div class="rangs">' + encours.map(ligne).join('') + '</div>';
  }

  function bas(){
    const finis = state.cartes.filter(fini);
    const n = state.neuf || {}, pl = (x, m, ms) => x ? x + ' ' + (x > 1 ? ms : m) : '';
    const arrive = [pl(n.photo, 'photo', 'photos'), pl(n.video, 'vidéo', 'vidéos'), pl(n.son, 'son', 'sons')].filter(Boolean).join(', ');
    return (arrive ? '<p class="journal">Depuis hier : ' + arrive + ' de plus.</p>' : '') +
      (finis.length ? '<details' + (state.voirFinis ? ' open' : '') + ' id="finis"><summary>Terminés (' + finis.length + ')</summary>' +
        finis.map(c => '<button class="fait' + (c.reserve ? ' reserve' : '') + '" data-ouvrir="' + c.id + '"><b>' + esc(c.nom) + (c.annee ? ' · ' + c.annee : '') + '</b> <span class="doux">' + esc(c.ville) + '</span></button>').join('') + '</details>' : '');
  }
  document.addEventListener('toggle', e => { if(e.target.id === 'finis') state.voirFinis = e.target.open; }, true);

  const style = document.createElement('style');
  style.textContent = [
    '.maintenant{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 22px;align-items:center;background:var(--fond);border-radius:14px;padding:12px 18px;margin-top:6px}',
    '.maintenant h2{margin:0}.maintenant .quoi{display:flex;gap:14px;align-items:baseline;flex-wrap:wrap}.maintenant .quoi b{font-size:19px;font-weight:900}.maintenant>.b{font-size:16px;padding:10px 24px}',
    '.maintenant .puis{grid-column:2/-1;display:flex;gap:22px;flex-wrap:wrap;font-size:13.5px}.ouvrir{text-decoration:underline;font-weight:700;font-size:13.5px}',
    '.leg{display:flex;gap:14px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--doux);margin:14px 0 6px}.leg h2{margin:0 8px 0 0}.leg span{display:inline-flex;align-items:center;gap:5px}',
    '.leg .bx{width:14px;height:14px;border-radius:4px;font-size:9px}.leg .bx em{width:10px;height:10px;font-size:7px;top:-5px;right:-5px}',
    '.tb{display:grid;grid-template-columns:minmax(170px,1.3fr) repeat(6,70px) 100px minmax(230px,1.7fr) 50px;align-items:center;width:100%;text-align:left}',
    '.tetes{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--doux);padding:2px 0}',
    '.tb .nom{padding-left:8px}.tb .nom b{text-transform:uppercase}.tb .nom small{color:var(--doux);font-size:12px;text-transform:uppercase}.tetes .nom{padding-left:8px}',
    '.tb .cx,.tb .tu{text-align:center}.rang{min-height:36px;padding:4px 0;cursor:pointer}.rangs .rang:nth-child(odd){background:#f8f7f5}.rangs .rang:hover{background:#efeeeb}.rangs .rang.reserve{background:var(--kraft)}',
    '.tb .act{font-size:13.5px;padding-left:12px}.tb .dep{text-align:right;padding-right:8px;font-size:13px;color:var(--doux)}.tb .dep.tard{color:var(--rouge);font-weight:800}.tb .tu{font-size:12.5px}span.tu[data-a]{text-decoration:underline}',
    '.bx{position:relative;display:inline-flex;align-items:center;justify-content:center;width:25px;height:25px;border-radius:7px;border:1.5px solid #111;background:#fff;font-style:normal;font-weight:800;font-size:12px;vertical-align:middle}',
    '.bx.monter{border-style:dashed;border-color:#8d877d}.bx.pret{background:#d8d5d0;border-color:#d8d5d0}.bx.programme{background:var(--jaune);border-color:var(--jaune)}.bx.publie{background:var(--vert);border-color:var(--vert);color:#fff}.bx.tard{border:2px solid var(--rouge)}',
    '.bx em,.pm{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:#8A6A3E;color:#fff;font-style:normal;font-weight:800}',
    '.bx em{position:absolute;top:-6px;right:-7px;width:14px;height:14px;font-size:9px}.pm{width:16px;height:16px;font-size:9px;margin-right:6px;vertical-align:1px}.cx .vide{font-style:normal;color:#a8a29a}',
    '.fait{display:inline-block;margin:6px 18px 0 0}.fait.reserve{background:var(--kraft);border-radius:8px;padding:2px 8px}',
    '@media(max-width:900px){.maintenant{grid-template-columns:1fr}.maintenant .puis{grid-column:1}.tb{grid-template-columns:repeat(6,minmax(0,1fr)) 62px}.tb .nom,.tb .act{grid-column:1/-1;text-align:left;padding-left:8px}.tb .dep{display:none}.tetes .nom,.tetes .act,.tetes .dep{display:none}.tetes{font-size:9px;letter-spacing:0}}'
  ].join('');
  document.head.appendChild(style);

  window.ComAccueil = { haut, bas, moi, fini };
})();
