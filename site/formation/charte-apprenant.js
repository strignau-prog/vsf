/* La charte des écrans APPRENANT (27 déc.) : les morceaux communs à l'aperçu du constructeur et à la leçon de l'apprenant.
   Aucun nom ni image en dur : tout vient des réglages de charte de l'atelier (theme.apprenant). Sans ces réglages, rien ne change. */
(function(){
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
var FL_G='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
var FL_D='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
var BASE='',T=null,N=0;
/* le thème de l'atelier ; base = le chemin jusqu'à la racine du site (« ../ » depuis formation/) */
function regler(theme,base){
  BASE=base||'';T=theme&&theme.apprenant?theme:null;
  if(!T)return false;
  var a=T.apprenant,url=function(k){return a[k]?'url("'+new URL(BASE+a[k],location.href).href+'")':'none';};
  var v={'--ca-kraft':url('kraft'),'--ca-papier':url('papier'),'--ca-rouge':T.accent,'--ca-sable':T.secondaire,'--ca-fond':T.fond_clair,
    '--ca-r':T.arrondi_carte_px?T.arrondi_carte_px+'px':null,'--ca-rb':T.arrondi_bouton_px?T.arrondi_bouton_px+'px':null};
  var css=Object.keys(v).filter(function(k){return v[k];}).map(function(k){return k+':'+v[k];}).join(';');
  var st=document.getElementById('ca-vars')||document.head.appendChild(Object.assign(document.createElement('style'),{id:'ca-vars'}));
  st.textContent='.ca{'+css+'}';
  return true;
}
function img(k){var a=T&&T.apprenant;return a&&a[k]?esc(BASE+a[k]):'';}
function balise(k,cls,alt){var u=img(k);return u?'<img class="'+cls+'" src="'+u+'" alt="'+esc(alt||'')+'">':'';}
/* « L'anglaise : pleins et déliés » → « L'anglaise » */
function court(titre){return String(titre||'').split(/\s*[:—(]\s*/)[0].trim()||String(titre||'');}
/* la grande lettre de fond : l'initiale du premier mot qui compte */
function initiale(titre){var s=court(titre).replace(/^(l|d)[’']/i,'').replace(/^(le|la|les|un|une|des|du|de|mon|ma|mes|ton|ta|tes)\s+/i,'');return (s.charAt(0)||'A').toUpperCase();}
function lettre(l,question){
  var id='ca-h'+(++N);
  return '<svg class="ca-lettre'+(question?' q_':'')+'" viewBox="0 0 380 470" aria-hidden="true"><defs><pattern id="'+id+'" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="7" stroke="#3a3a3a" stroke-width="1.6"/></pattern></defs>'+
    '<text x="190" y="440" text-anchor="middle" font-family="Fjalla One,Impact,sans-serif" font-size="520" fill="url(#'+id+')" stroke="#3a3a3a" stroke-width="2.5">'+esc(question?'?':l)+'</text></svg>';
}
/* A · I · M · É : moments = [[classe, attributs]] ; des boutons si on peut y naviguer */
function aime(moments){
  return '<p class="ca-aime">'+['A','I','M','É'].map(function(l,i){var m=moments[i]||{},t=m.attr!=null?'button type="button" '+m.attr:'span';return '<'+t+' class="'+(m.cls||'')+'">'+l+'</'+t.split(' ')[0]+'>';}).join('<i> · </i>')+'</p>';
}
function haut(moments,retourAttr){
  return '<div class="ca-cadre"></div>'+balise('monogramme','ca-mono','Monogramme de l’atelier')+
    '<div class="ca-haut"><button type="button" class="ca-retour" aria-label="Écran précédent" '+(retourAttr==null?'disabled':retourAttr)+'>'+FL_G+'</button>'+aime(moments)+'</div>';
}
function pied(theme,titre,n){return '<p class="ca-pied">'+esc([theme,court(titre),n].filter(Boolean).join(' | '))+'</p>';}
function bouton(texte,attr,fleche){return '<button type="button" class="ca-btn" '+(attr||'')+'>'+esc(texte)+(fleche===false?'':' '+FL_D)+'</button>';}
var ORD=['1ER MOMENT','2E MOMENT','3E MOMENT','4E MOMENT'];
function sceau(i){
  var id='ca-arc'+(++N);
  return '<div class="ca-sceau"><svg viewBox="0 0 110 104" aria-hidden="true"><path id="'+id+'" d="M 14 66 A 41 41 0 0 1 96 66" fill="none"/><text font-family="Source Code Pro, monospace" font-size="10" font-weight="700" letter-spacing="2" fill="#1a1a1a"><textPath href="#'+id+'" startOffset="50%" text-anchor="middle">'+ORD[i]+'</textPath></text></svg>'+balise('monogramme','','')+'</div>';
}
function feuille(dans,h){
  return balise('autocollant_2','ca-s1')+'<div class="ca-feuille">'+balise('carnet','ca-carnet')+
    '<svg class="ca-coins" viewBox="0 0 300 '+h+'" preserveAspectRatio="none" aria-hidden="true"><path d="M13,1 H287 A12,12 0 0 0 299,13 V'+(h-13)+' A12,12 0 0 0 287,'+(h-1)+' H13 A12,12 0 0 0 1,'+(h-13)+' V13 A12,12 0 0 0 13,1 Z"/></svg>'+
    '<div class="ca-dans">'+dans+'</div></div>'+balise('autocollant_1','ca-s2');
}
/* l'ouverture de la leçon : {theme, titre, niveau, phrase, moment, attr du bouton} */
function ouverture(o){
  var t=String(o.titre||''),m=t.split(/\s*:\s*/),h=m.length>1?esc(m[0])+' :<br>'+esc(m.slice(1).join(' : ')):esc(t);
  return feuille('<p class="ca-theme">'+esc(o.theme||'')+'</p><div class="ca-trait"></div><h1'+(t.length>34?' class="long"':'')+'>'+h+'</h1>'+
    '<p class="ca-n">4 moments'+(o.niveau?' · niveau '+esc(o.niveau):'')+'</p>'+(o.phrase?'<p class="ca-phrase">'+esc(o.phrase)+'</p>':'')+
    '<div class="ca-trait2"></div><p class="ca-aime2"><span>A</span> · I · M · É</p>'+sceau(o.moment||0),456)+bouton('Commencer',o.attr);
}
/* la fin d'une séance : {titre, momentNom, moment, phrase, suite, attr} */
function fin(o){
  return feuille('<p class="ca-theme">'+esc(court(o.titre))+' · '+esc(o.momentNom)+'</p><div class="ca-trait"></div><h1>Fin de<br>séance</h1>'+
    (o.phrase?'<p class="ca-phrase">'+esc(o.phrase)+'</p>':'')+(o.suite?'<div class="ca-trait2"></div><p class="ca-n" style="margin:0">Prochaine séance</p><p class="ca-phrase" style="margin-top:6px">'+esc(o.suite)+'</p>':'')+sceau(o.moment),386)+
    bouton('Retour à mon parcours',o.attr,false);
}
/* la première phrase d'un texte, si elle est courte */
function phrase(texte){var p=String(texte||'').split(/(?<=[.!?])\s+/)[0]||'';return p.length<=95?p:'';}
/* « 1. … 2. … » → une ligne par étape */
function etapes(texte){return String(texte||'').split(/(?=(?:^|\s)\d\.\s)/).map(function(s){return s.trim();}).filter(function(s){return /^\d\.\s/.test(s);});}
function points(k,n){var h='';for(var i=0;i<n;i++)h+=i===k?'● ':'<i>○</i> ';return '<p class="ca-points" aria-label="Étape '+(k+1)+' sur '+n+'">'+h.trim()+'</p>';}
function sansCompte(legende){return String(legende||'').replace(/\s+en\s+\d+\s+étapes?\s*$/i,'');}
/* toucher une image l'ouvre en grand ; toucher encore pour lire le détail */
function grand(src,alt){
  var z=document.createElement('div');z.className='ca-zoom';z.innerHTML='<img alt="'+esc(alt||'')+'"><button type="button" aria-label="Fermer">×</button>';
  z.querySelector('img').src=src;
  z.addEventListener('click',function(e){e.stopPropagation();if(e.target.tagName==='BUTTON'){z.remove();return;}z.classList.toggle('grand');});
  document.body.appendChild(z);
}
document.addEventListener('click',function(e){
  var i=e.target.closest&&e.target.closest('.ca .body .img img, .ca .body .fa img');
  if(!i||i.closest('label'))return;
  e.preventDefault();e.stopPropagation();grand(i.src,i.alt);
},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape'){var z=document.querySelector('.ca-zoom');if(z)z.remove();}});
window.CAP={duSupport:function(b){return /-support\.[a-z0-9]+$/i.test((b&&b.fichier)||'');},   /* l'image en place est-elle bien celle des supports ? */
  regler:regler,actif:function(){return !!T;},court:court,initiale:initiale,lettre:lettre,haut:haut,pied:pied,bouton:bouton,ouverture:ouverture,fin:fin,phrase:phrase,etapes:etapes,points:points,sansCompte:sansCompte,grand:grand,esc:esc};
})();
