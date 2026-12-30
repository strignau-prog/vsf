/* Le calendrier commun : lit les dates là où elles sont (rien n'est recopié). Sert à l'accueil et à la page Calendrier. */
(function(){
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const jour = s => new Date(s + 'T12:00:00');
  const plus = (s, n) => { const d = jour(s); d.setDate(d.getDate() + n); return iso(d); };
  const lundi = s => plus(s, -((jour(s).getDay() + 6) % 7));
  // semaine ISO : la première est celle du premier jeudi de l'année
  const semaine = s => { const d = jour(plus(lundi(s), 3)); return 1 + Math.floor((d - new Date(d.getFullYear(), 0, 1, 12)) / 86400000 / 7 + 0.001); };
  const hm = t => t ? String(t).slice(0, 5) : null;
  const COMPTES = { instagram:'Instagram', facebook:'Facebook', story:'Story', reel:'Réel', linkedin_atelier:'LinkedIn atelier', linkedin_maitre:'LinkedIn', carte:'Carte', blog:'Blog', tuto:'LinkedIn', tuto_insta:'Insta' };
  const TYPES = {chantier:'Chantiers', rendez_vous:'Rendez-vous', publication:'Publications', tournage:'Tournages', stage:'Stages', jalon:'Jalons', auto:'Dates automatiques', autre:'Autres' };

  /* les « Points » : le premier fin avril 2027, puis tous les 4 mois, à la fin du mois */
  function points(R){
    const premier = R.bilan1 && R.bilan1 !== '2027-06-30' ? R.bilan1 : '2027-04-30';   // le 30 juin était l'ancienne date d'usine
    const a = jour(premier);
    return Array.from({ length:12 }, (_, i) => ({ n:i + 1, le:i ? iso(new Date(a.getFullYear(), a.getMonth() + 4 * i + 1, 0, 12)) : premier }));
  }

  async function charger(sb, est){
    const lire = async q => { const r = await q; if(r.error) throw r.error; return r.data || []; };
    const sinon = q => lire(q).catch(e => { console.warn(e.message); return null; });
    const par = t => sb.from(t).select('*').eq('establishment_id', est);
    const [personnes, saisis, regles, projets, outils, tournages, reglages] = await Promise.all([
      sinon(par('cal_personnes').order('ordre')),
      sinon(par('cal_evenements').order('le')),
      sinon(par('cal_regles')),
      lire(sb.from('projets').select('*').eq('establishment_id', est)),
      sinon(par('tdb_outils')), sinon(par('tdb_tournages')), sinon(par('tdb_reglages'))
    ]);
    // les publications : par une fonction de la base (migration 128), les tables de la Communication restent fermées
    const lu = await sb.rpc('cal_publications', { p_est: est });
    const publications = lu && !lu.error && Array.isArray(lu.data) ? lu.data : null;
    const ids = projets.map(p => p.id);
    const sites = (ids.length && await sinon(sb.from('projet_sites').select('*').in('projet_id', ids))) || [];
    const surSite = (sites.length && await sinon(sb.from('projet_site_intervenants').select('site_id,personne_id').in('site_id', sites.map(s => s.id)))) || [];
    const surProjet = (ids.length && await sinon(sb.from('projet_intervenants').select('projet_id,personne_id').in('projet_id', ids))) || [];

    const pret = !!(personnes && saisis);
    const R = (reglages && reglages[0]) || {};
    const P = (personnes && personnes.filter(p => p.actif)) || [];
    const liste = P.length ? P : [{ id:'atelier', prenom:R.prenom_maitre || 'Atelier', role:'maitre', couleur:'#8a5a12', user_id:null }];
    const maitre = liste.find(p => p.role === 'maitre') || liste[0];
    const admin = liste.find(p => p.role === 'admin') || maitre;
    const deCompte = uids => { const l = liste.filter(p => p.user_id && uids.includes(p.user_id)).map(p => p.id); return l.length ? l : [maitre.id]; };

    const ev = [];
    const nomProjet = p => p.nom_projet || p.nom || p.client_nom || 'Chantier';
    for(const p of projets){
      const ss = sites.filter(s => s.projet_id === p.id && s.date_debut);
      const parts = ss.length ? ss.map(s => ({ cle:s.id, le:s.date_debut, fin:s.date_fin, debut:hm(s.heure_debut), finh:hm(s.heure_fin), lieu:s.nom || s.adresse || p.ville || '',
          qui:surSite.filter(x => x.site_id === s.id).map(x => x.personne_id) }))
        : p.date_debut ? [{ cle:p.id, le:p.date_debut, fin:p.date_fin, lieu:p.ville || '', qui:[] }] : [];
      for(const x of parts){
        const uids = x.qui.length ? x.qui : surProjet.filter(i => i.projet_id === p.id).map(i => i.personne_id);
        ev.push({ id:'ch-' + x.cle, type:'chantier', titre:nomProjet(p), ville:x.lieu, le:x.le, fin:x.fin || x.le, debut:x.debut, finh:x.finh,
          qui:deCompte(uids), lien:'client-projet.html?est=' + est });
      }
      // dates automatiques : calculées à partir du premier jour du chantier, elles suivent s'il bouge
      const premier = parts.map(x => x.le).sort()[0];
      if(premier) for(const r of (regles || []).filter(r => r.actif)){
        const le = plus(premier, -r.jours_avant);
        ev.push({ id:'au-' + r.id + p.id, type:'auto', titre:r.titre + ' · ' + nomProjet(p), le, fin:le, qui:[maitre.id], note:'chantier le ' + jour(premier).toLocaleDateString('fr-FR', { day:'numeric', month:'short' }) });
      }
    }
    for(const e of saisis || []) ev.push({ id:e.id, saisi:e, skol:!!e.skol, type:e.type, titre:e.titre, ville:e.ville, le:e.le, fin:e.fin || e.le, debut:hm(e.debut), finh:hm(e.fin_heure),
      qui:e.presents.length ? e.presents : [maitre.id] });
    // une ligne par chantier et par jour ; le tuto (SKOL) à part des comptes de l'atelier
    const marion = liste.find(p => p.role === 'communication') || admin;
    const sorties = new Map();
    for(const x of publications || []){
      const skol = x.compte === 'tuto' || x.compte === 'tuto_insta';
      const cle = x.dossier_id + '|' + x.le + '|' + skol;
      if(!sorties.has(cle)) sorties.set(cle, { x, skol, comptes:[], faits:0 });
      const s = sorties.get(cle); s.comptes.push(COMPTES[x.compte] || x.compte); if(x.publie) s.faits++;
    }
    for(const [cle, s] of sorties){
      const titre = (s.skol ? 'Tuto' + (s.x.tuto_numero ? ' n° ' + s.x.tuto_numero : '') + ' · ' : '') + s.x.nom;
      ev.push({ id:'pu-' + cle, type:'publication', skol:s.skol, titre, ville:s.x.ville, le:s.x.le, fin:s.x.le, qui:[s.skol ? admin.id : marion.id],
        note:s.comptes.sort().join(', ') + (s.faits === s.comptes.length ? ' · en ligne' : ' · prévu'), lien:'communication.html' });
    }
    for(const t of tournages || []) ev.push({ id:'to-' + t.id, type:'tournage', titre:'Tournage', le:t.le, fin:t.le, qui:[maitre.id] });
    for(const o of outils || []){
      const le = o.prevu_le || o.decision_le;
      if(le && o.etat !== 'en_service') ev.push({ id:'ja-' + o.id, type:'jalon', titre:(o.prevu_le ? '' : 'Décision : ') + o.nom, le, fin:le, qui:[admin.id], lien:'tableau-de-bord.html#route' });
    }
    if(reglages && reglages[0]) points(R).forEach(p => ev.push({ id:'pt-' + p.n, type:'jalon', titre:'Point', le:p.le, fin:p.le, qui:[admin.id, maitre.id] }));
    ev.sort((a, b) => (a.debut || '').localeCompare(b.debut || '') || a.titre.localeCompare(b.titre));
    return { pret, complet:!!publications, personnes:liste, ev };
  }

  const duJour = (D, s) => D.ev.filter(e => e.le <= s && s <= e.fin);
  const minutes = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  /* place d'un créneau dans la journée de 8 h à 18 h, en % */
  function place(e){
    const a = Math.max(minutes(e.debut), 480), b = Math.min(e.finh ? minutes(e.finh) : minutes(e.debut) + 60, 1080);
    const haut = Math.min((a - 480) / 6, 92);
    return { haut, taille:Math.max(b / 6 - 80 - haut, 8) };
  }

  window.CAL = { iso, plus, lundi, semaine, charger, duJour, place, points, TYPES };
})();
