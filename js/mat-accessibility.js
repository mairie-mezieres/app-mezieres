/* ════════════════════════════════════════════════════════════
   MAT — Accessibilité & Personnalisation v3.7.0
   Thèmes, tailles, contraste, TTS, onboarding, badge
   ════════════════════════════════════════════════════════════ */

const ACC_KEY = 'mat_accessibility';
// Thème appliqué tant que l'habitant n'en a pas choisi un (v4.132 : bleu).
// ⛔ Garder en phase avec le script anti-flash d'index.html.
const MAT_THEME_DEFAUT = 'bleu';

function loadAccessibilite() {
  // matStore.get : parse safe, removeItem auto si JSON corrompu (évite que
  // la même clé bloque le chargement à chaque lancement).
  const saved = matStore.get(ACC_KEY, {}) || {};
  try {
    if (saved.fontSize)  applyFontSize(saved.fontSize, false);
    if (saved.contrast)  applyContrast(true, false);
    if (saved.touch)     applyTouch(true, false);
    if (saved.spacing)   applySpacing(true, false);
    if (saved.tts)       { _ttsEnabled = true; }
    if (saved.contextHelp === true) toggleContextHelp(true, false); else toggleContextHelp(false, false);
    // Sans choix enregistré : thème par défaut, SANS l'écrire (sinon le
    // défaut se figerait chez l'habitant et un futur changement de défaut
    // ne lui parviendrait plus).
    setTheme(saved.theme || MAT_THEME_DEFAUT, !!saved.theme);
    if (saved.noHeader)  toggleNoHeader(true);
    if (saved.noWidgets) toggleNoWidgets(true);
    if (saved.colorblind) toggleColorblind(true, false);
  } catch(e) {}
}

function saveAccessibilite() {
  const html = document.documentElement;
  const theme = html.classList.contains('theme-sombre') ? 'sombre' : html.classList.contains('theme-bleu') ? 'bleu' : 'vert';
  localStorage.setItem(ACC_KEY, JSON.stringify({
    fontSize: html.classList.contains('font-xl') ? 'xl' : html.classList.contains('font-large') ? 'large' : 'normal',
    contrast: html.classList.contains('high-contrast'),
    touch:    html.classList.contains('large-touch'),
    spacing:  html.classList.contains('line-spacing'),
    tts:      _ttsEnabled,
    contextHelp: _ctxEnabled,
    theme,
    noHeader:   html.classList.contains('no-header'),
    noWidgets:  html.classList.contains('no-widgets'),
    colorblind: html.classList.contains('colorblind-mode'),
  }));
}

function applyFontSize(size, save=true) {
  const html = document.documentElement;
  html.classList.remove('font-large', 'font-xl');
  if (size === 'large') html.classList.add('font-large');
  if (size === 'xl')    html.classList.add('font-xl');
  ['normal','large','xl'].forEach(s => {
    const btn = document.getElementById('acc-' + s);
    // RGAA 10.9 — l'état sélectionné ne peut pas être donné par la seule
    // apparence : aria-pressed le rend perceptible au lecteur d'écran.
    if (btn) { btn.classList.toggle('on', s === size); btn.setAttribute('aria-pressed', String(s === size)); }
  });
  if (save) saveAccessibilite();
}

function applyContrast(on, save=true) {
  document.documentElement.classList.toggle('high-contrast', on);
  const el = document.getElementById('acc-contrast-toggle');
  if (el) el.checked = on;
  if (save) saveAccessibilite();
}

function applyTouch(on, save=true) {
  document.documentElement.classList.toggle('large-touch', on);
  const el = document.getElementById('acc-touch-toggle');
  if (el) el.checked = on;
  if (save) saveAccessibilite();
}

function applySpacing(on, save=true) {
  document.documentElement.classList.toggle('line-spacing', on);
  const el = document.getElementById('acc-spacing-toggle');
  if (el) el.checked = on;
  if (save) saveAccessibilite();
}

function setFontSize(size)       { applyFontSize(size); }
function toggleContrast(checked) { applyContrast(checked); }
function toggleTouch(checked)    { applyTouch(checked); }
function toggleSpacing(checked)  { applySpacing(checked); }

function toggleColorblind(on, save=true) {
  document.documentElement.classList.toggle('colorblind-mode', on);
  const el = document.getElementById('acc-colorblind-toggle');
  if (el) el.checked = on;
  if (save) saveAccessibilite();
}

function toggleTTS(on) {
  _ttsEnabled = on;
  if (!on) ttsStop();
  saveAccessibilite();
  if (on && 'speechSynthesis' in window) speechSynthesis.getVoices();
}

// ── Thèmes de personnalisation ────────────────────────────
function setTheme(theme, save=true) {
  const html = document.documentElement;
  html.classList.remove('theme-bleu','theme-sombre');
  if (theme !== 'vert') html.classList.add('theme-' + theme);
  ['vert','bleu','sombre'].forEach(t => {
    const btn = document.getElementById('theme-' + t);
    if (btn) { btn.classList.toggle('on', t === theme); btn.setAttribute('aria-pressed', String(t === theme)); }
  });
  if (save) saveAccessibilite();
}

function toggleNoHeader(on) {
  document.documentElement.classList.toggle('no-header', on);
  const el = document.getElementById('acc-noheader-toggle');
  if (el) el.checked = on;
  saveAccessibilite();
}

function toggleNoWidgets(on) {
  document.documentElement.classList.toggle('no-widgets', on);
  const el = document.getElementById('acc-nowidgets-toggle');
  if (el) el.checked = on;
  saveAccessibilite();
}

// ── Aide contextuelle ─────────────────────────────────────
let _ctxEnabled = false;
const CTX_TEXTS = {
  mel: {title:"Aide rapide", text:"Posez votre question comme si vous parliez à la mairie. Exemple : horaires, clôture, déchets, fibre ou agenda."},
  signal: {title:"Conseil utile", text:"Choisissez une catégorie, ajoutez une photo si besoin, puis envoyez. La description et la position GPS restent facultatives."},
  contact: {title:"Besoin d'aide ?", text:"Pour une urgence communale, utilisez Signalement. Pour une demande générale, appelez la mairie ou laissez un message."}
};
let _ctxDismissed = {};
function dismissContextHelp(key){
  _ctxDismissed[key] = true;
  renderContextHelp(key);
}
function renderContextHelp(key){
  const el=document.getElementById('ctx-'+key);
  if(!el) return;
  const data=CTX_TEXTS[key];
  if(!_ctxEnabled || !data || _ctxDismissed[key]){el.classList.remove('show'); el.innerHTML=''; return;}
  el.innerHTML=`<div class="ctx-head"><span class="ctx-ico">💡</span><div class="ctx-title">${data.title}</div><button type="button" class="ctx-close" aria-label="Fermer l'aide" onclick="dismissContextHelp('${key}')">✕</button></div><div class="ctx-text">${data.text}</div>`;
  el.classList.add('show');
}
function refreshAllContextHelp(){ ['mel','signal','contact'].forEach(function(key){ _ctxDismissed[key]=false; renderContextHelp(key); }); }
function toggleContextHelp(on, save=true){
  _ctxEnabled = on;
  const el=document.getElementById('acc-ctx-toggle');
  if(el) el.checked = on;
  if(on){ _ctxDismissed = {}; }
  refreshAllContextHelp();
  if(save) saveAccessibilite();
}

// ── Ouverture overlay accessibilité ──────────────────────
function openAccessibilite() {
  openOv('accessibilite');
  const html = document.documentElement;
  const size = html.classList.contains('font-xl') ? 'xl' : html.classList.contains('font-large') ? 'large' : 'normal';
  ['normal','large','xl'].forEach(s => {
    const btn = document.getElementById('acc-' + s);
    // RGAA 10.9 — l'état sélectionné ne peut pas être donné par la seule
    // apparence : aria-pressed le rend perceptible au lecteur d'écran.
    if (btn) { btn.classList.toggle('on', s === size); btn.setAttribute('aria-pressed', String(s === size)); }
  });
  const ct = document.getElementById('acc-contrast-toggle');
  const tt = document.getElementById('acc-touch-toggle');
  const st = document.getElementById('acc-spacing-toggle');
  if (ct) ct.checked = html.classList.contains('high-contrast');
  if (tt) tt.checked = html.classList.contains('large-touch');
  if (st) st.checked = html.classList.contains('line-spacing');
  const ttsEl = document.getElementById('acc-tts-toggle');
  if (ttsEl) ttsEl.checked = _ttsEnabled;
  const ctxEl = document.getElementById('acc-ctx-toggle');
  if (ctxEl) ctxEl.checked = _ctxEnabled;
  const html2 = document.documentElement;
  const theme = html2.classList.contains('theme-sombre') ? 'sombre' : html2.classList.contains('theme-bleu') ? 'bleu' : 'vert';
  ['vert','bleu','sombre'].forEach(t => { const b = document.getElementById('theme-'+t); if(b) { b.classList.toggle('on', t===theme); b.setAttribute('aria-pressed', String(t===theme)); } });
  const nh = document.getElementById('acc-noheader-toggle');
  const nw = document.getElementById('acc-nowidgets-toggle');
  const cb = document.getElementById('acc-colorblind-toggle');
  if (nh) nh.checked = html2.classList.contains('no-header');
  if (nw) nw.checked = html2.classList.contains('no-widgets');
  if (cb) cb.checked = html2.classList.contains('colorblind-mode');
  try { if (typeof checkNotifToggles === 'function') checkNotifToggles(); } catch(_) {}
}

/* Ouvre l'écran Accessibilité ET déplie la déclaration, depuis la mention
   obligatoire du pied de page (décret n° 2019-768).
   ⚠️ Le contenu de cet écran est monté paresseusement (`data-lazy-ov`) :
   `#decl-a11y` n'existe PAS avant l'appel à openAccessibilite(). D'où la
   recherche APRÈS ouverture, et une seconde tentative à la frame suivante —
   sans quoi la mention ouvrirait l'écran sans jamais déplier ce qu'elle
   annonce, et le seul contrôle possible serait « l'écran s'ouvre », qui ne
   prouve rien. */
function openDeclarationA11y() {
  openAccessibilite();
  const deplier = () => {
    const d = document.getElementById('decl-a11y');
    if (!d) return false;
    d.open = true;
    d.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return true;
  };
  if (!deplier()) requestAnimationFrame(() => { requestAnimationFrame(deplier); });
}

function resetAccessibilite() {
  applyFontSize('normal', false);
  applyContrast(false, false);
  applyTouch(false, false);
  applySpacing(false, false);
  _ttsEnabled = false;
  _ctxEnabled = false;
  ttsStop();
  setTheme(MAT_THEME_DEFAUT, false);
  toggleNoHeader(false);
  toggleNoWidgets(false);
  toggleColorblind(false, false);
  localStorage.removeItem(ACC_KEY);
  openAccessibilite();
}

// ── Badge icône PWA ─────────────────────────────────────
function updateAppBadge(count) {
  if (!('setAppBadge' in navigator)) return;
  const saved = JSON.parse(localStorage.getItem(ACC_KEY) || '{}');
  if (saved.badgeNotif === false) return;
  if (count > 0) navigator.setAppBadge(count).catch(() => {});
  else navigator.clearAppBadge().catch(() => {});
}
function toggleBadgeNotif(on) {
  const saved = JSON.parse(localStorage.getItem(ACC_KEY) || '{}');
  saved.badgeNotif = on;
  localStorage.setItem(ACC_KEY, JSON.stringify(saved));
  if (!on && 'clearAppBadge' in navigator) navigator.clearAppBadge().catch(() => {});
}

// ── Onboarding ─────────────────────────────────────────
const OB_KEY = 'mat_onboarded_v3';
const OB_FEATURES = [
  { ico:'🏛️', title:`Mairie & Contact`, desc:`Accédez aux coordonnées de la mairie, aux horaires d'ouverture et contactez vos élus directement.`, sel:'.top-mairie', selDesktop:'#dsk-mairie' },
  { ico:'🌤️', title:`Météo locale`, desc:`Météo en temps réel pour Mézières avec alertes Météo-France intégrées.`, sel:'.top-meteo', selDesktop:'.d-meteo-card' },
  { ico:'🚌', title:`Bus & Carburant`, desc:`Horaires en temps réel du bus Rémi ligne 8, et prix des carburants SP95 et Diesel dans les stations locales.`, sel:'.bus-strip.bus-half', selDesktop:'#dsk-bus' },
  { ico:'👩‍💼', title:`MEL — Assistante IA`, desc:`Posez toutes vos questions : démarches, urbanisme, école, déchets, horaires… MEL répond 24h/24.`, sel:'button[onclick="openMel()"]', selDesktop:'.d-mel-cta-panel' },
  { ico:'🔔', title:`Actualités communales`, desc:`Recevez les dernières infos de la mairie et abonnez-vous aux notifications push pour ne rien manquer.`, sel:'button[onclick="openNotifs()"]', selDesktop:'#dsk-actus' },
  { ico:'💡', title:`Vos idées`, desc:`Partagez vos idées pour améliorer la commune. Votez pour les propositions des habitants !`, sel:'button[onclick="openIdees()"]' },
  { ico:'🚨', title:`Signalement citoyen`, desc:`Voirie abîmée, lampadaire en panne ? Signalez-le en quelques secondes, anonymement.`, sel:'button[onclick="openSignal()"]', selDesktop:'#dsk-signal' },
  { ico:'📅', title:`Agenda`, desc:`Consultez toutes les manifestations de la commune. Ne manquez plus aucun événement !`, sel:'button[onclick="openAgenda()"]' },
  { ico:'🎭', title:`Sorties locales`, desc:`Randonnées pédestres autour de Mézières et événements culturels dans un rayon de 20 km : concerts, expos, marchés, fêtes de village.`, sel:'button[onclick="openEventsLocaux()"]', selDesktop:'.d-rando-banner' },
  { ico:'⚙️', title:`Personnalisation`, desc:`Thème sombre, taille de texte, contraste élevé… Adaptez l\'appli à vos besoins.`, sel:'button[onclick="openAccessibilite()"]', selDesktop:'.d-nav-acc', scrollTop:true },
];
let _obStep = 0;
let _obDrawToken = 0;       // invalidé à chaque changement d'étape (stoppe les repositionnements obsolètes)
let _obReposition = null;   // handler de repositionnement actif (pour cleanup)
let _obLiberer = null;      // piège à focus de la présentation (matDialogue)

// RGAA 7.1 / 12.9 — la présentation recouvre tout l'écran : c'est une fenêtre
// modale. Rôle et nom, focus sur « Découvrir l'appli », Tab qui y reste, Échap
// qui la passe (comme le bouton « Passer »). ⛔ ADR-0032 : matDialogue vit
// dans mat-utils.js — garde typeof, la présentation marche sans lui.
function _obClavier() {
  const ob = document.getElementById('mat-onboarding');
  if (!ob) return;
  ob.setAttribute('role', 'dialog');
  ob.setAttribute('aria-modal', 'true');
  ob.setAttribute('aria-label', 'Présentation de l’application MAT');
  if (_obLiberer) _obLiberer(false);
  _obLiberer = (typeof matDialogue === 'function') ? matDialogue(ob, obSkip) : null;
  const premier = ob.querySelector('#ob-step-0 button');
  try { if (premier) premier.focus({ preventScroll: true }); } catch (_) {}
}

function initOnboarding() {
  if (localStorage.getItem(OB_KEY)) return;
  if (localStorage.getItem('mat_accessibility')) { localStorage.setItem(OB_KEY, '1'); return; }
  if (new URLSearchParams(location.search).get('_lh') === '1') { localStorage.setItem(OB_KEY, '1'); return; }
  _obStep = 0;
  buildOnboardingDOM();
  document.getElementById('mat-onboarding').style.display = 'flex';
  document.body.style.overflow = 'hidden';
  _obClavier();
}

function relancerOnboarding() {
  localStorage.removeItem(OB_KEY);
  _obStep = 0;
  buildOnboardingDOM();
  document.getElementById('mat-onboarding').style.display = 'flex';
  document.body.style.overflow = 'hidden';
  _obClavier();
}

function buildOnboardingDOM() {
  let ob = document.getElementById('mat-onboarding');
  if (!ob) { ob = document.createElement('div'); ob.id = 'mat-onboarding'; document.body.appendChild(ob); }
  const total = OB_FEATURES.length + 1;
  const dots = Array.from({length:total},(_,i)=>`<div id="ob-dot-${i}" style="width:7px;height:7px;border-radius:50%;background:${i===0?'#fff':'rgba(255,255,255,0.35)'};transition:all 0.3s;flex-shrink:0;"></div>`).join('');
  ob.innerHTML = `
    <div id="ob-step-0" style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:28px 24px;text-align:center;gap:18px;">
      <!-- ⛔ DEUX BOGUES TENAIENT SUR CETTE LIGNE, ET AUCUN NE SE VOYAIT.
           1. Le chemin n'avait pas son dossier : « MAT-explique.webp » au lieu
              de « img/MAT-explique.webp ». L'illustration d'accueil du parcours
              guidé — la toute première image qu'un habitant voit — n'a donc
              JAMAIS pu s'afficher.
           2. Le repli onerror ne se désarmait pas, et repartait sur un chemin
              lui aussi sans dossier : 404 → onerror → même 404 → onerror…
              836 requêtes en 5 secondes, mesurées. Le nombre de requêtes est
              une entrée du calcul de l'éco-index.
           Partout ailleurs dans le dépôt, le motif est this.onerror=null;
           AVANT la réaffectation. C'est ce qui empêche la boucle.
           ⚠️ Ce bloc est une chaîne gabarit : pas d'accent grave ici, il la
           terminerait. -->
      <img src="img/MAT-explique.webp" alt="MAT" style="width:130px;height:130px;object-fit:contain;filter:drop-shadow(0 8px 24px rgba(0,0,0,0.5));animation:obBounce 2.2s ease infinite;" onerror="this.onerror=null;this.src='img/MAT%20et%20MEL.webp'">
      <div style="color:#fff;font-family:'Grape Nuts',cursive;font-size:2.2rem;">Bienvenue !</div>
      <div style="color:rgba(255,255,255,0.88);font-size:0.88rem;line-height:1.7;max-width:320px;">
        <p style="margin:0 0 1em">Je suis <strong style="color:#c9f0d1;">MAT</strong>, le majordome numérique de <strong style="color:#c9f0d1;">Mézières-lez-Cléry</strong>.</p>
        <p style="margin:0 0 1em">Votre application municipale : actualités, signalements, agenda, météo et bien plus.</p>
        <p style="margin:0"><em style="color:rgba(255,255,255,0.5);font-size:0.76rem;">Laissez-moi vous présenter l'application.</em></p>
      </div>
      <button onclick="obNext()" style="background:linear-gradient(135deg,var(--leaf,#16a34a),var(--sage,#22c55e));color:#fff;border:none;border-radius:16px;padding:15px 36px;font-family:'Nunito',sans-serif;font-size:0.94rem;font-weight:900;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,0.3);">Découvrir l'appli →</button>
      <button onclick="obSkip()" style="background:none;border:none;color:rgba(255,255,255,0.45);font-family:'Nunito',sans-serif;font-size:0.78rem;cursor:pointer;padding:4px 12px;text-decoration:underline;text-underline-offset:3px;">Passer</button>
    </div>
    <div id="ob-feature-card" style="display:none;position:fixed;bottom:0;left:0;right:0;padding:18px 20px calc(20px + env(safe-area-inset-bottom,0px));background:linear-gradient(0deg,rgba(13,43,26,0.97) 70%,transparent);z-index:10002;text-align:center;">
      <div id="ob-feat-ico" aria-hidden="true" style="font-size:2.8rem;margin-bottom:8px;"></div>
      <div id="ob-feat-title" style="color:#fff;font-size:1.05rem;font-weight:900;font-family:'Nunito',sans-serif;margin-bottom:6px;"></div>
      <div id="ob-feat-desc" style="color:rgba(255,255,255,0.8);font-size:0.82rem;line-height:1.6;margin-bottom:16px;max-width:340px;margin-left:auto;margin-right:auto;"></div>
      <button id="ob-next-btn" onclick="obNext()" aria-describedby="ob-feat-title ob-feat-desc" style="background:linear-gradient(135deg,var(--leaf,#16a34a),var(--sage,#22c55e));color:#fff;border:none;border-radius:14px;padding:13px 30px;font-family:'Nunito',sans-serif;font-size:0.88rem;font-weight:900;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,0.3);">Suivant →</button>
    </div>
    <div id="ob-overlay-dark" style="display:none;position:fixed;inset:0;pointer-events:none;z-index:10001;">
      <svg id="ob-svg" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;"></svg>
      <div id="ob-finger" style="position:absolute;font-size:2rem;animation:obFinger 1s ease infinite;pointer-events:none;display:none;">👆</div>
    </div>
    <div id="ob-progress-bar-wrap" style="display:none;position:fixed;top:0;left:0;right:0;z-index:10003;padding:env(safe-area-inset-top,0px) 16px 0;pointer-events:none;">
      <div style="display:flex;align-items:center;gap:10px;padding:10px 0;pointer-events:all;">
        <div style="flex:1;height:3px;background:rgba(255,255,255,0.2);border-radius:2px;overflow:hidden;">
          <div id="ob-progress-fill" style="height:100%;background:linear-gradient(90deg,var(--leaf,#16a34a),var(--sage,#22c55e));border-radius:2px;transition:width 0.4s ease;width:0%"></div>
        </div>
        <button onclick="obSkip()" style="background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.25);color:rgba(255,255,255,0.75);border-radius:8px;padding:5px 12px;font-family:'Nunito',sans-serif;font-size:0.7rem;font-weight:800;cursor:pointer;pointer-events:all;">Passer</button>
      </div>
      <div style="display:flex;gap:6px;justify-content:center;padding-bottom:6px;" id="ob-dots">${dots}</div>
    </div>
  `;
  ob.style.cssText = 'display:flex;position:fixed;inset:0;z-index:10000;background:linear-gradient(160deg,var(--forest,#0d2b1a) 0%,var(--leaf,#1a3d2b) 100%);flex-direction:column;';
  ob.addEventListener('click', function(e){ if(e.target === ob) obFinish(); });
}

async function obNext() {
  _obStep++;
  const total = OB_FEATURES.length + 1;
  if (_obStep >= total) { obFinish(); return; }
  await showObFeature(_obStep - 1);
  const pct = (_obStep / (total - 1)) * 100;
  const fill = document.getElementById('ob-progress-fill');
  if (fill) fill.style.width = pct + '%';
  for (let i = 0; i < total; i++) {
    const dot = document.getElementById('ob-dot-' + i);
    if (dot) dot.style.background = i < _obStep ? 'var(--sage,#22c55e)' : i === _obStep ? '#fff' : 'rgba(255,255,255,0.35)';
  }
}

// Retourne le premier élément rendu (non caché) parmi tous les matches du sélecteur.
// offsetWidth/offsetHeight == 0 détecte display:none sur l'élément ET ses ancêtres.
function obFirstVisible(sel) {
  if (!sel) return null;
  const all = document.querySelectorAll(sel);
  for (const el of all) {
    if (el.offsetWidth > 0 || el.offsetHeight > 0) return el;
  }
  return all[0] || null;
}

async function showObFeature(idx) {
  const f = OB_FEATURES[idx];
  if (!f) { obFinish(); return; }
  // Changement d'étape : invalider tout repositionnement en cours et détacher
  // ses écouteurs avant de reconstruire le spotlight pour la nouvelle cible.
  _obDrawToken++;
  if (_obReposition) {
    window.removeEventListener('load', _obReposition);
    document.removeEventListener('load', _obReposition, true);
    _obReposition = null;
  }
  document.getElementById('ob-step-0').style.display = 'none';
  document.getElementById('ob-progress-bar-wrap').style.display = '';
  const card = document.getElementById('ob-feature-card');
  card.style.display = '';
  document.getElementById('ob-feat-ico').textContent = f.ico;
  document.getElementById('ob-feat-title').textContent = f.title;
  document.getElementById('ob-feat-desc').textContent = f.desc;
  const btn = document.getElementById('ob-next-btn');
  if (btn) btn.textContent = idx < OB_FEATURES.length - 1 ? 'Suivant →' : 'Terminer ✓';
  // Le bouton de l'accueil vient d'être masqué : sans ceci, le focus tombe
  // hors de la fenêtre. Sa description (titre + texte de l'étape) est lue.
  try { if (btn) btn.focus({ preventScroll: true }); } catch (_) {}
  card.style.transform = 'translateY(28px)'; card.style.opacity = '0';
  card.style.transition = 'transform 0.35s cubic-bezier(0.34,1.56,0.64,1),opacity 0.25s ease';
  requestAnimationFrame(() => requestAnimationFrame(() => { card.style.transform = 'translateY(0)'; card.style.opacity = '1'; }));
  const ob = document.getElementById('mat-onboarding');
  ob.style.background = 'transparent';
  const darkOverlay = document.getElementById('ob-overlay-dark');
  const svg = document.getElementById('ob-svg');
  const finger = document.getElementById('ob-finger');
  darkOverlay.style.display = '';

  const isDesktop = window.innerWidth >= 1024;
  let el = null;
  // Sur desktop : priorité au sélecteur desktop ; sur mobile : priorité au sélecteur mobile
  if (isDesktop && f.selDesktop) el = document.querySelector(f.selDesktop);
  if (!el) el = obFirstVisible(f.sel);
  if (!el && f.selDesktop) el = document.querySelector(f.selDesktop);

  if (el) {
    // Déverrouiller le scroll, calculer la position cible et scroller instantanément.
    // behavior:'smooth' + setTimeout est non fiable sur Android (toolbar Chrome, scroll non terminé).
    document.body.style.overflow = '';
    const preRect = el.getBoundingClientRect();
    const targetY = Math.max(0,
      window.scrollY + preRect.top - window.innerHeight / 2 + preRect.height / 2
    );
    window.scrollTo({ top: targetY, behavior: 'instant' });
    // Double RAF : garantit que le navigateur a repeint avant de lire les coordonnées.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    document.body.style.overflow = 'hidden'; // verrouiller à la nouvelle position
    obDrawSpotlight(el, f);

    // Sur connexion lente, les images au-dessus (header, vignettes actus) se
    // chargent APRÈS ce premier calcul et décalent le contenu vers le bas : le
    // trou se retrouverait alors sur la mauvaise carte (ex. Entreprises au lieu
    // de Sorties locales). On replace donc le spotlight tant que l'étape est
    // affichée — à chaque image qui finit de charger (capture des events 'load',
    // qui ne bouillonnent pas) et via quelques recalculs différés.
    const token = _obDrawToken;
    const reposition = function() {
      if (token !== _obDrawToken) return; // étape changée → on arrête
      const r = el.getBoundingClientRect();
      // Recentre si l'élément a dérivé du centre suite au reflow, puis redessine.
      if (Math.abs((r.top + r.height / 2) - window.innerHeight / 2) > 40) {
        document.body.style.overflow = '';
        window.scrollTo({ top: Math.max(0, window.scrollY + r.top - window.innerHeight / 2 + r.height / 2), behavior: 'instant' });
        document.body.style.overflow = 'hidden';
      }
      obDrawSpotlight(el, f);
    };
    _obReposition = reposition;
    window.addEventListener('load', reposition);
    document.addEventListener('load', reposition, true);
    [250, 600, 1200, 2000].forEach(function(ms){ setTimeout(reposition, ms); });
  } else {
    svg.innerHTML = `<rect width="100%" height="100%" fill="rgba(0,0,0,0.65)"/>`;
    finger.style.display = 'none';
  }
}

// Trace le « trou » lumineux + le doigt sur l'élément ciblé, à sa position
// actuelle. Extrait de showObFeature pour être rejoué après chaque reflow
// (images tardives sur connexion lente) sans relancer l'animation de la carte.
function obDrawSpotlight(el, f) {
  const svg = document.getElementById('ob-svg');
  const finger = document.getElementById('ob-finger');
  const darkOverlay = document.getElementById('ob-overlay-dark');
  if (!svg || !finger || !darkOverlay) return;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    svg.innerHTML = `<rect width="100%" height="100%" fill="rgba(0,0,0,0.65)"/>`;
    finger.style.display = 'none';
    return;
  }
  const pad = 10, r = 14;
  const yOff = f.yOffset || 0;
  const x = rect.left - pad, y = rect.top - pad + yOff;
  const w = rect.width + pad*2, h = rect.height + pad*2;
  // Utiliser les dimensions réelles de l'overlay (plus fiable que window.innerWidth/Height
  // sur Android où la toolbar dynamique peut fausser window.innerHeight).
  const W = darkOverlay.offsetWidth || window.innerWidth;
  const H = darkOverlay.offsetHeight || window.innerHeight;
  svg.innerHTML = `<defs><mask id="ob-mask"><rect width="${W}" height="${H}" fill="white"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="black"/></mask></defs><rect width="${W}" height="${H}" fill="rgba(0,0,0,0.78)" mask="url(#ob-mask)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="var(--sage,#22c55e)" stroke-width="2.5" stroke-dasharray="8 4" style="animation:obDash 1.5s linear infinite;"/>`;
  finger.style.display = '';
  const fingerBelow = rect.bottom + 50 < H * 0.62;
  finger.innerHTML = fingerBelow ? '👆' : '👇';
  finger.style.left = (rect.left + rect.width / 2 - 16) + 'px';
  finger.style.top = (fingerBelow ? rect.bottom + 6 : rect.top - 44) + 'px';
}

function obSkip() { obFinish(); }
function obFinish() {
  localStorage.setItem(OB_KEY, '1');
  if (_obLiberer) { const l = _obLiberer; _obLiberer = null; l(); }
  // Stopper tout repositionnement en cours et détacher ses écouteurs.
  _obDrawToken++;
  if (_obReposition) {
    window.removeEventListener('load', _obReposition);
    document.removeEventListener('load', _obReposition, true);
    _obReposition = null;
  }
  const ob = document.getElementById('mat-onboarding');
  if (ob) {
    ob.style.pointerEvents = 'none';
    ob.style.transition = 'opacity 0.45s';
    ob.style.opacity = '0';
    setTimeout(() => { ob.style.display = 'none'; ob.style.opacity = ''; ob.style.pointerEvents = ''; }, 460);
  }
  document.body.style.overflow = '';
}

// Animations CSS onboarding (injectées à l'init)
(function(){
  const s = document.createElement('style');
  s.textContent = '@keyframes obBounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}@keyframes obFinger{0%,100%{transform:translateY(0)}50%{transform:translateY(7px)}}@keyframes obDash{to{stroke-dashoffset:-24}}';
  document.head.appendChild(s);
})();

// Masquer option badge si non supporté
window.addEventListener('load', function(){
  if (!('setAppBadge' in navigator)) {
    const el = document.getElementById('opt-badge-notif');
    if (el) el.style.display = 'none';
  }
});
