/*
  Annonce vidéo de l'accueil de Maurice.
  La vidéo arrive de loin, se rapproche au centre de l'écran, se joue, puis se retire toute seule.
  Une croix en haut à droite (ou la touche Échap) la ferme tout de suite.
  Elle revient à chaque chargement de la page, jusqu'à la date de fin du fichier de réglage.

  Branchement :
    <script src="annonce-accueil.js" data-config="annonce-accueil.json" defer></script>
  Le fichier de réglage (JSON) :
    { "titre": "...", "video": "...mp4", "affiche": "...jpg",
      "a_partir_du": null, "jusqu_au": "2027-01-10T23:59:59+01:00" }
*/
(function () {
  'use strict';

  var script = document.currentScript;
  var CONFIG = (script && script.dataset.config) || 'annonce-accueil.json';

  var CSS = [
    '.annonce-fond{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;',
    'background:rgba(20,20,20,0);perspective:1200px;pointer-events:none;transition:background .9s ease}',
    '.annonce-fond.est-la{background:rgba(20,20,20,.45);pointer-events:auto}',
    '.annonce-cadre{position:relative;width:min(874px,36.8vw);aspect-ratio:16/9;background:#EDE6D6;',
    'box-shadow:0 24px 70px rgba(0,0,0,.45);opacity:0;filter:blur(8px);transform:translateZ(-4000px);',
    'transition:transform 1.3s cubic-bezier(.16,1,.3,1),opacity .9s ease,filter 1.1s ease}',
    '.annonce-fond.est-la .annonce-cadre{opacity:1;filter:none;transform:none}',
    '.annonce-fond.se-retire .annonce-cadre{opacity:0;filter:blur(8px);transform:translateZ(-4000px);',
    'transition:transform .9s cubic-bezier(.7,0,.84,0),opacity .8s ease .1s,filter .8s ease}',
    '.annonce-cadre video,.annonce-cadre canvas{display:block;width:100%;height:100%;object-fit:cover}',
    '.annonce-cadre canvas{position:absolute;inset:0}',
    '.annonce-croix{position:absolute;top:8px;right:8px;width:18px;height:18px;padding:0;border:0;border-radius:50%;',
    'background:rgba(255,255,255,.85);color:#141414;font:600 13px/17px Inter,Arial,sans-serif;cursor:pointer;',
    'box-shadow:0 1px 3px rgba(0,0,0,.18)}',
    '.annonce-croix::after{content:"";position:absolute;inset:-13px}',   // petite à l'œil, large sous le doigt
    '.annonce-croix:hover{background:#141414;color:#fff}',
    '.annonce-croix:focus-visible{outline:2px solid #fff;outline-offset:2px}',
    '@media (max-width:600px){.annonce-cadre{width:92vw}}',
    '@media (prefers-reduced-motion:reduce){.annonce-cadre,.annonce-fond.se-retire .annonce-cadre{transform:none;filter:none;transition:opacity .3s ease}}'
  ].join('');

  function style() {
    if (document.getElementById('annonce-accueil-style')) return;
    var s = document.createElement('style');
    s.id = 'annonce-accueil-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function dansLesDates(cfg) {
    var maintenant = new Date();
    if (cfg.a_partir_du && maintenant < new Date(cfg.a_partir_du)) return false;
    if (cfg.jusqu_au && maintenant > new Date(cfg.jusqu_au)) return false;
    return true;
  }

  function lancer(cfg) {
    if (!cfg || !cfg.video || !dansLesDates(cfg)) return;
    var ancien = document.querySelector('.annonce-fond');
    if (ancien) ancien.remove();
    style();

    var doux = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var fond = document.createElement('div');
    fond.className = 'annonce-fond';

    var cadre = document.createElement('div');
    cadre.className = 'annonce-cadre';
    cadre.setAttribute('role', 'dialog');
    cadre.setAttribute('aria-label', cfg.titre || 'Annonce');

    var video = document.createElement('video');
    video.muted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.preload = 'auto';
    if (cfg.affiche) video.poster = cfg.affiche;
    video.src = cfg.video;

    var croix = document.createElement('button');
    croix.type = 'button';
    croix.className = 'annonce-croix';
    croix.setAttribute('aria-label', 'Fermer');
    croix.textContent = '×';

    var toile = document.createElement('canvas');
    cadre.appendChild(video);
    cadre.appendChild(toile);
    cadre.appendChild(croix);
    fond.appendChild(cadre);
    document.body.appendChild(fond);

    // Le navigateur réduit mal une grande vidéo (bords en escalier) : on dessine chaque image
    // à la taille exacte de l'écran, en réduisant par paliers.
    var relais = document.createElement('canvas');
    function peindre(source, l, h) {
      var L = Math.round(cadre.offsetWidth * (window.devicePixelRatio || 1));
      var H = Math.round(L * 9 / 16);
      if (!L || !l) return;
      if (toile.width !== L || toile.height !== H) { toile.width = L; toile.height = H; }
      if (l > L * 1.4) {
        var rl = Math.max(L, Math.round(l / 2)), rh = Math.round(rl * h / l);
        if (relais.width !== rl || relais.height !== rh) { relais.width = rl; relais.height = rh; }
        var r = relais.getContext('2d');
        r.imageSmoothingQuality = 'high';
        r.drawImage(source, 0, 0, rl, rh);
        source = relais;
      }
      var x = toile.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(source, 0, 0, L, H);
    }
    var partie = false;
    if (cfg.affiche) {
      var affiche = new Image();
      affiche.onload = function () { if (!partie) peindre(affiche, affiche.naturalWidth, affiche.naturalHeight); };
      affiche.src = cfg.affiche;
    }
    function suivreImage() {
      if (!fond.isConnected) return;
      if (video.currentTime > 0 && video.readyState >= 2) { partie = true; peindre(video, video.videoWidth, video.videoHeight); }
      requestAnimationFrame(suivreImage);
    }
    requestAnimationFrame(suivreImage);

    var arrivee = false;
    var fini = false;
    var minuteurs = [];

    function retirer() {
      if (fini) return;
      fini = true;
      minuteurs.forEach(clearTimeout);
      document.removeEventListener('keydown', surTouche);
      try { video.pause(); } catch (e) {}
      fond.classList.remove('est-la');
      fond.classList.add('se-retire');
      setTimeout(function () { fond.remove(); }, doux ? 350 : 950);
    }

    function surTouche(e) {
      if (e.key === 'Escape') retirer();
    }

    function arriver() {
      if (arrivee || fini) return;
      arrivee = true;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { fond.classList.add('est-la'); });
      });
      minuteurs.push(setTimeout(function () {
        var p = video.play();
        if (p && p.catch) p.catch(function () { /* lecture refusée : la croix reste là */ });
      }, doux ? 300 : 1300));
      croix.focus({ preventScroll: true });
    }

    croix.addEventListener('click', retirer);
    document.addEventListener('keydown', surTouche);
    video.addEventListener('ended', function () { minuteurs.push(setTimeout(retirer, 800)); });
    video.addEventListener('error', function () { fini = true; fond.remove(); });
    video.addEventListener('canplay', arriver, { once: true });
    minuteurs.push(setTimeout(arriver, 2500));   // si la vidéo tarde, on part avec l'affiche
    minuteurs.push(setTimeout(retirer, 30000));  // garde-fou : jamais plus de 30 s à l'écran
  }

  function charger() {
    fetch(CONFIG, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(lancer)
      .catch(function () { /* pas de réglage : pas d'annonce */ });
  }

  window.annonceAccueil = { charger: charger, lancer: lancer };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', charger);
  else charger();
})();
