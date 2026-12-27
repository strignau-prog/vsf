/* La leçon d'un apprenant : tout ce qu'il répond est noté dans la base, et la base dit où il en est.
   L'administrateur et l'aperçu ne passent jamais par ici. Les photos d'essai et les vocaux restent sur le téléphone. */
window.ELEVE_SUIVI=function(x){
  var sb=x.sb,CODE=x.code,M=null,file=Promise.resolve(),minuteur=null,occupe=false;
  function S(){return x.S();}
  function avis(t){var a=document.getElementById('avis');if(!a){a=document.createElement('div');a.id='avis';a.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:99;background:#111;color:#fff;padding:12px 14px;border-radius:10px;font:14px/1.35 sans-serif;text-align:center';document.body.appendChild(a);}
    a.textContent=t;a.hidden=false;clearTimeout(a.t);a.t=setTimeout(function(){a.hidden=true;},7000);}
  /* les envois se font l'un après l'autre : les séries gardent leur ordre */
  function rpc(nom,args){var p=file.then(function(){return sb.rpc(nom,args);}).then(function(r){if(r.error)throw r.error;return r.data;});file=p.catch(function(){});return p;}
  function noter(nom,args){rpc(nom,args).catch(function(e){var m=(e&&e.message)||'';if(/déjà|ne se refait pas/i.test(m))return;avis('Pas enregistré : '+(m||'pas de réseau')+'.');});}
  function rate(e){occupe=false;avis('Pas enregistré : '+((e&&e.message)||'pas de réseau')+'. Réessaie.');x.dessiner();}
  function reponse(b,n,tour){noter('vsf_form_noter_reponse',{p_module:CODE,p_brique:b.id,p_numero:+n,p_tour:tour||1});}
  function preuve(n){return ((M&&M.preuves)||[]).filter(function(p){return p.numero===n;})[0];}
  async function relire(){M=await rpc('vsf_form_mon_etat',{p_module:CODE});var p=preuve(S().n)||preuve(1);if(p)S().rdv=p.ouvre_le;return M;}

  /* au chargement : on reprend ce qui a été gardé, puis la base a le dernier mot */
  async function placer(local){
    var s=S();if(!local&&M.page){Object.assign(s,M.page);}
    while(s.series.length<M.series)s.series.push('vient');
    var p1=preuve(1),p2=preuve(2),SAV=x.sav();
    s.srv=null;s.consent=false;
    if(!p1){if(M.etat==='acquis'){s.commence=true;s.e=SAV?'s_acquis':'acquis';s.max=3;}return;}
    var n=p1.etat==='reussie'?2:1,p=n===2?p2:p1;
    s.commence=true;s.max=3;s.fin=null;s.n=n;s.rdv=p&&p.ouvre_le;
    if(p2&&p2.etat==='reussie'){s.e=SAV?'s_acquis':'acquis';return;}
    if(SAV){
      if(p&&p.etat==='deposee'){s.e='s_epate';s.eDebut[n]=true;s.eFin[n]=null;s.res=null;s.eSel=null;}
      else if(!(s.e==='s_resultat'&&s.res)){s.e='s_attente';s.eDebut[n]=false;s.eFin[n]=null;s.res=null;}
      return;
    }
    if(n===2&&!s.vu1){s.resultat='reussi';s.retour=p1;s.e='reponse';return;}
    if(p.etat==='deposee'){s.e='envoye';return;}
    if(p.etat==='a_reprendre'){s.retour=p;s.resultat='pas_encore';s.rattrapage=true;if(['serie','ressenti','epate','vocal'].indexOf(s.e)<0)s.e='reponse';return;}
    if(!(['epate','vocal'].indexOf(s.e)>=0&&x.ouvert()))s.e='attente';
  }

  function photoBlob(d){var b=atob(d.split(',')[1]),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Blob([u],{type:'image/jpeg'});}
  async function deposer(){
    var s=S(),cle='e'+s.n,d=s.photos[cle];if(!d||!s.consent)return;
    occupe=true;avis('Envoi de ta photo…');
    try{
      var s0=await sb.auth.getSession(),chemin=s0.data.session.user.id+'/'+M.inscription+'/epate/'+Date.now()+'.jpg';
      var u=await sb.storage.from('vsf-depots').upload(chemin,photoBlob(d),{contentType:'image/jpeg'});if(u.error)throw u.error;
      var dp=await sb.from('vsf_form_depots').insert({inscription_id:M.inscription,genre:'photo',chemin:chemin,consentement_photo_le:new Date().toISOString()}).select('id').single();if(dp.error)throw dp.error;
      await rpc('vsf_form_deposer_preuve',{p_module:CODE,p_numero:s.n,p_depot:dp.data.id,p_vocal:null});
      occupe=false;s.consent=false;s.envois++;s.resultat=null;avis('Ta photo est partie.');await relire();x.aller('envoye');
    }catch(e){rate(e);}
  }
  async function commencerEpate(){
    var s=S();occupe=true;
    try{s.srv=await rpc('vsf_form_epate_commencer',{p_module:CODE,p_numero:s.n});s.eDebut[s.n]=true;s.eSel=null;occupe=false;x.dessiner();}
    catch(e){s.eDebut[s.n]=false;s.e='s_attente';rate(e);}
  }
  async function finirSavoir(v){
    var s=S();occupe=true;
    try{await rpc('vsf_form_enregistrer_ressenti_savoir',{p_module:CODE,p_ressenti:v});await rpc('vsf_form_finir_savoir',{p_module:CODE});await relire();occupe=false;s.ress=v;x.aller('s_attente');}
    catch(e){rate(e);}
  }
  async function finirGeste(){
    occupe=true;
    try{await rpc('vsf_form_finir_entrainement',{p_module:CODE});await relire();occupe=false;S().n=1;S().resultat=null;x.aller('attente');}
    catch(e){rate(e);}
  }
  async function serie(v){
    var s=S();occupe=true;
    try{
      var r=await rpc('vsf_form_enregistrer_serie',{p_module:CODE,p_serie:M.series+1,p_ressenti:v,p_duree_s:null,p_point:x.pointTexte()||null});
      M.series++;s.series.push(v);occupe=false;
      if(s.rattrapage){x.aller('epate');return;}
      if(r.entrainement_ferme){await relire();x.aller('attente');return;}
      if(r.peut_finir&&s.series.length>=x.nbSeries()){await finirGeste();return;}
      x.aller(s.series.length===x.reg.min&&x.aQuiz()&&!s.qi?'quiz':'serie');
    }catch(e){rate(e);}
  }

  return {
    occupe:function(){return occupe;},
    etat:function(){return M;},
    demarrer:async function(local){await relire();await placer(local);},
    /* la reprise : tout sauf les photos */
    garder:function(){clearTimeout(minuteur);minuteur=setTimeout(function(){var s=Object.assign({},S());delete s.essai;delete s.photos;delete s.srv;delete s.consent;
      rpc('vsf_form_garder_etat',{p_module:CODE,p_ecran:s.e,p_etat:s}).catch(function(){});},1200);},
    /* true : ce geste est traité ici ; sinon la page continue comme d'habitude */
    agir:function(a){
      var p=a.split(':'),k=p[0],v=p[1],s=S();
      if(occupe)return true;
      if(k==='pariok'&&!s.pariOk){x.pariQ().forEach(function(b){var n=s.pariRep[b.id];if(n==null)return;reponse(b,n,1);noter('vsf_form_enregistrer_pari',{p_module:CODE,p_brique:b.id,p_numero:n});});}
      else if(k==='ecart'){noter('vsf_form_enregistrer_ecart',{p_module:CODE,p_oui:v==='oui'});}
      else if(k==='sqrep'&&s.sq.rep==null){var q=x.sqListe()[s.sq.i];if(q)reponse(q,v,s.sq.tour);}
      else if(k==='jrep'&&s.jr==null){var it=x.jeuListe()[s.j||0];if(it)reponse(it.q,v,1);}
      else if(k==='rep'){var t=x.trouver(v);if(t){reponse(t.b,p[2],1);if(t.type==='constat'&&['pari','tranche','choix',undefined].indexOf(t.b.champs.format)>=0)noter('vsf_form_enregistrer_estimation',{p_module:CODE,p_brique:v,p_numero:+p[2]});}}
      else if(k==='qrep'){var qq=x.quizListe()[s.qi];if(qq)reponse(qq,v,1);}
      else if(k==='vers'&&v==='serie'&&s.e==='quiz'&&s.qi>=x.quizListe().length){noter('vsf_form_enregistrer_quiz',{p_module:CODE,p_duree_s:null});}
      else if(k==='vers'&&v==='point'&&s.e==='constat'){var c=x.constatQ();if(c.length)noter('vsf_form_enregistrer_constat',{p_module:CODE,p_reponses:c.map(function(b,i){return s.constat[i]?'oui':'non';})});}
      else if(k==='vers'&&v==='video'&&s.e==='point'&&s.point!=null){noter('vsf_form_enregistrer_point',{p_module:CODE,p_point:x.pointTexte()});}
      else if(k==='sress'){finirSavoir(v);return true;}
      else if(k==='ressenti'){serie(v);return true;}
      else if(k==='fini'){finirGeste();return true;}
      else if(k==='envoyer'){deposer();return true;}
      else if(k==='mois'){s.vu1=true;s.n=2;s.rattrapage=false;s.rdv=(preuve(2)||{}).ouvre_le;x.aller('attente');return true;}
      else if(k==='epater'){s.srv=null;s.res=null;s.eSel=null;s.eDebut[s.n]=false;s.eFin[s.n]=null;x.aller('s_epate');return true;}
      else if(k==='ecommence'){commencerEpate();return true;}
      else if(k==='reprendre'){if(!s.srv)commencerEpate();return true;}
      else if(k==='evalider'){
        var qe=s.srv&&s.srv.questions[0];if(!qe||s.eSel==null)return true;occupe=true;
        rpc('vsf_form_epate_repondre',{p_essai:s.srv.essai,p_question:qe.brique,p_choix:s.eSel}).then(function(){s.srv.questions.shift();s.srv.repondues++;s.eSel=null;occupe=false;x.dessiner();}).catch(rate);return true;}
      else if(k==='terminer'){
        if(!s.srv)return true;occupe=true;
        rpc('vsf_form_epate_terminer',{p_essai:s.srv.essai}).then(async function(r){
          s.res={n:r.numero,bonnes:r.bonnes,total:r.total,reussi:r.reussi,revue:(r.revue||[]).map(function(w){return {q:w.question,ton:w.ton_choix,juste:w.juste,bonne:w.bonne_reponse,retour:w.retour||''};})};
          s.eFin[r.numero]={reussi:r.reussi};s.srv=null;if(r.reussi&&r.numero===1)s.n=2;await relire();if(r.prochain_rendez_vous)s.rdv=r.prochain_rendez_vous;occupe=false;x.aller('s_resultat');}).catch(rate);return true;}
      else if(k==='revoir'){occupe=true;rpc('vsf_form_finir_savoir',{p_module:CODE}).then(async function(){await relire();s.res=null;s.eFin[s.n]=null;s.eDebut[s.n]=false;occupe=false;x.aller('s_attente');}).catch(rate);return true;}
      return false;
    }
  };
};
