/* Maurice · Communication : les vidéos et les sons restent sur Google Drive.
   La page va les chercher elle-même, puis les garde sur cet appareil : on ne les recharge pas. */
(function(){
  const BOITE = 'maurice-medias', GARDE_JOURS = 90;
  let appel = null, cle = null, enCours = null;
  const attente = [], travaux = new Map();                 // un téléchargement à la fois ; celui qu'on regarde passe devant

  const adresse = f => '/medias-gardes/' + encodeURIComponent(f.nom) + '/' + Number(f.taille);
  async function boite(){ try { return window.caches ? await caches.open(BOITE) : null; } catch(e){ return null; } }
  async function garder(f, blob){
    const b = await boite(); if(!b) return;
    try { await b.put(adresse(f), new Response(blob, { headers:{ 'Content-Type':blob.type || 'application/octet-stream', 'x-garde-le':String(Date.now()) } })); }
    catch(e){ console.warn('Fichier non gardé sur cet appareil :', e); }
  }
  async function reprendre(f){ const b = await boite(), r = b && await b.match(adresse(f)); return r ? await r.blob() : null; }
  async function menage(){                                  // on libère la place des fichiers gardés depuis plus de 90 jours
    const b = await boite(); if(!b) return;
    for(const q of await b.keys()){ const r = await b.match(q); if(r && Date.now() - Number(r.headers.get('x-garde-le') || 0) > GARDE_JOURS * 86400000) await b.delete(q); }
  }

  const poser = (f, blob) => ComMontage.ajouterLocaux([new File([blob], f.nom, { type:blob.type })]);

  async function laCle(dossier){
    if(!cle || Date.now() > cle.jusqu){
      const r = await appel('cle_lecture', { dossier });
      cle = { valeur:r.cle, lecture:r.lecture_seule, jusqu:Date.now() + (r.duree - 120) * 1000 };
    }
    return cle;
  }
  function telecharger(id, jeton, avance){
    return new Promise((ok, ko) => {
      const x = new XMLHttpRequest();
      x.open('GET', 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media');
      x.setRequestHeader('Authorization', 'Bearer ' + jeton);
      x.responseType = 'blob';
      x.onprogress = e => avance(e.loaded);
      x.onload = () => x.status === 200 ? ok(x.response) : ko(Object.assign(new Error('Google Drive a refusé le fichier (' + x.status + ').'), { statut:x.status }));
      x.onerror = () => ko(new Error('La connexion à Google Drive a été coupée.'));
      x.send();
    });
  }

  const dire = (t, texte) => { t.texte = texte; t.ecoute.forEach(d => d(texte)); };
  async function pomper(){
    if(enCours || !attente.length) return;
    const t = enCours = attente.shift(), f = t.f;
    try {
      const id = (/\/d\/([^/]+)/.exec(f.lien || '') || [])[1];
      if(!id) throw new Error('Ce fichier n’a pas d’adresse sur Drive.');
      let blob = null;
      for(let essai = 0; !blob; essai++){
        const c = await laCle(t.dossier);
        const titre = 'Chargement depuis Drive' + (c.lecture ? ' (lecture seule)' : '') + '… ';
        dire(t, titre);
        try { blob = await telecharger(id, c.valeur, lu => dire(t, titre + (f.taille ? Math.min(99, Math.round(lu / f.taille * 100)) + ' %' : ''))); }
        catch(e){ if(e.statut === 401 && !essai) cle = null; else throw e; }
      }
      await garder(f, blob);
      poser(f, blob); t.ok();
    } catch(e){ t.ko(e); }
    finally { enCours = null; travaux.delete(f.id); pomper(); }
  }

  /* rend le fichier disponible : déjà là, repris sur cet appareil, ou cherché sur Drive */
  async function obtenir(f, dossier, suivre, presse){
    const la = () => [...ComMontage.locaux.values()].some(x => x.fichier.name === f.nom && x.fichier.size === Number(f.taille));
    if(la()) return;
    const garde = await reprendre(f);
    if(garde){ if(!la()) poser(f, garde); return; }
    let t = travaux.get(f.id);
    if(!t){
      t = { f, dossier, ecoute:new Set(), texte:'En attente : un autre fichier se charge…' };
      t.promesse = new Promise((ok, ko) => { t.ok = ok; t.ko = ko; });
      travaux.set(f.id, t); attente.push(t);
    }
    if(suivre){ t.ecoute.add(suivre); suivre(t.texte); }
    if(presse && attente.includes(t)) attente.unshift(attente.splice(attente.indexOf(t), 1)[0]);
    pomper();
    return t.promesse;
  }

  menage().catch(() => {});
  if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.ComMedias = { brancher:f => { appel = f; }, obtenir, garder };
})();
