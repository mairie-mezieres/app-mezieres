# Guide technique — MAT (Mézières Avec Toi)

> Ce guide s'adresse aux développeurs et aux mainteneurs de l'application. Il couvre l'architecture, le développement local, les déploiements et l'ajout de nouvelles fonctionnalités.

---

## Sommaire

1. [Architecture générale](#1-architecture-générale)
2. [Dépôts et structure des fichiers](#2-dépôts-et-structure-des-fichiers)
3. [Développement local](#3-développement-local)
4. [Variables d'environnement (backend)](#4-variables-denvironnement-backend)
5. [Intégrations tierces](#5-intégrations-tierces)
6. [MEL — l'assistante virtuelle](#6-mel--lassistante-virtuelle)
7. [PWA et service worker](#7-pwa-et-service-worker)
8. [Notifications push](#8-notifications-push)
9. [Webhook Facebook](#9-webhook-facebook)
10. [CI/CD (GitHub Actions)](#10-cicd-github-actions)
10 bis. [Atelier fichiers de l'administration](#10-bis-atelier-fichiers-de-ladministration)
11. [Déploiement](#11-déploiement)
12. [Ajouter une fonctionnalité](#12-ajouter-une-fonctionnalité)
13. [Gestion des secrets](#13-gestion-des-secrets)

---

## 1. Architecture générale

> 🏗️ Pour les **schémas détaillés** (vues de contexte, conteneurs, déploiement, diagrammes de
> séquence des flux métier et modèle de données), voir la
> [documentation d'architecture applicative](architecture.md).
>
> ⚙️ Pour le **contrat technique de l'API** (chaque endpoint : validations, codes HTTP, messages
> d'erreur exacts, limites), voir le [référentiel de spécifications techniques (STD)](specifications-techniques/README.md).

MAT est une application en deux parties indépendantes :

```
┌─────────────────────────────────┐       ┌──────────────────────────────────┐
│  Frontend (app-mezieres)        │       │  Backend (chatbot-mairie-mezieres)│
│  HTML / CSS / JS vanilla        │ HTTP  │  Node.js / Express               │
│  Hébergé sur GitHub Pages       │──────▶│  Hébergé sur Render              │
│  https://mezieres-lez-clery.fr  │       │  https://chatbot-*.onrender.com  │
└─────────────────────────────────┘       └──────────────────────────────────┘
         ▲                                          │
         │ PWA / Service Worker                     │
         │ Cache offline                            ├── Mistral AI (chatbot MEL)
         │                                          ├── Upstash Redis (stockage)
    Navigateur                                      ├── Cloudinary (images)
    (iOS / Android / Desktop)                       ├── Facebook Graph API (actus)
                                                    ├── Trello (signalements/bugs)
                                                    ├── Resend (emails admin)
                                                    └── Météo-France API (vigilances)
```

**Principe clé** : le frontend est entièrement statique (aucun build, aucun bundler). Toutes les dépendances (Leaflet, polices, Sentry) sont auto-hébergées dans le dépôt — aucun CDN tiers.

---

## 2. Dépôts et structure des fichiers

### Frontend — `app-mezieres`

```
app-mezieres/
├── index.html              Point d'entrée unique + tous les overlays
├── admin.html              Interface d'administration (protégée par token)
├── partager.html           Générateur de prompt pour répliquer l'app
├── service-worker.js       Cache offline + réception push
├── manifest.webmanifest    Métadonnées PWA (icônes, couleurs, orientation)
│
├── css/
│   ├── mat.css             Styles principaux (mobile + thèmes)
│   ├── mat-desktop.css     Styles layout desktop (≥ 1024 px)
│   ├── mat-jeu.css         Lanceur /jeu et archives (le jeu, lui, est autonome)
│   └── fonts.css           Polices auto-hébergées — Nunito est VARIABLE :
│                           une seule déclaration par sous-ensemble, en
│                           `font-weight: 200 1000` (voir ADR-0040)
│
├── js/
│   ├── mat-boot.js         Bootstrap : détection device, thème, onboarding
│   ├── mat-core.js         Météo, déchets, bus, carburants, mairie status
│   ├── mat-actus.js        Actualités Facebook + détail article
│   ├── mat-agenda.js       Agenda (Google Calendar via backend)
│   ├── mat-mel.js          Chatbot MEL (appels backend)
│   ├── mat-widgets.js      Widgets header (météo mini, bus mini…)
│   ├── mat-ambiance.js     Header météo vivant + confettis de célébration
│   ├── mat-forms.js        Signalements, boîte à idées, sondages, bugs
│   ├── mat-trombi.js       Trombinoscope des élus
│   ├── mat-associations.js Liste des associations
│   ├── mat-entreprises.js  Annuaire des entreprises
│   ├── mat-plui.js         Grand dossier PLUi-H-D (page embarquée ; documents via /docs/plui)
│   ├── mat-carte3d.js      Carte 3D du village + zonage PLU — le module ET MapLibre
│   │                       sont chargés à la demande (ADR-0018, ADR-0041)
│   ├── mat-guide-arrivee.js Guide d'arrivée des nouveaux habitants (embarqué)
│   ├── mat-saviez-vous.js  « Le saviez-vous ? » — fait du jour (corpus + calculs)
│   ├── mat-sondages.js     Sondages citoyens
│   ├── mat-accessibility.js Accessibilité (taille texte, contraste, TTS)
│   ├── mat-desktop.js      Rendu spécifique layout desktop
│   ├── mat-pwa-notif.js    Gestion abonnements push (frontend)
│   ├── mat-dechets-notif.js Notifications rappel collecte
│   ├── mat-eau8.js         Eau (qualité, distribution)
│   ├── mat-jours-feries.js Calcul jours fériés français
│   ├── mat-partager.js     Logique du générateur partager.html
│   ├── mat-atelier-fichiers.js  Atelier fichiers de l'admin (100 % local, hors app habitant)
│   ├── mat-jeu.js          « Le jeu du moment » : tuile + pastille, lanceur, archives
│   └── mat-utils.js        Utilitaires communs
│
├── jeu/                    Le jeu du moment — pages, PAS de jeu (ADR-0037)
│   ├── index.html          ⛔ Route STABLE /jeu, imprimée sur affiches et QR codes
│   └── archives/index.html Les jeux des saisons passées, toujours jouables
│
├── jeux/                   Les jeux eux-mêmes
│   ├── jeux.json           ⛔ SOURCE UNIQUE : titre, saison, fichier, date, « courant »
│   ├── la-hotte.html       Fichier HTML autonome — aucune dépendance externe
│   └── la-hotte.svg        Vignette (facultative)
│
├── vendor/                 Bibliothèques auto-hébergées (pas de CDN)
│   ├── leaflet/            Cartes 2D (signalements, suivi)
│   ├── maplibre/           Rendu 3D — ~1 Mo, chargé À LA DEMANDE, non précaché (ADR-0018)
│   ├── pdfjs/              Lecture PDF — atelier fichiers de l'admin, à la demande (ADR-0035)
│   ├── pdf-lib/            Écriture PDF — idem
│   ├── jszip/              Archive ZIP des sorties multiples — idem
│   └── sentry/             Remontée d'erreurs
│
├── package.json            ⚠️ NE construit RIEN : fige seulement les versions des
│                           bibliothèques copiées dans vendor/ (npm run vendor)
│
├── docs/
│   ├── guide-utilisateur.md  Guide citoyen
│   └── guide-technique.md    Ce fichier
│
├── tests/
│   └── e2e/                Tests Playwright (smoke UI + AXE accessibilité)
│
├── veille/                 Mémoire des veilles automatiques (voir §10)
└── .github/workflows/
    ├── ci.yml              Vérification syntaxe JS
    ├── e2e.yml             Tests Playwright
    ├── lighthouse.yml      Audit performance/accessibilité
    ├── liens-morts.yml     Détection de liens morts (hebdomadaire)
    ├── sauvegarde-upstash.yml  Sauvegarde Redis Upstash (hebdomadaire)
    ├── veille-techno.yml   Veille technologique par IA (hebdomadaire)
    ├── veille-bulletin.yml Veille éditoriale bulletin municipal (mensuelle)
    └── veille-municipale.yml  Veille élus : subventions et obligations (mensuelle)
```

### Backend — `chatbot-mairie-mezieres`

```
chatbot-mairie-mezieres/
├── index.js                Point d'entrée Express + init services
├── config.js               Toutes les variables d'env (lecture seule)
│
├── routes/
│   ├── mel.js              Chatbot MEL (POST /mel)
│   ├── webhook.js          Webhook Facebook (GET+POST /webhook)
│   ├── push.js             Abonnements push (subscribe/unsubscribe)
│   ├── notify.js           Envoi notifications manuelles
│   ├── actu.js             API actualités (GET /api/actus)
│   ├── meteo.js            API météo (GET /api/meteo)
│   ├── carburant.js        Prix carburants (GET /api/carburants)
│   ├── geo.js              Géolocalisation et PLU/cadastre
│   ├── idees.js            Boîte à idées
│   ├── sondages.js         Sondages citoyens
│   ├── signalements.js     Signalements voie publique
│   ├── events-locaux.js    Événements locaux (rayon 20 km)
│   ├── entreprises.js      Annuaire entreprises
│   ├── calendar.js         Agenda (Google Calendar)
│   ├── docs.js             Documents officiels
│   ├── info-banner.js      Bannière info (ex. fermeture mairie)
│   ├── stats-public.js     Stats anonymes publiques
│   ├── logs.js             Logs admin
│   └── admin-*.js          Routes admin (dashboard, actus, purge…)
│
└── lib/
    ├── mel.js              Logique MEL : DIRECT_RULES + appel Mistral
    ├── store.js            Lecture/écriture JSON (actualités, subs, sondages…)
    ├── redis.js            Client Upstash Redis
    ├── webpush.js          Configuration web-push (VAPID)
    ├── push-notify.js      Envoi notifications push
    ├── cloudinary.js       Upload images vers Cloudinary
    ├── facebook.js         Client Facebook Graph API
    ├── middleware.js        Auth admin, raw body (HMAC webhook)
    ├── logger.js           Sentry + console structurée
    ├── meteo.js            Fetch météo Open-Meteo + Météo-France
    ├── actu.js             Scraping / parsing actualités
    ├── calendar.js         Parse iCal Google Calendar
    ├── dates.js            Utilitaires dates françaises
    ├── stats.js            Compteurs internes
    └── text.js             Normalisation texte (accents, ponctuation)
```

---

## 3. Développement local

### Prérequis

- Node.js ≥ 18
- Git

### Frontend (app-mezieres)

Le frontend n'a aucune dépendance npm. Un simple serveur HTTP statique suffit :

```bash
# Option 1 : Python
cd app-mezieres
python3 -m http.server 8080

# Option 2 : Node.js
npx serve app-mezieres

# Option 3 : serveur de test Playwright (déjà configuré)
cd app-mezieres/tests/e2e
node static-server.js
```

Puis ouvrir `http://localhost:8080`.

### Backend (chatbot-mairie-mezieres)

```bash
cd chatbot-mairie-mezieres
npm install

# Créer un fichier .env.local avec les variables minimales (voir section 4)
# puis :
node index.js
```

Le backend écoute sur le port `3000` par défaut (`PORT` configurable).

### Tests E2E (Playwright)

```bash
cd app-mezieres/tests/e2e
npm install
npx playwright install chromium
npx playwright test          # tous les tests
npx playwright test --ui     # mode interactif
```

Les tests démarrent automatiquement le serveur statique via `static-server.js`.

⚠️ **Le service worker est bloqué pendant les tests** (`serviceWorkers: 'block'` dans
`playwright.config.js`) — ne pas retirer. Sinon le SW s'installe, prend le contrôle via
`skipWaiting()`, et `mat-core.js` recharge la page sur `controllerchange` : le frame
principal navigue en plein test et coupe l'opération en cours (attente de locator, ou
`analyze()` d'axe qui reste pendant jusqu'au timeout). Cette course faisait échouer
~2 exécutions sur 3, au hasard des projets et des tests. Voir ADR-0006.

Les tests couvrent le shell et l'accessibilité, pas le service worker : tester le
comportement hors-ligne demanderait une suite dédiée, avec attente explicite de
l'activation du SW.

---

## 4. Variables d'environnement (backend)

Toutes les variables sont lues dans `config.js` depuis `process.env`. **Aucune valeur par défaut sensible n'est codée en dur.** Sur Render, les secrets sont configurés dans le tableau de bord Environment → Secret Files / Environment Variables.

### Obligatoires

| Variable | Description |
|----------|-------------|
| `MISTRAL_API_KEY` | Clé API Mistral AI (chatbot MEL) |
| `VAPID_PUBLIC_KEY` | Clé publique VAPID (notifications push) |
| `VAPID_PRIVATE_KEY` | Clé privée VAPID |
| `UPSTASH_REDIS_REST_URL` | URL REST Upstash Redis |
| `UPSTASH_REDIS_REST_TOKEN` | Token Upstash Redis |
| `ADMIN_PASSWORD` | Mot de passe interface admin |

### Webhook Facebook

| Variable | Description |
|----------|-------------|
| `FACEBOOK_APP_SECRET` | Secret de l'app Facebook (vérification HMAC) |
| `PAGE_ACCESS_TOKEN` | Token d'accès page Facebook |
| `VERIFY_TOKEN` | Token de vérification webhook (choisi librement) |
| `FACEBOOK_PAGE_ID` | ID de la page Facebook |

### Optionnelles (fonctionnalités avancées)

| Variable | Description |
|----------|-------------|
| `CLOUDINARY_NAME` | Nom du compte Cloudinary (hébergement photos) |
| `CLOUDINARY_KEY` | Clé API Cloudinary |
| `CLOUDINARY_SECRET` | Secret Cloudinary |
| `TRELLO_KEY` | Clé API Trello (signalements/bugs) |
| `TRELLO_TOKEN` | Token Trello |
| `TRELLO_LIST_ID_BUG` | ID de la liste Trello bugs |
| `TRELLO_LIST_ID_SIG` | ID de la liste Trello signalements |
| `TRELLO_LIST_ID_DEMANDE` | ID de la liste Trello demandes |
| `RESEND_API_KEY` | Clé API Resend (emails admin) |
| `DAILY_STATS_EMAIL` | Adresse destinataire rapport quotidien |
| `GOOGLE_CALENDAR_ICAL` | URL iCal agenda Google |
| `METEOFRANCE_API_TOKEN` | Token API Météo-France (vigilances) |
| `CRON_SECRET` | Secret pour sécuriser les routes cron |
| `ANTHROPIC_API_KEY` | Clé API Claude (Anthropic) — si MEL utilise Claude |
| `MISTRAL_MODEL` | Modèle Mistral (défaut : `mistral-small-latest`) |
| `OPEN_METEO_LAT` / `OPEN_METEO_LON` | Coordonnées GPS pour la météo locale |

### Générer les clés VAPID

```bash
npx web-push generate-vapid-keys
```

Copiez `VAPID_PUBLIC_KEY` aussi dans `index.html` (ligne recherche `vapidPublicKey`).

---

## 5. Intégrations tierces

### Mistral AI — chatbot MEL

- Modèle : `mistral-small-latest` (configurable via `MISTRAL_MODEL`)
- Route backend : `POST /mel`
- Logique principale : `lib/mel.js` — voir [section 6](#6-mel--lassistante-virtuelle)

### Upstash Redis

Utilisé comme base de données principale (plan gratuit, 10 000 req/jour).  
Stocke : actualités, abonnements push, idées, sondages, signalements, logs, posts Facebook déjà traités.  
Client : `lib/redis.js` (appels REST, pas de connexion TCP persistante).

### Cloudinary

Upload automatique des photos des actualités Facebook pour les héberger durablement (les URLs Facebook expirent).  
Activé uniquement si les 3 variables `CLOUDINARY_*` sont définies (`CLOUDINARY_ENABLED`).

### Trello

Création automatique de cartes à chaque signalement citoyen, bug ou demande de contact.  
Configurer les IDs de listes dans les variables `TRELLO_LIST_ID_*`.

### Resend

Envoi d'emails transactionnels (rapport quotidien des stats, alertes admin).

### Météo-France

Récupération des bulletins de vigilance (orange, rouge) pour alertes automatiques.  
URL configurée via `METEOFRANCE_VIGILANCE_URL`.

### Open-Meteo

API météo gratuite et sans clé (données ECMWF). Coordonnées GPS dans `OPEN_METEO_LAT` / `OPEN_METEO_LON`.

### VigiEau (restrictions sécheresse)

`js/mat-eau8.js` interroge `api.vigieau.gouv.fr` pour afficher le niveau de restriction
sécheresse et les **consignes par niveau** dans la section 💧 Eau de l'overlay météo.

L'API est interrogée **deux fois en parallèle** — par **coordonnées du bourg**
(`lon`/`lat`, le chemin utilisé par vigieau.gouv.fr quand un habitant saisit son
adresse) et par **code commune** — et le niveau **le plus grave** est retenu :
les deux chemins de résolution de l'API peuvent diverger (zone AEP « eau potable »
absente de l'index par commune, constaté le 15/07/2026 — l'app affichait
« vigilance » quand le site officiel affichait « alerte renforcée »). Même logique
côté backend (`lib/vigieau.js`) : toute évolution doit être répercutée des deux
côtés. Décision : ADR-0009 du repo backend.

**Robustesse du chargement (ADR-0008).** La nappe (hubeau) et les restrictions
(VigiEau) sont chargées **en parallèle** — aucune ligne n'attend l'autre — et le
délai de garde de `_eauFetch` (9 s) couvre **aussi la lecture du corps** de la
réponse. Avant, les deux étaient enchaînées et le minuteur était désarmé dès les
en-têtes : sur réseau mobile lent, un corps qui n'arrivait jamais laissait la
section bloquée sur « ⚪ Vérification… » indéfiniment (constaté le 30/07/2026).
Si les deux appels directs à VigiEau échouent, on interroge en **repli** le
backend (`GET /eau/restrictions`) ; un niveau `0` venu du serveur n'est retenu
que s'il est marqué `complete: true` — jamais de faux « Aucune restriction ».

> ⚠️ **Séparation stricte d'avec la vigilance Météo-France.** La sécheresse n'occupe **jamais**
> le bandeau de vigilance météo (`js/mat-widgets.js`). Côté backend, un flux dédié
> (`lib/vigieau.js` + `routes/eau.js`, polling `DROUGHT_CHECK_INTERVAL_MS`) publie, à partir du
> niveau **Alerte**, une **actualité distincte** (`source: vigieau`) + push + Facebook
> (`AUTO_POST_DROUGHT_ALERTS`). Voir le `GUIDE-ADMIN.md` §5ter du repo backend. Décisions :
> ADR-0004 (séparation) et ADR-0005 (seuil Alerte).

**Visuels d'alerte sécheresse** : les cartes 1200×630 (`img/secheresse/secheresse-*.png`)
sont générées par `scripts/generate-secheresse-cards.js` (Chromium/Playwright, même
approche que les visuels de vigilance météo `img/vigilance/`). Pour les régénérer après
un changement de design : `node scripts/generate-secheresse-cards.js`.

---

## 6. MEL — l'assistante virtuelle

### Principe

MEL répond aux questions des habitants sur la vie locale. La logique est dans `lib/mel.js`.

**Ordre de traitement d'une question :**

```
Question utilisateur
        │
        ▼
1. normalizeQuestion()     — supprime accents, met en minuscules
        │
        ▼
2. findDirectAnswer()      — cherche dans DIRECT_RULES
   (règles à réponse fixe)
        │
        ├─▶ Trouvé → retourne la réponse directement (sans appel Mistral)
        │
        ▼
3. Cache Redis             — réponse identique déjà stockée ?
        │
        ├─▶ Hit → retourne la réponse cachée
        │
        ▼
4. Appel Mistral API       — génère une réponse IA
        │
        ▼
5. Stockage cache Redis    — TTL 24h
        │
        ▼
   Réponse à l'utilisateur
```

### DIRECT_RULES

Tableau de règles dans `lib/mel.js`. Chaque règle a la forme :

```javascript
{
  name: "identifiant_unique",
  test: (q) => /regex/.test(q),   // q = question normalisée (sans accents, minuscules)
  answer: "Réponse exacte à retourner"
}
```

**Ajouter une règle directe :**
1. Trouver le tableau `DIRECT_RULES` dans `lib/mel.js`
2. Ajouter un objet `{ name, test, answer }` avant la fermeture `]`
3. La regex doit utiliser des caractères sans accents (la normalisation les a supprimés)
4. Tester avec plusieurs formulations de la question

### Contexte système Mistral

Le prompt système envoyé à Mistral est défini en haut de `lib/mel.js`. Il décrit la commune, les services disponibles et les contraintes de réponse. À mettre à jour quand de nouvelles informations officielles changent.

---

## 7. PWA et service worker

### Cache offline

Le service worker (`service-worker.js`) utilise une stratégie **Network First** : il tente le réseau, et en cas d'échec retourne la version cachée.

**Version du cache :** constante `CACHE = 'mat-vX.Y.Z'` en haut du fichier.  
**À chaque modification du frontend**, incrémenter cette version pour forcer la mise à jour sur tous les appareils.

```javascript
// service-worker.js
const CACHE = 'mat-v4.15.0';  // ← incrémenter à chaque déploiement
```

### Contenus embarqués et précachés

Certaines fonctionnalités fonctionnent **entièrement hors ligne** parce que leur contenu
est versionné dans le dépôt et listé dans `PRECACHE_URLS` :

| Fichier | Alimente |
|---|---|
| `data/mel-tree.json` | L'arbre de décision de MEL |
| `data/plu-data.json` | Le module PLU / urbanisme |
| `data/saviez-vous.json` | Le fait du jour — voir ci-dessous |
| `jeux/jeux.json` | Le jeu du moment — voir ci-dessous |

⚠️ **Tout nouveau fichier de contenu doit être ajouté à `PRECACHE_URLS` avec son
paramètre `?v=`**, sinon il ne sera pas disponible hors ligne et échappera à
l'invalidation de cache.

### « Le jeu du moment » — rotation par période, route stable `/jeu` (v4.106)

Voir **ADR-0037** pour les raisons ; ce qui suit est le mode d'emploi.

**Les fichiers**

| Chemin | Rôle |
|---|---|
| `jeux/jeux.json` | **La seule source.** Titre, saison, résumé, fichier, vignette, période `debut`/`fin`, et `forcer`. |
| `jeux/<id>.html` | Le jeu, fichier HTML **autonome** (aucune dépendance externe). |
| `jeux/vignettes/<id>.png` | La vignette des archives. **Facultative** : une image absente est simplement retirée du rendu (`img.onerror`), jamais affichée cassée. |
| `jeu/index.html` | **Le lanceur** — la route stable, imprimée sur les affiches et les QR codes. |
| `jeu/archives/index.html` | Tous les jeux sauf celui du jour, toujours jouables. |
| `js/mat-jeu.js` | Un module, trois rôles : tuile d'accueil, lanceur, archives. |
| `css/mat-jeu.css` | Les deux pages qui encadrent le jeu. Le jeu, lui, n'utilise rien de commun. |

**⚠️ LE JEU CHANGE TOUT SEUL.** Il n'y a **pas** de champ « jeu courant » : chaque
entrée porte une période `debut`/`fin` au format **JJ-MM, sans année** — elle se
répète donc d'elle-même chaque année, sans que personne n'intervienne le 1er
décembre. Une période peut enjamber le 31 décembre (`01-12` → `28-02`), d'où les
deux branches de `periodeContient`. `forcer` épingle un jeu hors calendrier ; un
`forcer` qui ne correspond à rien retombe sur le calendrier plutôt que de figer
l'application sur rien.

⛔ **Un trou ou un chevauchement dans le calendrier ne se verrait qu'une fois par
an — le jour où il tombe, et personne ne serait là pour le corriger.**
`tests/e2e/jeu.spec.js` balaie donc **les 366 jours d'une année bissextile** et
refuse aussi bien un jour sans jeu qu'un jour à deux jeux.

**⛔ Le nom d'un jeu ne s'écrit QUE dans `jeux/jeux.json`.** Ni dans `index.html`,
ni dans le service worker, ni dans un test. `tests/e2e/jeu.spec.js` échoue si le
titre d'un jeu apparaît dans `index.html` (hors changelog), ou son identifiant dans
`service-worker.js` — parce que ce serait une double source, et qu'elle
divergerait au premier changement de saison, en silence.

**Pourquoi `/jeu` est un lanceur et pas le jeu.** GitHub Pages ne peut pas servir
un fichier variable à une adresse fixe : il n'y a pas de serveur pour choisir.
`jeu/index.html` lit donc le manifeste et fait `location.replace()` vers le
fichier du jeu. `replace` et non `assign` : le retour arrière ramène à
l'application au lieu de reboucler.

**⚠️ La tuile d'accueil ne nomme pas le jeu** (depuis la v4.105) : ni son titre, ni
sa saison — on les découvre en ouvrant `/jeu`. Elle porte un libellé fixe, « Le jeu
du moment », et la **seule** chose qui y varie est la pastille. Conséquence pour les
tests : rien de visible ne prouve que `js/mat-jeu.js` a tourné, d'où l'attribut
`data-jeu-pret` posé sur la tuile après hydratation. Sans lui, un contrôle mesurerait
l'état **avant** que la pastille soit décidée, et conclurait au hasard selon la
vitesse de la machine. Le titre et la saison, eux, restent affichés par le lanceur.

**La pastille « Nouveau ».** `localStorage['jeu-vu']` porte **l'identifiant** du
dernier jeu ouvert. Elle s'allume donc exactement quand la période bascule, et
s'éteint à l'ouverture — **aucune date à tenir à jour, rien à faire le jour J**.
⚠️ Ne jamais la faire reposer sur une date de publication : la corriger d'une
coquille rallumerait la pastille sur toute la commune, pour un jeu déjà vu. Elle
porte le mot « Nouveau » et le lien annonce « Nouveau jeu disponible »
(`aria-label`) : jamais la couleur seule.

**Le comptage des ouvertures (v4.106).** Le lanceur envoie `POST /stats/track`
avec `service: 'jeu'` — **le canal générique de l'application**, celui de MEL, de
l'agenda et des déchets. Aucune route, aucun stockage, aucun réglage nouveau : le
backend accepte n'importe quel nom de service, et le mail quotidien affiche tout
ce qu'il trouve dans `parJour[jour]`. Il a suffi d'ajouter le libellé
`jeu:'🎮 Jeu du moment'` dans `routes/admin-email.js` et dans `admin.html`
(`SVC_LABELS`, `icons`, **et la liste `services`** — celle-là est explicite, un
service absent n'apparaît pas dans le tableau de bord).

⛔ **Ce qui est compté : l'OUVERTURE, une fois par appareil et par jour** (clé
`mat_jeu_compte`, qui porte le jour — une seule clé, et non une par jour qui
s'empilerait). Le chiffre du jour est donc un **nombre de personnes**, pas un
nombre de clics : trois parties d'affilée ne font pas trois joueurs.
⛔ **Ce qui n'est pas compté** : le score, la durée, le nombre de parties, le jeu
joué. Rien de ce qui se passe pendant la partie ne sort.
⚠️ Le comptage a lieu **dans le lanceur, avant la redirection** — jamais dans un
jeu. C'est ce qui permet aux fichiers de jeu de rester sans réseau, et au contrôle
« zéro requête pendant une partie » de rester vrai. Deux tests le verrouillent :
l'un compte les envois, l'autre refuse `stats/track` dans le fichier d'un jeu.
⚠️ Aucun identifiant n'est **créé** ici : on réutilise `mat_device_id_v1` s'il
existe déjà. Qui arrive par un QR code sans avoir jamais ouvert l'app est compté
sans identifiant. Et le comptage suit le réglage « statistiques détaillées » de
l'admin : coupé là, il ne compte plus.

**Le hors-ligne, en trois couches** — c'est la partie qu'on oublie :

1. le service worker précache la coquille **et TOUS les jeux** du manifeste, lus à
   l'installation. ⚠️ Tous, et pas seulement celui du jour : **la bascule doit
   fonctionner hors connexion le jour venu**, et c'est précisément le jour où l'on
   ne peut plus rien y faire. Neuf jeux ≈ 200 Ko. La mise en cache est faite
   fichier par fichier (`Promise.allSettled`) : avec un `await` unique, le premier
   404 emportait tous les suivants ;
2. `jeux/jeux.json` est servi **réseau d'abord, cache en secours** (tout le reste
   est en *stale-while-revalidate*) — sinon l'affiche imprimée annoncerait un jeu
   que l'application ne sert pas encore ;
3. le lanceur envoie au service worker un message `CACHE_JEU` avec l'adresse du
   jeu qu'il vient de résoudre → le jeu est en cache dès sa **première
   ouverture**, même si le service worker en place ne rejoue jamais son `install`.

⚠️ **Limite assumée** : un jeu **ajouté** sans nouvelle version de l'application
n'est pas jouable hors connexion avant d'avoir été ouvert une fois. Pour qu'il le
soit, bumper `CACHE` dans `service-worker.js` (et donc le numéro affiché, cf. la
règle du dépôt). Les jeux **déjà dans le manifeste** au moment de l'installation,
eux, sont tous en cache : la rotation annuelle ne demande rien.

**Ajouter un jeu ou décaler une période** — voir `docs/guide-utilisateur.md` §20
pour la version non technique. En bref : déposer `jeux/<id>.html`, ajouter
l'entrée avec sa période, et libérer la place chez le voisin. Aucun code à
toucher.

⚠️ **Ce que le jeu n'a pas le droit de faire** : citer un domaine externe,
appeler `fetch`/`XMLHttpRequest`, charger une police distante (`@font-face`,
`@import`), ouvrir un `Worker`. `tests/e2e/jeu.spec.js` refuse **tous** les jeux
du manifeste qui le feraient — y compris ceux qui n'existent pas encore. C'est
cette propriété qui rend le jeu jouable en mode avion *et* qui garantit qu'aucune
donnée ne sort de l'appareil.

⚠️ **Le meilleur score reste local**, dans une clé propre au jeu
(`mat-jeu-best-<id>`) : le jeu suivant ne doit pas effacer le record du
précédent. Aucun envoi, aucun classement en ligne.

### Actualités à plusieurs photos — carrousel balayable (v4.109)

Une actualité peut porter jusqu'à **6 images** (`MAX_ACTU_PHOTOS`, `lib/actu.js`).

**Stockage** — `photos: [{url, publicId}]`, **en plus** de `photo` /
`photoPublicId`, qui continuent de porter la **première** image (la couverture).
⛔ Ces deux champs ne sont pas un reste historique : la vignette du rendu bureau
(`js/mat-desktop.js`), la carte « prochaine manifestation », l'image de la
notification push et la liste de l'admin lisent `photo` et ignorent `photos`. Les
actus publiées avant la v4.109 n'ont que `photo`, et celles venues du **webhook
Facebook** n'en avaient qu'une jusqu'à la v4.115 (voir §9). ⛔ **Toute lecture des images d'une actu passe donc par `getActuPhotos`
(`js/mat-actus.js`) ou `actuPhotoList` (backend `lib/actu.js`)** — l'enjeu n'est
pas l'affichage mais la **suppression** : un `publicId` oublié reste sur Cloudinary
sans plus rien pour le retrouver, et la suppression répond quand même `ok: true`.

**Affichage** — `renderActuGallery(actu, {detail})` produit :
- **1 photo** → exactement le rendu d'avant (`img.actu-img` / `.actu-detail-media`).
  ⛔ Aucun carrousel, aucune barre, aucun compteur : c'est la régression la plus
  probable, refusée par `tests/e2e/actu-galerie.spec.js`.
- **≥ 2 photos** → piste `.actu-gal-strip` en `scroll-snap-type:x mandatory`, images
  en `flex:0 0 100%`. Le balayage est **natif** : aucun gestionnaire
  `touchstart`/`touchend` (contrairement au diaporama plein écran de
  `js/mat-photos.js`, qui occupe tout l'écran et peut se le permettre) — sinon il
  dispute le geste au défilement vertical de la page et au « retour » du navigateur.
- La barre ◀ « 2 / 5 » ▶ est **sous** les photos, sur `var(--mist)` **opaque**.
  ⛔ Jamais en surimpression : le contraste d'un libellé posé sur une photo change
  avec chaque image, donc il n'est pas mesurable (piège de la neuvième passe de
  l'audit RGAA). Les boutons font 44 px et portent `aria-label` ; la piste est
  `tabindex="0"` + `role="group"` (même patron que `.meteo-days-scroll`).
  ⛔ `color:var(--text)` et non `var(--forest)` sur ces contrôles : le thème sombre
  redéfinit `--forest` en **fond**.
- ⚠️ Les deux rendus d'une même actu (carte de liste **et** écran de détail)
  coexistent dans le DOM : leurs identifiants portent un suffixe (`-l` / `-d`),
  sans quoi le compteur de l'un piloterait l'autre.

**Facebook** — pour N ≥ 2, chaque photo part en `published=false` sur
`/{page}/photos`, puis **un** `POST /{page}/feed` porte le message et les
`attached_media[i]` : un seul post, toutes les images. Un envoi non publié qui
échoue ne crée **rien de public** — seul le `POST /feed` final reste ambigu en cas
de timeout. Une photo refusée sur cinq → le post part avec les quatre autres
(`skippedPhotos`) ; ⚠️ `fallbackUsed` reste **faux** dans ce cas, sinon le
récapitulatif de l'admin annonce « fallback texte » pour un post qui a des photos.

**Admin** — sélection multiple, vignettes réordonnables (◀ ▶) et retirables, la
1ʳᵉ étiquetée « Couverture ». ⚠️ Chaque image est **redimensionnée dans le
navigateur** (1600 px / 0,82, `pubCompress`) avant l'envoi : six photos brutes
dépassent la limite de 6 Mo du backend, et **un 413 se lit comme une panne
réseau**. `/admin/actus/schedule` a d'ailleurs été ajouté à `_isLargeBodyRoute`
(`app.js`) — il en était absent, donc une programmation avec photo était refusée
dès 256 Ko.

Voir `docs/adr/0039-plusieurs-photos-une-couverture-et-un-balayage.md`.

### Vidéo ou son d'une actualité (v4.130)

Voir **ADR-0057**. Une actu peut porter **un** média, en plus des photos :
`media: {kind: 'video'|'audio', url, publicId, format, bytes, duration, poster, accessibilite}`.

- **Envoi** : l'admin obtient une signature (`POST /admin/actus/media/signature`) et
  envoie le fichier **directement** à Cloudinary (`mat/actus-media`, 100 Mo max), au
  clic sur « Publier ». Le backend relit la ressource (`lib/actu-media.js`) : genre
  déduit du **format**, taille revérifiée. ⚠️ L'audio est un `resource_type: "video"`
  chez Cloudinary.
- ⛔ **Engagement d'accessibilité exigé par le serveur** (`accessibilite: true`) —
  vidéo : sous-titres incrustés et tout l'essentiel dit à l'oral ; son : la
  description en reprend le contenu (non vide). Sinon 400 et fichier supprimé.
  C'est ce qui garde les critères RGAA 4.x conformes.
- **Affichage** : `renderActuMedia` (`js/mat-actus.js`), dans la carte et le détail.
  Lecteur natif `controls`, jamais d'`autoplay`, `preload="none"`, légende sur fond
  opaque déclaré, URL `https://res.cloudinary.com/` seulement. Un seul média joue à
  la fois ; `closeOv` (`js/mat-core.js`) met en pause les médias de l'écran fermé.
- **Pas sur Facebook** (avertissement renvoyé), **pas hors ligne** (le SW ne cache
  pas Cloudinary). CSP : `media-src` et `connect-src` (`api.cloudinary.com`) dans
  `_headers`.
- **Suppression** : `actuMediaPublicIds` dans les trois chemins (actu, purge,
  programmation annulée). Tests : `tests/e2e/actu-media.spec.js`,
  `chatbot-mairie-mezieres/test/actu-media.test.js`.

### Prix carburant — le bandeau et le panneau détaillé (v4.101, v4.116)

Tout vit dans `js/mat-widgets.js`, alimenté par `GET /carburant` (backend
`routes/carburant.js`), qui rend cinq stations avec `sp95`, `gazole`, `maj`
(chaîne d'affichage « JJ/MM HH:MM », **sans année**) et `majISO` (horodatage
brut). ⚠️ Seul `majISO` se compare d'une station à l'autre ; `_carburantReleve`
sait encore dater un payload qui n'a que `maj` — un cache Redis d'une heure peut
survivre à un déploiement du backend.

⛔ **Le bandeau d'accueil ne classe rien : il lit `_carburantOrdonner(d)[0]`**, c'est-à-dire
la **première carte du panneau** — relevé le plus récent, puis prix croissant, proximité en
départage à date ET prix égaux. `choisirStationCarburant` n'est plus qu'un accès à cet
élément (+ le saut des stations sans aucun prix, que le bandeau n'a pas la place d'annoncer).

⚠️ **C'est une correction de v4.121, et la raison vaut d'être retenue.** Le bandeau portait
sa propre règle (Cléry par défaut tant que son relevé était du jour, ADR-0033 point 2), le
panneau portait la sienne (ADR-0047). Le 16 septembre 2026, les six stations étaient toutes
au 16/09 : l'accueil a annoncé Cléry à 2.436 € au-dessus d'un panneau qui classait trois
stations à 2.369 € **avant** elle, sous le titre « classées par prix croissant ». Chacun
était fidèle à sa règle — **deux classements écrits séparément sont deux classements qui
divergent**. L'invariant est désormais vrai par construction, et un cas E2E le rejoue.

Voir ADR-0033 (et le piège de l'ellipse sur la ligne du nom).

⛔ **Chaque carburant porte SA date** (`sp95Maj`/`sp95MajISO`, `gazoleMaj`/`gazoleMajISO`,
depuis la v4.117) : les stations déclarent leurs prix carburant par carburant. ⚠️ `maj` /
`majISO` au niveau de la station valent le **plus ancien** des relevés — la valeur sûre
pour un consommateur qui afficherait tout (une version de l'app restée en cache). L'app,
elle, n'affiche que le relevé le plus récent de chaque station et **recalcule** sa date
sur les prix qu'elle montre. Voir ADR-0047.

**Panneau détaillé** (`renderCarburantPanel`) — depuis la v4.116 :

- `_carburantOrdonner` trie **par âge de relevé croissant, puis par prix
  croissant** (le gazole, à défaut le SP95 — `_carburantPrix`). Une date inconnue
  passe en dernier, une station sans aucun prix après celles qui en ont un, et la
  proximité (`CARBURANT_CLES`) départage les ex æquo. ⛔ Sans ce tri, la liste
  contredisait le bandeau : la station qu'il met en avant pouvait y figurer en 3ᵉ
  position.
- **Choix du tri** (v4.131) : deux boutons `.fuel-tri-btn` (`aria-pressed`) au-dessus
  de la liste — « Moins cher » (défaut, l'ordre ci-dessus) et « Plus proche »
  (`_carburantOrdonner(d, 'proche')` : ordre de `CARBURANT_CLES` **seul**, quelle que
  soit la date — qui cherche la station la plus proche accepte un relevé ancien, dont
  la carte écrit l'âge). Choix gardé en mémoire de page (`_carburantTri`), pas au-delà.
  ⛔ Le bandeau d'accueil appelle `_carburantOrdonner(d)` **sans** tri : il reste sur
  « moins cher » quel que soit le choix fait dans le panneau.
- `_carburantAge` donne l'âge en **jours de calendrier**. ⛔ Jamais
  `(now - date) / 86400000` (ADR-0031) : un relevé d'hier 23 h vaudrait 0,4 jour,
  donc « du jour ». La source unique est `matDaysUntil` (`js/mat-utils.js`), avec
  un repli local — un `.js` voisin ne se tient pas pour acquis (ADR-0032).
- ⛔ **Une station n'affiche que son relevé le plus récent** (`_carburantAffichage`) :
  le SP95 du 08/09 de Beaugency n'est pas montré, sa carte ne porte que le gazole du
  jour. Date, âge, teinte, prix de classement et choix du bandeau se lisent **tous** sur
  ce qui reste. ⚠️ Un carburant non daté n'est pas « le plus récent » : il sort dès
  qu'un autre porte une date ; une station dont aucun carburant n'est daté garde tout.
  ⛔ Le carburant écarté est **nommé** (`.fuel-card-omis`) : sans cette ligne, « cette
  station ne vend pas de SP95 » serait une conclusion que rien ne viendrait démentir.
- La fraîcheur se lit **en toutes lettres** (« Relevé du jour », « Relevé d'hier »,
  « Relevé d'il y a N jours ») et la teinte de la carte ne fait que la rappeler :
  `.fuel-card` (fond normal), `.fuel-card--tiede` (1-2 jours),
  `.fuel-card--froid` (au-delà, et date inconnue). ⛔ Jamais l'inverse : une
  information portée par la seule couleur échouerait au RGAA 1.1.
- ⛔ **Aucune couleur en style inline** dans ce rendu : les jetons `--fuel-*`
  (`css/mat.css`) sont redéfinis par `theme-sombre` et `high-contrast`. Les prix y
  étaient écrits en `var(--leaf)` / `var(--forest)` — deux verts foncés en palette
  claire, mais des **fonds** bleu nuit en thème sombre : noir sur noir. Les gris de
  fraîcheur sont volontairement doux, pour que l'encre la plus pâle
  (`--fuel-sp95-ink` sur `--fuel-froid`) reste au-dessus de 4,5:1.

**Six stations suivies** (`CARBURANT_CLES`, et `CARBURANT_STATIONS` côté backend) :
Cléry, Meung, Leclerc Olivet, relais du Coudray, Beaugency, Saint-Pryvé.

⛔ **Le flux instantané v2 ne porte AUCUNE enseigne** — un enregistrement a un `id`, un
`cp`, une `adresse`, une `ville` et des prix. La correspondance par **marque**
(`intermarch`, `super u`, `leclerc`) ne matche donc **jamais** : c'est `liste[0]`, le
premier enregistrement du code postal, qui désigne les cinq stations depuis l'origine.
L'avoir restreint aux codes postaux à un seul enregistrement (v4.117) a vidé **trois
cartes sur six** en production, suite de tests verte — les tests fabriquaient un champ
`ensigne` que le vrai jeu de données n'a pas. Le repli n'est donc refusé que si **deux
de nos stations** partagent le code postal.

⛔ **Les deux stations du 45160 sont les seules à porter un `id`** : `45160005` pour le
E.Leclerc Olivet, `45160006` pour le relais TotalEnergies du Coudray (v4.120). Elles
partagent le code postal, et le flux ne portant aucune enseigne, rien d'autre ne les
distingue — sans `id`, `pickStationRecord` rend `null` et **les deux** cartes restent
vides. ⚠️ Un identifiant est une **donnée** : il se relève sur
`prix-carburants.gouv.fr/station/<id>` ou ne s'écrit pas. Écrit de mémoire en v4.117, il
avait été retiré le jour même — le garde-fou protège d'un mauvais choix par marque,
**pas** d'un `id` recopié de travers.

⚠️ **Et c'est en les renseignant qu'on a découvert une carte fausse depuis l'origine.**
`liste[0]`, pour le 45160, désignait le **relais** : l'app servait ses prix sous le nom
du E.Leclerc depuis le premier jour. La preuve est l'incident de la v4.117 — forcé sur
`45160006`, le relais avait affiché *Diesel 2.250 € — 16/09 00:01*, au centime et à la
minute près la carte « Leclerc » de la veille, alors qu'un `id` renseigné supprime tout
repli. Une station absente se voit ; une station qui ment sur son nom, non.

Contrôles : `tests/e2e/carburant-fraicheur.spec.js` (le tri, les libellés, les deux
dates, et les trois fonds **mesurés sur le rendu** — un test qui n'interroge que le JS
ne prouve pas qu'une teinte se voit) et, côté backend, `test/carburant.test.js`
(désignation de la station et datation, sans réseau).

### Documents officiels — pastille « Nouveau » et cache local

L'écran 📁 **Documents officiels** (`ov-docs`, code dans `js/mat-core.js`) agrège deux
routes du backend : `GET /docs/featured` (le document mis en avant) et `GET /docs/temp`
(les documents temporaires). Les documents *permanents* sont, eux, des liens Drive écrits
en dur dans `index.html` — ils ne bougent pas et n'entrent pas dans le mécanisme.

Le repérage des nouveautés reprend **exactement** le patron des documents du PLUi
([ADR-0014](adr/0014-documents-plui-administrables-page-embarquee.md)) :

| Clé `localStorage` | Contenu |
|---|---|
| `mat_docs_seen` | Tableau des identifiants **déjà vus** |
| `mat_docs_cache` | Dernière réponse reçue — `{ temp: [], featured: {} }` |

Trois points à connaître avant de toucher à ce code :

1. **On mémorise des identifiants, pas une date de dernière visite.** Une date dit
   seulement « quelque chose a changé » ; un ensemble d'identifiants dit **lequel** est
   neuf, ce qui permet de poser une pastille sur le document concerné dans la liste.
   Les identifiants sont préfixés (`temp:<id>`, `featured:<publishedAt>`) : les deux
   routes vivent dans le même ensemble sans risque de collision.
2. **Le document mis en avant n'a pas d'`id` côté backend** (`routes/docs.js` :
   `POST /admin/docs/featured` écrit un objet unique, sans identifiant). Sa **date de
   publication** en tient lieu. Republier remplace `publishedAt`, produit donc un
   identifiant neuf, et rallume la pastille — ce qui est le comportement voulu.
3. **La liste est rafraîchie au démarrage de l'application** (`setTimeout` de 2,5 s dans
   `mat-core.js`), **pas** à l'ouverture de l'écran. Charger à l'ouverture rendrait la
   pastille structurellement inutile : elle ne s'allumerait qu'une fois l'écran déjà vu.
   Le délai évite de concurrencer les widgets d'accueil au premier rendu.

Le marquage « vu » (`_markDocsSeen()`) intervient **après** le rafraîchissement déclenché
par `openDocs()`, et **après** le rendu : un document arrivé pendant la consultation n'est
donc pas compté comme lu, et les pastilles restent visibles pendant toute la visite.

Conséquence assumée : au tout premier chargement après le déploiement, `mat_docs_seen` est
vide, donc **tous** les documents en ligne sont « nouveaux » et la pastille s'allume une
fois. C'est le prix à payer pour ne pas avoir à choisir entre « ne rien signaler à
personne » et « inventer un historique de consultation » ; une visite l'éteint.

⚠️ La pastille est produite par du JS mais habillée par du CSS en ligne
(`display:none` par défaut). Le test `tests/e2e/documents-officiels.spec.js` asserte donc
le **style calculé**, pas l'état interne — règle 7 du `CLAUDE.md`.

⚠️ **Deux pastilles, une par mise en page**, commandées ensemble par `refreshDocsBadge()` :
`#docs-badge` (carte de l'accueil) et `#docs-badge-desktop` (menu du haut). Sur ordinateur,
`.content` — l'accueil mobile — est en `display:none` : la carte n'a donc **aucune boîte**,
et seule la pastille du menu est peinte. Deux conséquences pour qui écrit un test :

- asserter `toBeVisible()` sur `#docs-badge` échoue en `desktop-chromium` sans qu'aucun
  défaut n'existe — il faut viser la pastille de la mise en page courante ;
- **ne pas figer une valeur exacte de `display`** : `refreshDocsBadge()` pose `inline-flex`,
  que le navigateur *blockifie* en `flex` quand le parent est un conteneur flex. La même
  pastille est donc calculée `inline-flex` sur mobile et `flex` sur ordinateur. La question
  utile est « allumée ou éteinte », d'où un `not.toHaveCSS('display', 'none')`.

### Badge « Territoria d’Or 2026 » de l'accueil (v4.127)

- **Deux badges dans le HTML**, un par mise en page : `.territoria-mobile` sous le `h1`
  de l'en-tête, `.territoria-bureau` dans `.d-hero-text` (affiché à partir de 1024 px).
  Le libellé est **écrit dans `index.html`** : il s'affiche même si aucun script ne charge.
- ⛔ Libellé avec l'apostrophe **typographique** (`’`, U+2019), jamais l'apostrophe droite.
- **Lecture vocale / lecteur d'écran** : l'emoji 🏆 est `aria-hidden`, seul « Territoria
  d’Or 2026 » est lu.
- **Contraste** : fond **opaque** or `#fcd34d` et encre `#3d2400`, déclarés ensemble
  (RGAA 10.5), 10:1. Pas de fond translucide : le badge est posé sur l'en-tête animé et sur
  la photo du hero bureau, où un contraste ne se mesure pas.
- **Animation** (`.territoria-anim`, posée par `js/mat-widgets.js`) : une seule fois par
  appareil, clé `mat_territoria_vu` en **chaîne brute** (lue en `localStorage` direct,
  comme `mat_conseil_tampon`), jamais sous `prefers-reduced-motion` — la clé est posée
  quand même. Échelle + reflet, **aucune variation d'opacité** : le badge est lisible à
  chaque image.
- Verrouillé par `tests/e2e/territoria.spec.js`.

### Conseil municipal — onglets Décisions/Projets et bandeau (v4.126)

`js/mat-conseil.js` (injecté par `mat-boot`, replis ADR-0032) anime les onglets
« 🗳️ Décisions » et « 🏗️ Projets » de `#ov-conseil` et le bandeau d'accueil
« 🏛️ Conseil du 31 août : 8 décisions ». Points à connaître avant d'y toucher —
le détail est dans l'**ADR-0052** :

- **données** : `data/conseil.json`, statique et versionné (aucune IA, pas de
  Redis, rien d'inventé — un champ `null` n'affiche rien). Servi **réseau
  d'abord** par le SW, précaché **sans `?v=`**, comme `jeux/jeux.json` ;
- **visibilité calculée** : séance = `publie` + `date ≥ depuis` (mandat en
  cours) ; projet = `publie` + une séance source visible ; doublon d'`id` =
  première occurrence + `console.warn` ;
- `openConseil(onglet)` accepte `'elus'` (défaut), `'decisions'`, `'projets'`.
  ⚠️ L'enveloppe stats de `mat-core.js` **doit transmettre l'argument** — sans
  lui, le bandeau retombe sur « Les élus ». Les onglets ne créent **aucune
  entrée d'historique** ;
- ⛔ `mat_conseil_vu` et `mat_conseil_tampon` sont des **chaînes brutes**
  (`localStorage` direct) : `matStore.get` JSON-parse et **détruit** une clé
  dont la valeur est un id nu comme `2026-08-31` (ADR-0052 §4) ;
- consulter l'onglet Décisions **marque la séance vue** (bandeau et pastille
  bureau s'éteignent sur cette seule règle) ;
- le sceau est un SVG décoratif (pas le tampon officiel) ; l'animation tampon
  joue une fois par séance, jamais sous `prefers-reduced-motion` ; les
  couleurs des thèmes du JSON restent des **accents** (liseré), jamais du
  texte ;
- au bureau, **seul `#ov-conseil`** passe à 960 px (les autres overlays
  restent des volets de 520 px).

Tests : `tests/e2e/conseil.spec.js`.

### « Le saviez-vous ? » — aucune IA à l'exécution

`js/mat-saviez-vous.js` affiche un fait par jour sur la commune. **Le contenu ne provient
jamais d'un modèle de langage au moment de l'affichage** — c'est une règle, pas une
préférence, formalisée par l'[ADR-0012](adr/0012-saviez-vous-corpus-verifie-sans-ia-a-l-execution.md).

Deux sources, et deux seulement :

1. **`data/saviez-vous.json`** — corpus versionné et relu. Chaque entrée porte une
   `source` et une `url`, **affichées à l'écran**. Une entrée sans source fait échouer la
   CI (`tests/e2e/saviez-vous.spec.js`, test « intégrité du corpus »).
2. **`SV_CALCULES`** dans le module — des générateurs d'arithmétique pure (distances
   orthodromiques depuis les coordonnées de la commune, jours fériés). Le calcul *est* la
   preuve.

Deux points de vigilance pour qui reprendra ce code :

- **Le corpus ne contient que des questions**, jamais des affirmations. C'est ce qui
  interdit structurellement d'afficher une contre-vérité : seule la révélation, après la
  réponse de l'habitant, porte du contenu factuel.
- **L'ordre du corpus est éditorial, pas aléatoire.** `_ordonner()` fait tourner les
  catégories à tour de rôle (`SV_ORDRE_CATEGORIES`), du plus surprenant au plus aride :
  deux questions d'urbanisme ne peuvent pas se suivre tant qu'il reste de la matière
  ailleurs. À l'intérieur d'une catégorie, l'ordre est celui de **déclaration du corpus** —
  aucun hasard. Un mélange y avait été essayé puis retiré : il plaçait au premier jour une
  question sur les jours fériés en France, alors que la rubrique porte sur la commune.
  Motif : avec 18 entrées d'urbanisme sur 75, un mélange aveugle ouvrait la rubrique sur
  des règles de construction — utile, mais mauvaise entrée en matière.
- **La rotation compte les jours depuis `SV_ORIGINE`**, pas depuis le 1er janvier. Avec
  un quantième d'année, le premier jour affiché aurait été la 213e entrée du cycle, soit
  sa fin — là où les catégories les plus fournies se retrouvent seules, réduisant à néant
  l'ordre éditorial. Effet de bord bienvenu : plus de saut au changement d'année.
- **`SV_GRAINE` et `SV_ORIGINE` ne doivent plus changer** : les modifier ferait rejouer
  des faits déjà vus et en sauterait d'autres. Tout le village voit le même fait le même
  jour, c'est un engagement implicite.

#### Relire le corpus avant de le fusionner

`revue-saviez-vous.html` liste le corpus complet dans l'**ordre réel de passage**, avec la
date à laquelle chaque question tombera, sa réponse, son explication et sa source. C'est
l'outil de la relecture exigée par la RG-16.13 — qui a lieu **avant** le merge, pas après :
la mise en service a montré qu'une règle qu'aucune étape n'impose n'est qu'une intention.

La page **ne réordonne rien de son côté**. Elle appelle deux fonctions exposées par le
module :

| Fonction | Rôle |
|---|---|
| `window.matSaviezVousInventaire()` | Promesse → corpus ordonné, entrées calculées résolues, marquées `calculee` / `indisponible` |
| `window.matSaviezVousDatePassage(rang, taille)` | `{ jour, date, dejaVue, aujourdhui }` pour un rang donné |

C'est délibéré : une seconde implémentation de `_ordonner()` finirait par diverger, et la
revue certifierait alors autre chose que ce que voient les habitants. Même raison d'être
que la source unique pour les associations ou pour l'opérateur fibre. Si vous touchez à
l'ordonnancement, la revue suit automatiquement — et les tests
`revue : …` de `tests/e2e/saviez-vous.spec.js` le vérifient.

⚠️ La page est **hors précache** : c'est un outil de la mairie, pas un écran habitant. Elle
n'a donc pas à être disponible hors ligne, et n'alourdit pas l'app installée.

**Ajouter des entrées.** Elles se placent **à la fin de leur catégorie** (l'ordre du tableau
est l'ordre de passage) et chacune doit porter une source **réellement consultée**. Si la
source ne peut pas être ouverte, l'entrée ne s'écrit pas : c'est la RG-16.12.

INSEE, IGN, POP/Mérimée, Hub'Eau et Wikipédia sont inaccessibles depuis l'environnement de
développement (403 au CONNECT). Le contournement qui marche n'est pas d'aller les chercher,
c'est que **la mairie transmette le document** — un bulletin municipal, un extrait de page,
une plaquette de syndicat. C'est ainsi que sont nées les catégories `histoire` et
`patrimoine` et la série sur l'eau : à partir d'un texte fourni, pas d'un accès réseau.

⚠️ **Une nouvelle catégorie doit être déclarée dans `SV_ORDRE_CATEGORIES`**, sinon elle est
reléguée en fin de rotation par ordre alphabétique. Et attention au point suivant :
`_construire()` fait `fixes.concat(calc)`, donc pour une catégorie qui contient **à la fois**
des entrées du JSON et des entrées calculées, les entrées du JSON passent **avant** les
calculées — quelle que soit la date d'ajout. C'est pourquoi `histoire` et `patrimoine` sont
des catégories distinctes de `decouverte` : y verser des entrées JSON les aurait placées en
tête de rotation, devant les distances calculées qui ouvrent la rubrique depuis sa mise en
service.

### Régions `aria-live` — la règle du silence

`js/mat-saviez-vous.js` introduit la **première région `aria-live` du dépôt**
(`role="status" aria-live="polite" aria-atomic="true"` sur la révélation). Deux principes
à reprendre pour les suivantes :

- **N'annoncer que ce qui vient de changer sous l'action de l'utilisateur.** Ici, la
  région est vide tant que l'habitant n'a pas répondu ; elle ne se remplit qu'à ce
  moment-là.
- **Ne jamais y déverser des données qui arrivent en rafale.** Une région live alimentée
  par des chargements asynchrones successifs bavarderait sans fin dans l'oreille d'un
  utilisateur de lecteur d'écran. Si le cas se présente, il faut regrouper et temporiser.

### Manifest PWA

`manifest.webmanifest` définit le nom, les icônes, la couleur de thème et l'orientation.  
Vérifier la cohérence avec `<meta name="theme-color">` dans `index.html`.

**Thème par défaut et écran d'ouverture (v4.132)** — le thème par défaut est **bleu** :
`MAT_THEME_DEFAUT` (`js/mat-accessibility.js`) et le script anti-flash d'`index.html`
(`saved.theme || 'bleu'`) doivent rester en phase. ⛔ Le défaut n'est **jamais écrit**
dans `mat_accessibility` (`setTheme(…, false)`) : seul un choix de l'habitant l'est,
sinon un futur changement de défaut ne lui parviendrait plus. ⚠️ Un habitant qui avait
modifié **un autre** réglage avant la v4.132 a `theme: 'vert'` enregistré et reste en vert.
`background_color`/`theme_color` du manifeste et `<meta name="theme-color">` sont le bleu
`#1a3a5c` : l'écran de lancement du téléphone (icône sur `background_color`) s'enchaîne
avec le splash `#app-splash`, qui affiche le **même blason** (`icon-192.png`) sur une
carte blanche. Animation du splash : halos en `radial-gradient` (⛔ pas de `filter:blur`,
coûteux pendant le chargement), seuls `transform`/`opacity` bougent, tout est fini avant
la disparition (~1 s, `hideSplash`) ; sous `prefers-reduced-motion`, écran fixe.

**Raccourcis (`shortcuts`, v4.123)** — MEL, Signalement, Météo, Agenda. ⛔ **Un raccourci
n'est rien tant que son hash n'est pas routé** par `handleMatHashRoute` (`js/mat-core.js`) :
`./#signal` figurait au manifeste depuis l'origine sans être routé, et le raccourci ouvrait
l'accueil sans rien dire. `tests/e2e/manifeste-raccourcis.spec.js` ouvre chaque raccourci
déclaré et exige son écran — en ajouter un, c'est aussi l'ajouter à la table `ECRAN` du test.

**Captures (`screenshots`, v4.123)** — `img/screenshots/*.webp`, fiche d'installation
enrichie de Chrome Android (`form_factor: narrow` ; aucune capture `wide`, donc pas de fiche
enrichie sur ordinateur). Tirées des écrans du film (`film/ecrans/`). ⛔ **Aucune capture
ne montre d'annonce communale** : l'accueil du film affiche une « Brocante de la commune »
fabriquée, qui se lirait comme une information de la mairie — il est donc écarté (même
règle que `film/README.md`). ⚠️ Chrome **ignore sans erreur** une capture non conforme
(taille déclarée ≠ réelle, côté < 320 ou > 3840 px, ratio > 2,3) : le test le vérifie. Ces
images ne sont **pas précachées** — seul le navigateur les lit, à l'installation.

**`launch_handler: navigate-existing`** — un raccourci ou un lien capturé réutilise la
fenêtre déjà ouverte : c'est une navigation de fragment, donc `hashchange` → même routage.

### 🎨 Aperçu des ambiances (outil mairie, v4.51)

Pour visualiser une ambiance sans attendre la météo ou la saison correspondante :

1. Ouvrir **♿ Personnalisation** depuis l'accueil.
2. **Cinq appuis rapides sur le titre** « ♿ Accessibilité & Personnalisation »
   (moins de 800 ms entre deux appuis).
3. Un panneau propose trois listes : **Météo** (dégagé, nuageux, couvert,
   brouillard, pluie, averses, orage, neige), **Moment** (plein jour, aube,
   crépuscule, nuit) et **Saison / fête** (Noël, Nouvel An, printemps,
   14 Juillet, Halloween, automne). Le bandeau se met à jour à chaque choix.
4. « Revenir au réel » rend la main à la météo réelle.

Garanties de non-perturbation, à préserver si l'outil évolue :

- ⚠️ Un **appui long** avait été essayé d'abord : inutilisable au doigt, car le
  moindre micro-déplacement l'annulait. Le test Playwright maintenait une souris
  parfaitement immobile — il validait donc un geste que la main humaine ne
  reproduit pas. Ne pas y revenir sans simuler un vrai doigt (léger glissement).
- **Aucun élément visible** : pas de bouton, pas de paramètre d'URL. Le panneau
  n'est **construit qu'à l'ouverture** — il n'existe donc pas dans le DOM des
  habitants, ni pour les audits d'accessibilité.
- **État en mémoire seulement** (`_ambSim`) : aucun `localStorage`. Tout
  rechargement revient à l'ambiance réelle, même si l'aperçu a été laissé actif.
- Un bandeau orange **« APERÇU — ambiance simulée, non réelle »** reste affiché
  tant que la simulation tourne.

Couvert par `tests/e2e/ambiance.spec.js` : absence du DOM avant ouverture, appui
bref sans effet, simulation effective, et absence de trace persistée après arrêt.

### Statistiques d'usage — le tracking ne doit jamais bloquer l'UI

`trackStat()` (défini dans `js/mat-utils.js`) est appelé à l'ouverture de chaque
écran via les wrappers de `js/mat-core.js`. Ces appels passent **obligatoirement**
par le helper `_track()` (garde `typeof trackStat === 'function'` + `try/catch`) :
si `mat-utils.js` n'a pas pu être chargé ou exécuté (réseau instable, cache
partiel), un appel direct lèverait une `ReferenceError` **avant** d'ouvrir
l'overlay — le bouton ne réagirait alors plus du tout (issue #324). Même garde
dans `js/mat-forms.js`, où un `trackStat` absent faisait afficher « Erreur
d'envoi » sur une demande pourtant transmise. Règle : **une statistique ne doit
jamais faire échouer une action habitant.**

### ⚠️ Données météo — `daily[0]` est HIER

Le backend interroge Open-Meteo avec **`past_days=1`** : les tableaux `daily`
commencent la veille (`daily[0]` = hier, `daily[1]` = aujourd'hui). **Ne jamais
indexer `daily` en dur** — utiliser `meteoTodayIndex(daily, nowDate)`
(`js/mat-widgets.js`), qui cherche la date du jour dans `daily.time` et renvoie `-1`
si elle est absente (à traiter comme « je ne sais pas », pas comme `0`).

Les heures d'Open-Meteo sont **locales sans fuseau** (`2026-07-29T06:32`) :
`Date.parse` les interprète dans le fuseau de l'appareil. Comparer via
`meteoParisNowMinutes()` / `meteoIsoToMinutes()`, qui ancrent tout sur Europe/Paris.

Lire l'indice 0 en croyant lire aujourd'hui a produit un bug d'un jour resté invisible
plusieurs versions (phase « nuit » 24 h/24, soleil et crépuscule jamais déclenchés).
Voir **ADR-0007** — et les tests de régression `tests/e2e/ambiance.spec.js`, dont le
jeu de données reproduit volontairement la vraie forme de la réponse.

La même erreur a été retrouvée deux fois en v4.77 dans `loadMeteoDetail` :
« Prochains risques » lisait `daily.uv_index_max[1]` en l'annonçant **« Demain »**
(c'était l'UV du jour même), et **💡 Conseils du jour** lisait `[0]`, c'est-à-dire les
températures et l'UV **de la veille** — un conseil canicule pouvait donc manquer le
jour où il servait. Les deux passent désormais par `meteoTodayIndex`.

### ⚠️ « Aujourd'hui » / « Demain » — jours de calendrier, jamais une durée (v4.100)

La carte « Prochaine manifestation » de l'accueil (`loadEvents`, `js/mat-widgets.js`)
calculait son libellé ainsi :

```js
var diff = Math.ceil((first.start - new Date()) / (1000*60*60*24));   // ⛔
```

Ce quotient mesure une **durée**, alors que le libellé parle de **dates**. Le 31 août
2026 à 7 h 28, le conseil municipal du 31 août à 19 h était à 11 h 32, soit 0,48 jour :
`Math.ceil` → 1 → **« Demain »**, juste sous la date « 31 août ». Aucun arrondi ne
rattrape ce calcul — `Math.floor` produit la faute symétrique (un événement de demain
matin devient « Aujourd'hui » quand on regarde le soir).

**Source unique** : `matDaysUntil(date)` et `matDaysLabel(jours, suffixe)` dans
`js/mat-utils.js`. `matDaysUntil` ramène les deux dates à **minuit local** avant de
soustraire, puis arrondit avec `Math.round` — indispensable pour les journées de 23 h
et 25 h des changements d'heure. Il renvoie `NaN` sur une date invalide.

`daysUntil` de `js/mat-desktop.js` **délègue** désormais à `matDaysUntil` (copie locale
conservée en repli seulement). C'est la divergence entre les deux implémentations —
le bureau juste, le mobile faux — qui avait laissé le bug vivre.

⛔ La division par `86400000` reste légitime pour ce qu'elle mesure vraiment : une durée
(péremption d'un cache, ancienneté d'une donnée). Elle ne l'est jamais pour écrire
« aujourd'hui », « demain » ou « dans N jours ». Verrouillé par
`tests/e2e/prochaine-manifestation.spec.js`, qui sert un agenda iCal fabriqué (les tests
tournent sans backend) et couvre l'événement du jour à 23 h 59. Voir **ADR-0031**.

### Carte d'alerte météo et « Prochains risques » (v4.77)

`meteoBuildAlertRiskCard` (`js/mat-widgets.js`) rend une seule carte, en deux blocs :

- **L'alerte** — pastille de niveau, zone, phénomène, puis une **frise** (`meteoAlertProgress`)
  qui situe l'instant présent entre `start` et `end` et affiche le temps restant. Le dépliant
  `<details>` « Touchez pour le détail » a été supprimé : il ne faisait que redire les deux
  dates et le résumé déjà visibles. Le texte du bulletin n'est affiché que si Météo-France l'a
  réellement fourni (`vigilance.main_text`) — le repli de `meteoAlertSummary` (« Vigilance
  orange en cours sur le Loiret. ») est mot pour mot ce que dit déjà la pastille.
- **Les risques** — `meteoBuildRiskItems` renvoie des objets `{icon,label,when,value,pct,tone}`
  rendus en jauges. Trois règles anti-bruit : le risque déjà porté par la vigilance en cours
  n'est pas répété (`phenomenon_id` 1/3 → rafales, 2/3/4 → pluie), l'UV ne remonte qu'à partir
  de **8** (seuil « très fort », le même que les conseils du jour ; à 6 l'item s'affichait tous
  les jours de l'été), et sous une vigilance le bloc entier disparaît s'il n'a rien à dire —
  sinon il annonçait « aucun risque notable » juste sous une alerte orange.

Les **gestes de protection** ne sont pas dans cette carte : ils vivent dans le bloc
**💡 Conseils du jour** du même overlay, qui existait déjà et qu'une vigilance en cours
alimente maintenant (vent violent, orages, neige-verglas… n'y déclenchaient auparavant
aucun conseil, faute de seuil de température atteint).

### Fenêtre météo — carte « Maintenant » et hors-ligne (v4.78)

`meteoBuildNowCard` affiche les mesures du moment : température, **ressenti**, humidité,
pression, rafales maximales du jour, avec les tendances sur trois heures (`meteoTrend`).
Ces sept valeurs étaient déjà calculées par `loadMeteoDetail` et **jamais rendues** — sept
variables mortes et une douzaine de règles CSS orphelines. Si `temperature_2m` manque, la
carte entière n'est pas rendue. Rafales et pression ont quitté le bloc **🌿 Air**, où elles
n'avaient rien à faire.

Trois règles à ne pas défaire, détaillées dans **ADR-0022** :

- **Pas d'écart aux normales** tant qu'aucune source ne le porte. Les tableaux
  `NORM_MAX`/`NORM_MIN` codés en dur ont été supprimés : sans station ni période citée,
  « +6° au-dessus des normales » est une donnée inventée (ADR-0018). Depuis la **v4.79**,
  la condition est remplie — voir la sous-section suivante.
- **Aucun `|| 0` sur une mesure.** Un `weather_code` absent devenait le code 0, soit ☀️
  « Ciel dégagé », et une température absente devenait 0 °C. Une donnée qu'on n'a pas
  s'écrit « – ». L'UV porte une pastille d'échelle OMS (`meteoUvLevel`), dont le palier 8
  est celui des prochains risques et des conseils du jour.
- **Cache hors-ligne daté.** `mat_meteo_cache` garde le dernier bulletin avec son
  horodatage ; `loadMeteo` s'y replie en cas d'échec réseau et `meteoPaintHeader` le dit
  (« 📡 Hors ligne · relevé de 15h58 »). Au-delà de **6 h** le cache n'est plus servi, et
  une **vigilance expirée est retirée** avant réaffichage — sinon on servirait une alerte
  terminée comme si elle courait encore.

Côté accessibilité, les deux carrousels (`.meteo-hourly-track`, `.meteo-days-scroll`)
portent `tabindex="0"` + `role="group"` + nom accessible : sans `tabindex`, un conteneur
défilant est hors d'atteinte au clavier sous Chrome (ADR-0016). Les titres de section sont
de vrais `<h3>`.

### Écart à la normale du mois (v4.79)

`meteoBuildNormLine(daily, normales, nowDate)` ajoute une ligne à la carte « Maintenant » :

```
Maximale prévue aujourd'hui   31 °C          [ +5,4 °C ]
Normale de juillet : 25,6 °C · réanalyse ERA5
```

⚠️ **Cette ligne doit tenir sur une seule ligne, y compris en `html.font-xl`.** Elle en
occupait deux dès le réglage « grand texte », et la carte gagnait 35 px pour rien (v4.80).
Deux conséquences à ne pas défaire :

- la **période** (1991-2020) est écrite dans la ligne de sources en pied de fenêtre
  (« Prévisions et normales 1991-2020 Open-Meteo »), plus dans la carte — chaque fait reste
  visible, une seule fois ;
- le mois passe par `meteoMoisPrefixe()`, qui élide devant une voyelle : `'de ' + mois`
  écrivait « Normale de août » trois mois par an (avril, août, octobre).

Le libellé de la tuile voisine est « Rafales 24 h » et non « Rafales · 24 h » : la puce
médiane offrait un point de coupure de plus, et la tuile passait à deux lignes. Les deux
comportements sont mesurés sur le rendu dans `tests/e2e/meteo-overlay.spec.js`.

Les normales viennent du **backend** dans le champ `normales` de `/meteo/commune`
(`chatbot-mairie-mezieres/lib/normales.js`, `GUIDE-ADMIN.md` §6quinquies). Aucun appel
supplémentaire côté app — et comme elles voyagent dans la même réponse, elles suivent le
cache `mat_meteo_cache` **sans une ligne de code de plus**.

Cinq points à ne pas défaire (**ADR-0024**) :

- **ERA5 est une réanalyse, PAS une station.** La ligne affichée le dit (« réanalyse
  ERA5 »), le payload aussi (`reanalyse: true`, `station: null`), et un test vérifie que le
  mot « station » n'apparaît pas. Annoncer une maille de modèle comme un relevé local
  serait la faute de l'ADR-0022 sous une autre forme.
- **On compare la maximale du JOUR à la normale des MAXIMALES.** Comparer la température
  de l'instant à une moyenne mensuelle de maximales dirait « bien en dessous des normales »
  tous les matins : faux, à partir de chiffres justes. Et l'indice du jour vient de
  `meteoTodayIndex` — `daily[0]` est **hier** (ADR-0007).
- **Le mois est lu sur `daily.time[dayIdx]`**, pas sur l'horloge du navigateur : le 1er du
  mois, les deux ne disent pas la même chose.
- **Emphase à partir de 3 °C** seulement, et le signe (+ / −) porte le sens autant que la
  couleur (lisible en niveaux de gris, et pour un daltonien).
- **Tout ou rien** : pas de normales, pas de maximale du jour, mois introuvable → aucune
  ligne. C'est un complément, pas une mesure attendue : il ne s'écrit pas « – ».

> Le mode sombre a ses propres règles (`html.theme-sombre .meteo-now-norm…`) : sans elles,
> le bloc garderait son dégradé clair et son texte `#4b5563` — gris foncé sur gris foncé,
> le défaut corrigé en v4.78 sur les titres 🌿 Air.

### Effets visuels — ambiance météo, View Transitions, confettis

Trois effets « vitrine » introduits en v4.44, tous en **amélioration progressive**
(aucune dépendance, dégradation silencieuse) :

- **Header météo vivant** (`js/mat-ambiance.js` + styles `amb-*` dans `css/mat.css`) :
  `matHeaderAmbiance()` lit `window._meteoData` (alimenté par `loadMeteo`) et pose
  sur `.header` une classe de famille météo (`amb-rain`, `amb-snow`, `amb-storm`,
  `amb-fog`, `amb-cloudy` code WMO 2, `amb-overcast` code 3 — nuages dérivants,
  teinte grisée pour le couvert) et une classe de phase du jour (`amb-dawn`, `amb-dusk`, `amb-night`,
  bornes = lever/coucher Open-Meteo ± 40 min). Les particules (pluie/neige/brume,
  éclairs) sont des `<span>` animés en CSS dans une couche `.header-amb` ; la phase
  est ré-évaluée toutes les 10 min sans appel réseau. Les teintes de dégradé ne
  s'appliquent **jamais** sur les thèmes d'accessibilité (`high-contrast`,
  `colorblind-mode`) ni sur le thème Sombre (déjà nocturne) ; le thème **Bleu** a
  ses propres déclinaisons dans sa gamme (`html.theme-bleu … .header.amb-*`).
  Les particules (nuages, pluie…) s'affichent sur tous les thèmes. Règle de
  calibrage : l'effet doit être perceptible en **quelques secondes** (temps réel
  passé sur l'accueil) — c'est pourquoi les nuages traversent en ~25-45 s.
  Si « Réduire les animations » est actif : teinte statique seule, aucune
  particule. Le header étant masqué en desktop (≥ 1024 px), l'effet est
  mobile/PWA uniquement.
- **Ciel dégagé** (`_ambClearSky()`, v4.47 ; rendu revu en v4.48) : codes WMO 0-1
  → **reflet d'objectif** construit par `_ambFlare()` — cœur lumineux compact
  (`.amb-sun-core`), branches d'étoile de longueurs **inégales**
  (`.amb-flare-ray`, angle et longueur posés en JS) et chaîne de cercles irisés
  (`.amb-flare-ghost`) alignés sur l'axe du reflet — + teinte `amb-sunny` en
  plein jour ; étoiles scintillantes
  (`.amb-star`, réutilise `ambTwinkle`) en phase `night` (13 étoiles, éclat 1) et,
  en retrait, à l'**aube et au crépuscule** (`stars-dim` : 6 étoiles, éclat 0,5).
  Sans ces dernières, le bandeau restait vide ~80 min autour du coucher — soit
  l'heure où l'app est le plus consultée.
  ⚠️ **`.amb-star` est une règle à surveiller.** Une accolade fermante orpheline
  laissée juste au-dessus d'elle dans `css/mat.css` l'a rendue morte de la v4.52.1
  à la v4.60 : le parseur CSS consomme le `}` surnuméraire **avec le sélecteur qui
  suit**, donc une seule règle disparaît et le reste du fichier s'applique
  normalement. Les `✦` étaient bien posés par le JS, mais en `position:static` et
  sans scintillement — invisibles. Les tests d'ambiance passaient tous, car ils
  n'assertaient que `dataset.kind` (la composition), jamais le rendu. Depuis :
  `scripts/check-css.js` en CI + un test E2E sur le style calculé. Voir **ADR-0015**.
- **Composition des effets** (`_ambCompose()`, v4.50 ; **tout se cumule** depuis la
  v4.128) — la couche superpose plusieurs effets, sa clé est leur jointure
  (`dataset.kind` = `"stars+noel"`, `"rain+noel"`, `"sun+hiver+noel"`). Ordre de
  peinture : ciel ou météo, puis décors (saisons, fêtes). Seules **deux vraies
  contre-indications** subsistent :
  1. **Pas de soleil ni d'étoiles sous la météo** (pluie/neige/orage/brouillard/
     nuages) : le ciel est couvert, c'est ce qui rend le rendu crédible. Les
     décors, eux, restent (guirlande sous la pluie).
  2. **Nuit/aube/crépuscule** : seuls les décors **du soir** de
     `_AMB_FEST_NOCTURNES` (Noël, Nouvel An, 14 Juillet, Halloween, hiver) sont
     peints ; les décors **diurnes** (pétales, feuilles, œufs) s'effacent — des
     feuilles qui tombent à 19 h dans le noir de novembre n'évoquent rien.
  Avant la v4.128, la météo excluait tout décor, un décor excluait le soleil et
  une seule période festive était retenue : rien n'y obligeait visuellement.
  Conséquence voulue en hiver : le soleil se couchant vers 16 h 55, les étoiles
  occupent une grande partie de la soirée — c'est la réalité du ciel.
  ⚠️ Deux contraintes issues du terrain, à ne pas défaire : la source est en
  **haut à gauche** (à droite, elle voilait l'illustration MAT & MEL) et le cœur
  est **petit et intense** plutôt que large et diffus — une tache large lave le
  texte de la date, alors que de fines branches le traversent sans nuire à la
  lisibilité. Pas de rotation, mais une dérive et une palpitation **franchement
  perceptibles** : une animation trop timide revient à ne rien animer.
- **Calendrier festif** (`_ambFestive()` dans `js/mat-ambiance.js`, dates
  révisées en v4.52) : quand la météo est calme (aucune famille météo active),
  le header se décore selon la période. Deux natures de fenêtres, toutes
  **courtes** :

  | Période | Fenêtre | Effet |
  |---|---|---|
  | Printemps | 20-22 mars | pétales 🌸 |
  | Été | 21-23 juin | papillons qui traversent (`.amb-papillon`) |
  | Automne | 23-25 septembre | feuilles **oscillantes** (`.amb-leaf`) |
  | Hiver | 21-23 décembre | givre fixe aux angles (`.amb-givre`) |
  | Pâques | samedi → lundi de Pâques | œufs pastel |
  | 14 Juillet | 13-14 juillet | fanions tricolores + feux d'artifice |
  | Halloween | 29-31 octobre | chauves-souris + feuilles |
  | Noël | 15-30 décembre | guirlande **festonnée** + étoiles dorées |
  | Nouvel An | 31 déc – 2 janvier | étincelles |

  **Les saisons annoncent un début sur 3 jours** — elles n'habillent pas des
  semaines entières. Les dates d'équinoxe et de solstice varient d'un jour
  selon les années ; la fenêtre de 3 jours absorbe l'écart.

  `_ambFestive()` renvoie la **liste** des périodes actives (et non plus la
  première) : **Pâques** (fenêtre mobile, calculée via `_getFeriesForYear` de
  `mat-jours-feries.js` avec garde `typeof` : chargé en async par mat-boot, il
  peut arriver après la 1re évaluation) peut coïncider avec le printemps, et
  l'**hiver** (21-23 déc) est contenu dans **Noël** : givre et guirlande
  s'affichent ensemble.

  Choix de rendu issus du terrain, à ne pas défaire sans raison : la guirlande
  de Noël est **festonnée** (`.amb-cordon` + `.amb-ampoule` le long d'une courbe
  en sinus) — une simple rangée de points alignés ne se lisait pas comme une
  guirlande ; Noël **n'a plus de flocons** (ils se lisaient comme « il neige »
  alors qu'il s'agit d'un décor) ; l'été a des **papillons** — une « poussière de
  lumière » se lisait comme des bulles, sans rapport perçu avec la saison ; les
  feuilles d'automne ont leur **propre keyframe** (`ambLeaf` : forte oscillation
  latérale + rotation — une feuille ne tombe pas droit comme un flocon) ; le
  14 Juillet est passé des confettis aux **fanions + feux d'artifice**, avec
  17 fanions et 5 éclosions décalées de 0,9 s — avec 3 éclosions à 2,6 s
  d'intervalle, l'effet paraissait totalement figé.

  Météo, saisons et fêtes se **cumulent** (voir *Composition des effets*) ;
  mêmes règles d'accessibilité (aria-hidden, `prefers-reduced-motion`).
- **View Transitions** (`_ovVisual()` dans `js/mat-core.js`) : l'ouverture/fermeture
  des overlays passe par `document.startViewTransition` quand l'API existe.
  ⚠️ **Seul le changement visuel est dans la transition** — l'hydratation lazy des
  `<template data-lazy-ov>`, la pile `_ovStack` et les attributs ARIA restent
  synchrones, car les appelants font `getElementById` dès le retour d'`openOv()`.
  Les trois promesses de la transition (`ready`, `updateCallbackDone`,
  `finished`) reçoivent un `catch` neutre : leur rejet (`AbortError`) est normal
  quand une transition en remplace une autre, et sans ce garde il remontait dans
  Sentry sur WebKit/Safari. Voir ADR-0005.
- **Confettis** (`matCelebrate()` dans `js/mat-ambiance.js`) : canvas éphémère
  (~1,8 s, ~90 particules) appelé — toujours via
  `try{ if(typeof matCelebrate==='function') matCelebrate(); }catch(_){}` — à la
  soumission réussie d'une idée, d'un signalement, d'une demande de contact ou
  d'un bug (`js/mat-forms.js`). Jamais si « Réduire les animations » est actif.

---

## 8. Notifications push

### Architecture

```
Navigateur                Backend (Render)
    │                          │
    ├── /push/subscribe ──────▶│  Stocke l'endpoint dans Redis
    │                          │
    │◀── notification ─────────┤  web-push → endpoint navigateur
    │   (titre, body, icône)   │
```

### Routage du clic sur une notification

Le payload push porte `data.open` (type d'écran cible). Le clic est routé en **trois
endroits à garder synchronisés** — ajouter un type = modifier les trois :

1. `service-worker.js` (`notificationclick`) — app déjà ouverte : `postMessage({action})`
2. `notif.html` — app fermée : landing `?open=…` → redirection `index.html#hash`
3. `js/mat-core.js` — récepteur `postMessage` + routeur `handleMatHashRoute()`

| `data.open` | Écran ouvert |
|---|---|
| `actu` (+ `actuId`) | Détail de l'actualité |
| `meteo` | Overlay météo |
| `dechets` | Calendrier des déchets |
| `idees` / `signalements` / `bugs` / `contact` | Écran correspondant |
| *(défaut)* | Notifications/actus |

### VAPID

La paire de clés VAPID identifie le serveur émetteur. Générée une fois avec `npx web-push generate-vapid-keys` et jamais changée (sinon tous les abonnements deviennent invalides).

La clé publique est présente en **deux endroits** :
- Variable d'env `VAPID_PUBLIC_KEY` côté backend
- Dans `js/mat-utils.js` côté frontend (constante `VAPID_PUB` ligne 13) — consommée par `mat-pwa-notif.js`, `mat-dechets-notif.js` et `mat-actus.js`

### ⚠️ `mat-pwa-notif.js` est injecté — il ne présuppose aucun autre `.js` (v4.100)

Ce fichier n'a **pas** de balise dans `index.html` : `js/mat-boot.js` l'injecte
(`document.createElement('script')`). L'ordre d'exécution semble garanti — `mat-boot.js`
est le dernier `defer`, donc `mat-core.js` est déjà passé — mais il ne l'est que si **les
deux fichiers arrivent**. Un `js/mat-core.js?v=…` absent du cache du service worker, ou
une requête coupée sur ce seul fichier, suffit à casser le lien.

C'est ce qu'a remonté Sentry (issue #425) :

```
ReferenceError: isStandaloneMode is not defined
  at checkFirstStandaloneRun (/js/mat-pwa-notif.js:219:3)
```

L'erreur tombait sur la **première ligne** de la fonction, donc emportait tout ce qui
suit : le drapeau `INSTALL_KEY` (la bannière « Installer » revenait chez quelqu'un qui
avait déjà installé), `trackInstallOnce({method:'standalone'})` (le badge « N Macérien(ne)s
ont installé MAT » sous-comptait) et surtout `showPostInstallNotifPrompt()` — l'habitant
n'était **jamais** invité à activer les alertes. Rien ne se voyait à l'écran.

Le garde-fou est du côté de l'appelant : `_isStandaloneModeSafe()` teste
`typeof isStandaloneMode === 'function'` (le `typeof` d'un identifiant non déclaré ne lève
pas) et refait sinon le test lui-même. `mat-core.js` publie en regard
`window.isStandaloneMode = isStandaloneMode;` pour marquer le point d'entrée.

⛔ **Règle pour tout module injecté par `mat-boot.js`** — `mat-pwa-notif.js`,
`mat-dechets-notif.js`, `mat-jours-feries.js`, `mat-sondages.js`, `mat-carte3d.js`,
`mat-saviez-vous.js`, `mat-plui.js`… : jamais d'appel direct à une fonction d'un autre
fichier, surtout dans une sortie anticipée (`if (!f()) return;`) où le plantage emporte le
plus de code. Les tests E2E ne voient pas cette classe de bug (le service worker y est
bloqué, ADR-0006) : la détection reste Sentry. Voir **ADR-0032**.

### Modules chargés à la demande (v4.112)

Quatre modules ne sont plus injectés au démarrage mais à la **première ouverture
de leur écran** : `mat-carte3d.js` (98 Ko), `mat-guide-arrivee.js`,
`mat-entreprises.js`, `mat-associations.js`. Un relais `matDifferer(src, noms)`
(dans `js/mat-boot.js`) prend la place de la fonction d'ouverture, charge le
module au premier appel — le module redéfinit la fonction, donc le relais
disparaît — puis lui passe la main. 136 Ko retirés du démarrage.

⛔ **Ne différer qu'un module sans effet de bord au chargement.** `mat-eau8.js`
**enveloppe** `window.loadMeteoDetail` pour y greffer la section « eau » : son
ordre par rapport à `mat-widgets.js` est signifiant, le différer le ferait
envelopper une fonction déjà appelée, ou aucune. Même chose pour `mat-plui.js`
et `mat-sondages.js`, qui alimentent une pastille de l'accueil dès leur
chargement. Le critère n'est pas la taille, c'est « ce module ne fait rien tant
qu'on ne l'appelle pas ».

⚠️ Ces fichiers **restent dans `PRECACHE_URLS`**, et ce n'est pas contradictoire :
le précache sert l'habitant qui a installé l'application (ouverture instantanée,
y compris hors connexion), le chargement à la demande sert la **première
visite**, qui n'a pas encore de service worker.

⚠️ Un module chargé ainsi arrive après les autres, dans un ordre qui n'est plus
garanti : la règle ADR-0032 ci-dessus s'y applique intégralement.

Voir **ADR-0041**.

### Abonnements expirés

Quand un endpoint répond 410 ou 404 (endpoint révoqué par FCM/APNs après mise à jour du navigateur), le backend met le champ `sub` à `null` dans l'entrée Redis — il **ne supprime pas** le token. Le frontend re-synchronise l'abonnement à la prochaine ouverture de l'app via `_registerPendingNotifyTokens()` (dans `mat-actus.js`, appelée par `mat-pwa-notif.js`). Voir ADR-0003 du repo `chatbot-mairie-mezieres` pour le raisonnement complet.

### Notifications citoyens — signalements, demandes et bugs

En plus des notifications broadcast (actus, météo, déchets), MAT envoie des notifications **individuelles** aux citoyens lorsque leur signalement, demande ou bug évolue.

**Flux :**
1. À la soumission, le backend génère un `notifyToken` (UUID) et écrit `MAT-REF: {uuid}` dans la description de la carte Trello.
2. Le frontend stocke l'UUID en `localStorage` et enregistre l'abonnement push via `POST /notify/register-token`.
3. Quand la carte est déplacée dans Trello (changement de statut) ou commentée, le webhook Trello notifie le backend qui envoie le push au citoyen.

**Routage selon le type de carte :**

| Type | Déclencheur | Notification | Ouvre dans l'app |
|------|-------------|-------------|-----------------|
| `[Signalement]` | Déplacement de liste | « 🔵 En cours / ✅ Résolu » | Onglet Signalements |
| `[Signalement]` | Commentaire | « 💬 Réponse de la mairie » | Onglet Signalements |
| `[BUG]` | Déplacement de liste | « 🔵 En cours / ✅ Résolu » | Onglet Bugs |
| `[BUG]` | Commentaire | « 💬 Réponse de la mairie » | Onglet Bugs |
| `[Demande]` | Déplacement de liste | « 🔵 En cours / ✅ Traitée » | Onglet Contact |
| `[Demande]` | Commentaire | « 💬 Nouveau message » | Onglet Contact |

> Le push ne fonctionne que si la carte contient `MAT-REF: {uuid}` dans sa description (ajouté automatiquement à la création). Les cartes créées manuellement dans Trello ne notifient personne.

**Fichiers concernés (backend) :** `lib/push-notify.js`, `routes/trello-webhook.js`, `routes/signalements.js`.
**Fichier concerné (frontend) :** `js/mat-pwa-notif.js` (renouvellement abonnement), `js/mat-actus.js` (`_registerPendingNotifyTokens`).

#### ⛔ Le re-raccordement des tokens n'est PAS derrière `mat_push_active` (v4.102)

Un navigateur fait tourner l'endpoint push de temps à autre. Le backend traite ce
cas sans perdre le token : sur 410/404 il met `entry.sub = null` **et garde
l'entrée**, en comptant sur le frontend pour la re-raccorder au chargement suivant.
Encore faut-il que ce re-raccordement ait lieu.

Il ne l'avait pas, pour exactement les habitants concernés. `mat_push_active` n'est
posé que par le menu « Notifications » (`togglePush`) et par le prompt
post-installation. Un habitant qui a activé les alertes depuis le **formulaire d'un
signalement** (`_doAskPush`, `js/mat-forms.js`) ne l'a jamais — c'est le sens même
d'un abonnement « réponse uniquement ». Or `checkAndRenewPushSubscription()` sortait
sur ce drapeau **avant** d'appeler `_registerPendingNotifyTokens` :

```js
if (sub) {
  if (!localStorage.getItem(PUSH_ACTIVE_KEY)) return;   // ← sortie
  …
  _registerPendingNotifyTokens(sub);                    // ← jamais atteint
```

Le garde-fou est légitime (ne pas inscrire ces abonnements aux **alertes
générales**), mais il emportait aussi la seule chose dont ils dépendaient. Le
re-raccordement passe donc **avant** le garde-fou ; seule la ré-inscription aux
canaux généraux reste derrière.

Deuxième trou, même conséquence : le handler `pushsubscriptionchange` du service
worker re-synchronisait `/push/subscribe`, `/push/subscribe/dechets` et
`/push/subscribe/meteo` — **jamais** `/notify/register-token`. Un service worker n'a
pas accès au `localStorage` où vivent les clés `mat:notify:signal:*` et
`mat:notify:idea:*` ; le client en dépose donc une copie dans le Cache API sous
`mat-notify-tokens`, exactement comme pour les préférences de canal.

**Symptôme** : aucun. L'habitant ne voit rien, l'app n'affiche rien, et côté mairie
le push renvoie `{skipped: true, reason: "subscription expired"}` dans les logs — un
message qui décrit un abonnement expiré, pas une chaîne rompue. Verrouillé par
`node scripts/check-notify-relink.js` (CI). Voir **ADR-0034**.

---

## 9. Webhook Facebook

### Flux complet

```
Post Facebook (hashtag #MAT)
        │
        ▼
Facebook envoie POST /webhook
        │
        ▼
Vérification HMAC-SHA256
(X-Hub-Signature-256 vs FACEBOOK_APP_SECRET)
        │
        ▼
handleFacebookPublication()
        │
        ├── resolvePostImages()  ← TOUTES les images du post
        │     ├── Graph API → attachments{subattachments{media}}
        │     ├── ou, à défaut, les URL du corps du webhook
        │     └── Upload Cloudinary (une par image) → URL permanentes
        │
        ├── Déduplication (postId déjà traité ?)
        │
        ├── Stockage dans Redis (titre, description, photo + photos[], date)
        │
        └── Envoi notification push à tous les abonnés
```

### Un post à plusieurs photos donne une actu à plusieurs photos (v4.115)

Le sens sortant (admin → Facebook) existait depuis la v4.109 ; le sens entrant,
non. Le webhook ne connaissait **qu'une** image par post, et pour deux raisons
qui se cumulaient :

- `full_picture` (Graph API) ne rend que la **couverture**, jamais les autres ;
- `change.value.photo` est une **chaîne**, et elle est **absente** d'un post
  multi-photos — celui-ci porte `change.value.photos`, un **tableau**.

⛔ **La panne était muette** : un post à six photos produisait une actu à une
image, c'est-à-dire un résultat d'apparence parfaitement normale. Rien, ni dans
l'app, ni dans les logs, ne distinguait ce cas d'un post réellement mono-photo.

`resolvePostImages` (`routes/webhook.js`, backend) lit donc les images **dans les
attachements** — `attachments.data[].subattachments.data[].media.image.src` — et
retombe sur les URL du corps du webhook quand la Graph API ne répond pas (token
absent ou périmé). `full_picture` ne sert plus que de dernier recours.

⛔ **Les deux sources ne sont JAMAIS fusionnées.** Une même photo n'a pas la même
URL dans le corps du webhook et dans la Graph API (deux hôtes CDN, deux jeux de
paramètres signés) : les concaténer publierait chaque image **en double**, sans
qu'aucune comparaison de chaînes ne s'en aperçoive. On retient celle qui décrit le
**plus** d'images, la Graph API l'emportant à égalité. Voir **ADR-0046**.

Le reste ne change pas : plafond de 6 images, première image = **couverture**
(`photo` / `photoPublicId`), image du push = la couverture. Une image dont l'envoi
Cloudinary échoue retombe sur son URL Facebook directe sans annuler les autres.

### Configurer le webhook sur Facebook

1. App Facebook → Webhooks → Ajouter un webhook
2. URL : `https://<votre-backend>.onrender.com/webhook`
3. Token de vérification : valeur de `VERIFY_TOKEN`
4. S'abonner à l'événement `feed` de la page

---

## 10. CI/CD (GitHub Actions)

Les workflows dans `.github/workflows/` :

| Workflow | Déclencheur | Description |
|----------|-------------|-------------|
| `ci.yml` | push/PR sur `main`, `claude/**` | Vérification syntaxe JS (`node --check`) **+ structure CSS** (`scripts/check-css.js` : équilibre des accolades — une accolade orpheline fait disparaître silencieusement la règle suivante, ADR-0015) |
| `e2e.yml` | push/PR sur `main`, `claude/**` | Tests Playwright : 4 tests × 2 navigateurs (Desktop Chrome, Pixel 7) |
| `lighthouse.yml` | push sur `main` + hebdo (cron) | Audit Lighthouse (performance, accessibilité, SEO) |
| `liens-morts.yml` | hebdomadaire (cron, lundi) | Détection de liens morts dans l'app — chaque lien rejeté est **re-testé avec des en-têtes de navigateur** avant d'être signalé (ADR-0044) |
| `sauvegarde-upstash.yml` | hebdomadaire (cron, lundi) | Sauvegarde de la base Redis Upstash |
| `veille-techno.yml` | hebdomadaire (cron, lundi) | Veille technologique par IA (Claude Code + recherche web), rapport HTML envoyé par email (Resend) |
| `veille-bulletin.yml` | mensuel (1er lundi) | Veille éditoriale : idées d'articles pour le bulletin municipal, par email |
| `veille-municipale.yml` | mensuel (1er lundi) | Veille pour les **élus** : subventions ouvertes, obligations réglementaires nouvelles, bonnes pratiques applicables — par email (ADR-0025) |
| `veille-presse.yml` | quotidien (cron, 18h40 UTC) + manuel | « Ils parlent de MAT » : presse, sites, réseaux. Les **nouveautés** (filtrées contre `veille/presse-vues.json` par du code) partent au backend et rejoignent le **mail de stats de 22 h** ; aucun mail à part (ADR-0054) |
| `veille-suivi.yml` | après `veille-techno.yml` (`workflow_run`) + quotidien (cron) | **Étage 3** : traite les issues « Actions PWA » et les PR draft ouvertes par la veille — coche ce qu'une PR fusionnée a traité, referme ce qui est fini, rejoue les contrôles et pose la coche verte que ces PR n'ont pas (ADR-0042) |
| `suivi-depot.yml` | **manuel** (`workflow_dispatch`) + quotidien (cron) | Vérification et traitement de **toutes** les PR et issues ouvertes (Dependabot, agents, humaines) : état de CI, conflits, inactivité. Tableau dans le résumé du run ; commentaire seulement sur une PR **automatique** actionnable ; ⛔ aucune fermeture, aucun commentaire sur une PR humaine (ADR-0043) |
| `dependabot-auto-merge.yml` | fin de la CI (`workflow_run`) + quotidien + manuel | Fusionne les PR **Dependabot** à faible risque une fois la CI verte : correctif toujours, mineure ≥ 1.0.0, ⛔ **jamais une majeure ni une mineure en 0.x**, et seulement si la PR ne touche que `package.json` / `package-lock.json` (ADR-0045) |

**Concurrence** : chaque workflow annule le run précédent en cours pour le même PR ou la même branche (évite les doublons d'emails).

### Liens morts : ce que lychee rejette n'est pas forcément mort

⛔ **Un 403 n'est pas un lien mort** : c'est la réponse d'un serveur **à un robot**.
L'issue #450 comptait trois « erreurs » sur quatre de cette nature — des pages qui
s'ouvrent parfaitement dans un navigateur — et la seule erreur réelle (une photo
supprimée, donc un carré vide en production) s'y noyait.

Le workflow enchaîne donc deux étapes :

1. `lychee` produit un rapport **JSON** (`--format json`) ;
2. `node scripts/verifier-liens-signales.js` rappelle **chaque URL rejetée** avec
   des en-têtes de navigateur. Ce qui répond sort du rapport (et passe dans un bloc
   repliable, pour rester consultable) ; ce qui ne répond pas y reste, avec les deux
   verdicts. Les erreurs non-HTTP (`file://`, chemin local) sont conservées telles quelles.

C'est le nombre de liens **restants** (sortie `restants`) qui ouvre, met à jour ou
referme l'issue — plus le code de sortie de lychee.

⛔ **Ne pas « corriger » un faux positif en ajoutant un `--exclude`** : un domaine exclu
n'est plus jamais vérifié, y compris le jour où il meurt pour de bon — ce scan existe
parce que `valdeloire-fibre.fr`, domaine inexistant, a été annoncé aux habitants pendant
des mois. Voir ADR-0044.

### Mémoire de la veille technologique (anti-redondance)

`veille-techno.yml` maintient une **mémoire compacte** dans `veille/historique-techno.md`
pour ne pas re-signaler d'une semaine sur l'autre une information déjà rapportée :

1. Avant ses recherches, l'agent **lit** l'historique (12 dernières semaines maximum,
   une ligne « Titre — URL » par info rapportée, `[reco]` pour les recommandations).
2. Il exclut du rapport tout ce qui y figure déjà, sauf évolution notable (alors
   signalée explicitement comme mise à jour).
3. Après rédaction, il **met à jour** l'historique (nouvelle section datée en tête,
   troncature à 12 semaines) ; le workflow le **committe sur `main` uniquement après
   l'envoi réussi de l'email** (`[skip ci]`) — un envoi raté n'avance pas la mémoire,
   les infos seront re-proposées la semaine suivante.

Pour re-signaler volontairement une info, supprimer sa ligne de l'historique.
Voir aussi `veille/README.md`.

### Veille municipale — profil, mémoire et fenêtre de publication (ADR-0025)

`veille-municipale.yml` s'adresse aux **élus** : subventions ouvertes, obligations
réglementaires nouvelles, bonnes pratiques applicables. Même patron que les deux
autres veilles (agent + recherche web + `scripts/send-veille-email.js`), avec trois
spécificités.

**1. Un profil de commune comme filtre.** `veille/commune.yml` porte la population
(883 hab., strate « moins de 1 000 »), l'EPCI (CCTVL), les compétences réellement
exercées, les compétences **déléguées** (eau au C3M, déchets et PLUi à la CCTVL,
petite enfance à la crèche intercommunale) et les seuils d'exclusion. L'agent le lit
à chaque exécution ; un dispositif qui ne passe pas ce filtre est écarté avant
rédaction. ⚠️ Ce fichier est de la **connaissance**, pas de la mise en forme : une
compétence déléguée oubliée fait remonter chaque mois des aides que la commune ne
peut pas solliciter. Il se tient à jour à la main.

Le profil sert **aussi de plan de recherche** : l'agent doit consacrer au moins une
recherche à chacune des compétences listées, et pas seulement à celles qui remontent
d'elles-mêmes. L'urbanisme, la voirie et les subventions d'investissement se signalent
tout seuls ; **l'école, l'action sociale et les aînés passent à la trappe si on ne les
cherche pas nommément**. Le rapport se termine donc par une ligne « 🔍 Compétences
balayées ce mois-ci », qui nomme aussi celles restées sans résultat — sans elle, un
silence sur un domaine se lit comme un oubli.

**2. Deux garde-fous anti-répétition, pas un.**

- la **mémoire** `veille/historique-municipale.md` (12 dernières éditions, une ligne
  `- [action|surveiller] Titre — URL` par item), lue avant les recherches et
  committée après l'envoi réussi, comme pour la veille techno ;
- la **fenêtre de publication** : seuls entrent les dispositifs publiés, ouverts ou
  modifiés entre `J-35` et `J`, chacun daté. Un dispositif permanent qui n'a pas
  bougé n'entre pas ; une date limite déjà passée écarte l'item.

⚠️ **La mémoire est écrite par du code, pas par l'agent** (ADR-0027). L'agent produit
`veille/items-municipale.json` (`{niveau, titre, url}`, éphémère et non committé, sur
le modèle de `veille/actions-pwa.json`) ; `scripts/update-veille-memoire.js` en écrit
la section datée. Le script écrit **toujours** une section — avec les items, ou avec
`- (mémoire non renseignée par l'agent…)` et un `::warning` si le JSON manque — et
sort toujours en 0 : un souci de mémoire ne doit pas coûter l'email.

> Pourquoi : au **premier run réel** (19 août 2026), tout était vert, l'email est
> parti, et l'étape de commit a répondu « Historique inchangé — rien à committer ».
> L'agent avait sauté l'ÉTAPE 6, dernière consigne d'un prompt de 180 lignes. Rien
> n'avait échoué ; la panne ne serait devenue visible que le mois suivant, sous la
> forme d'items re-proposés. Ne pas remettre l'écriture de la mémoire dans le prompt.

La période est écrite dans l'objet de l'email et sous le titre, et le rapport
s'ouvre sur une introduction qui rappelle l'objectif et que **l'outil oriente mais
ne décide pas**. Le tri est plafonné : au plus 4 « action requise », 6 « à
surveiller », les écartés réduits à un nombre et à leurs motifs.

Le rapport commence par un **préen-tête masqué** (`<div>` invisible, premier enfant
de `<body>`) portant le résumé chiffré — « 2 actions requises · 1 à surveiller ·
période du … ». C'est la ligne d'aperçu affichée par Gmail sous l'objet, la plus lue
sur mobile : sans elle, l'aperçu ne fait que recopier le titre du rapport, ce qui
donne l'illusion d'un doublon dans la liste des messages.

⚠️ **Les plafonds vont avec un plancher** (calibrage du 25 août 2026, voir le retour
d'expérience en fin d'ADR-0025). Trois exécutions le même jour ont produit 2, 0 puis
1 items sur la même fenêtre, en manquant les deux dispositifs les plus utiles de la
période. Le prompt n'avait que des consignes poussant à écarter. Trois règles ont été
posées, à ne pas défaire :

- **la fenêtre de publication n'est pas l'anti-répétition** — c'est la mémoire qui
  joue ce rôle. Un dispositif permanent absent de l'historique n'a jamais été signalé
  aux élus, donc il est neuf pour eux. Une **échéance à venir dans les 3 mois** suffit
  à inclure un item, même ouvert avant la période (c'est ce qui récupère la DETR et le
  Fonds vert, mécaniquement écartés jusque-là) ;
- **une liste de vérification de quatre sources** — Aides-territoires, JORF de la
  période, Fonds vert, préfecture du Loiret — doit être cochée avant de pouvoir
  conclure. Le balayage par compétence lui est subordonné : s'il faut écourter, c'est
  lui qu'on écourte ;
- **la sévérité porte sur le tri, pas sur la recherche.** Un rapport vide n'est pas le
  résultat prudent par défaut : annoncer « rien ce mois-ci » alors qu'une aide était
  ouverte fait manquer l'échéance, soit l'exact contraire de la raison d'être de
  l'outil.

Le rapport se termine donc par un encadré **« 🔍 Ce qui a été consulté ce mois-ci »** :
les quatre sources avec ✓ ou ✗, puis les compétences balayées et celles restées sans
résultat. C'est ce qui rend une édition maigre vérifiable au lieu d'être prise sur
parole.

**3. Destinataires — un secret, pas un commit.**

| Exécution | Destinataire |
|---|---|
| planifiée (1er lundi) | `VEILLE_MUNICIPALE_EMAIL_TO`, **ou** `VEILLE_EMAIL_TO` si ce secret n'existe pas |
| manuelle, entrée `destinataire: test` (défaut) | `VEILLE_EMAIL_TO` |
| manuelle, entrée `destinataire: conseil` | `VEILLE_MUNICIPALE_EMAIL_TO` |

Tant que `VEILLE_MUNICIPALE_EMAIL_TO` n'est pas créé, tout part à l'adresse de test.

### Expéditeur : `mezieres-lez-clery.fr` vérifié chez Resend (25 août 2026)

Le domaine **racine** `mezieres-lez-clery.fr` est vérifié dans le compte Resend
(DNS chez OVH, gérés par le prestataire ADEFI ; région d'envoi `eu-west-1`). Les
trois veilles et le mail de stats partent donc d'une vraie adresse de la mairie,
`numerique@mezieres-lez-clery.fr`, via le secret **`RESEND_FROM`** :

| Où | Valeur |
|---|---|
| Secret GitHub `RESEND_FROM` (les 3 veilles) | `MAT Veille <numerique@mezieres-lez-clery.fr>` |
| Variable Render `RESEND_FROM` (mail de stats) | `MAT Stats <numerique@mezieres-lez-clery.fr>` |

**Pourquoi le domaine racine et non un sous-domaine d'envoi.** Resend n'autorise un
`From` que sur un domaine **vérifié dans le compte**. Vérifier
`send.mezieres-lez-clery.fr` aurait imposé d'écrire depuis `…@send.mezieres-lez-clery.fr`
— une adresse qui n'existe pas et où personne ne lit les réponses. Un élu qui répond à
la veille doit tomber dans une boîte réelle.

**Pourquoi c'était sans risque pour la messagerie existante.** Dans la configuration
que Resend génère pour le domaine racine, le `MX` et le `TXT v=spf1` se posent sur
`send.mezieres-lez-clery.fr`, pas à la racine : le SPF existant de la mairie n'est pas
modifié et le courrier entrant n'est pas concerné. Le sélecteur DKIM
(`resend._domainkey`) est unique et ne peut pas entrer en collision. **Seul le `_dmarc`
est à la racine** — un domaine ne pouvant en porter qu'un, ne jamais écraser celui qui
existe.

⚠️ **Le secret doit être passé dans l'`env` de l'étape d'envoi.** Sans cette ligne il
peut exister sans rien changer, le script retombant sur son défaut
(`onboarding@resend.dev`), qui n'autorise l'envoi que vers l'adresse du compte Resend.
Le cas s'est produit : le commentaire du workflow réclamait `RESEND_FROM` que l'étape
ne lisait pas. Les trois veilles le passent désormais.

⚠️ **Ne jamais mettre une adresse Gmail dans `RESEND_FROM`** : le domaine `gmail.com`
n'est pas vérifiable par la commune (il faudrait écrire dans le DNS de Google), et
Resend rejette en 403.

`veille-municipale.yml` refuse d'envoyer au conseil si `RESEND_FROM` est vide, avec un
`::error` explicite : Resend répondrait 403 avec un message obscur, et l'échec serait
attribué au mauvais endroit.

### Veille presse — « Ils parlent de MAT » (ADR-0054)

`veille-presse.yml` (chaque jour, 18h40 UTC) : l'agent écrit `veille/items-presse.json`,
`node scripts/veille-presse.js filtrer` écarte ce qui est **déjà dans
`veille/presse-vues.json`**, nos propres canaux et les doublons, puis les nouveautés
sont POSTées à `POST /cron/veille-presse` (en-tête `X-Cron-Key` = secret `CRON_SECRET`).
Le backend les garde en file (`mat:veille:presse`) jusqu'au mail de 22 h, qui les
affiche puis vide la file **après** un envoi réussi.

- ⛔ La mémoire n'est committée qu'après le `200` du backend (`memoriser`) : sinon un
  lien mémorisé mais jamais reçu ne serait plus jamais proposé.
- ⛔ `items-presse.json` absent = run **rouge** — jamais « aucune mention ».
- ⚠️ `normaliserUrl` existe en double (ici et `lib/veille-presse.js` du backend) :
  `scripts/check-veille-presse.js` (CI) et `test/veille-presse.test.js` partagent leurs cas.
- Laisser revenir un lien : retirer son entrée de `veille/presse-vues.json`.
- Faire relire une page à chaque passage (palmarès, média) : l'ajouter à
  `veille/presse-sources.json`. Le **journal** de l'agent (`journal-presse.json`) doit
  déclarer au moins 8 recherches, sinon le run finit **rouge** — après l'envoi des
  nouveautés éventuelles (amendement de l'ADR-0054 : un premier passage avait conclu
  « rien » en 39 s, MAT étant au palmarès Territoria 2026, cité dans un PDF seulement).

### Robustesse des veilles IA (retry + diagnostic)

L'étape Claude Code des trois veilles peut se terminer « avec succès » **sans avoir
écrit le rapport HTML** (abandon prématuré de l'agent, recherches en échec…). Les
workflows traitent donc le livrable comme vérifiable (ADR-0004) :

- le prompt est construit une fois dans une variable d'env (`VEILLE_PROMPT` /
  `BULLETIN_PROMPT` / `MUNICIPALE_PROMPT`) partagée par les deux invocations ;
- 1re tentative en `continue-on-error`, puis vérification `[ -s rapport-*.html ]` ;
  si le fichier manque, **2e tentative** avec le même prompt, puis vérification
  finale bloquante ;
- la sortie de l'agent (`claude-execution-output.json`, masquée dans les logs par
  l'action) est archivée en **artefact 30 jours** (`claude-execution-output`,
  les deux tentatives) pour diagnostiquer tout run sans livrable.

### Canal actionnable : issue « Actions PWA » (ADR-0005)

En plus du rapport HTML (fait pour être lu par un humain), la veille technologique
produit un **canal actionnable** qui alimente le backlog technique de la PWA :

1. L'agent écrit un 3e fichier `veille/actions-pwa.json` — un tableau d'actions
   **concrètes et sourcées**, limitées à trois catégories : `dependance`,
   `securite`, `accessibilite`. Rien d'éligible → `[]`.
2. L'étape « Créer l'issue "Actions PWA" » exécute `scripts/create-veille-issue.js`,
   qui transforme ce JSON en une **issue-checklist** GitHub (`🔭 Actions PWA —
   veille du JJ/MM`), groupée par catégorie et priorité, une case sourcée par action.
3. Le script est **best-effort** (il sort toujours en `0`, l'étape est en
   `continue-on-error`) : un JSON absent/vide/invalide ou une erreur d'API ne bloque
   jamais l'email ni le commit de l'historique. Il est **idempotent** : un re-run du
   même jour met à jour l'issue existante au lieu d'en créer une seconde.
4. **Anti-injection** : le rapport dérive de sources web (non fiables). Le script
   rejette toute action sans URL `http(s)` valide, le périmètre est restreint aux 3
   catégories, et le prompt interdit à l'agent d'obéir à des instructions trouvées
   dans une page. La revue humaine de l'issue (puis, à terme, des PR) reste le filet.

> Le fichier `actions-pwa.json` est **éphémère** (comme `rapport-veille.html`) : il
> n'est pas committé ; l'issue est l'artefact durable. Permission requise :
> `issues: write`.
>
> Ni `veille-bulletin.yml` (éditoriale) ni `veille-municipale.yml` (élus) n'ont ce
> canal : des idées d'articles et des dossiers de subvention ne sont pas des actions
> techniques, et rien n'y est traduisible en une modification de ce dépôt.

### Étage 2 : une PR **en draft** par action (ADR-0023)

Le job `pr-draft` de `veille-techno.yml` prend la suite. Il est **séparé** du job de
veille (`needs: veille`) : quand il démarre, le rapport est envoyé, l'issue est publiée
et la mémoire est committée — son échec ne coûte rien de ce qui compte.

| Étape | Script | Ce qu'elle garantit |
|---|---|---|
| Sélection | `scripts/select-veille-actions.js` | Écarte toute action **déjà traitée**, plafonne à 3 PR, publie une matrice. N'écrit aucun code. |
| Correctif | `anthropics/claude-code-action` | `--allowedTools "Read,Grep,Glob,Edit,Write"` : **ni terminal, ni réseau**. |
| Garde-fou | `scripts/check-veille-diff.js` | Liste blanche de fichiers + plafonds (8 fichiers, 400 lignes). |
| Contrôles | `check-css.js`, `check-cache-bust.js`, `node --check` | Les mêmes que `ci.yml`, joués **avant** l'ouverture de la PR. |
| Ouverture | `scripts/create-veille-pr.js` | PR **draft**, jamais fusionnée automatiquement. |

Quatre points à connaître avant d'y toucher :

- **Ne rien faire est le résultat normal.** La plupart des actions ne concernent pas ce
  dépôt (paquets npm et Node.js → dépôt backend ; versions d'actions GitHub → interdit
  ici ; failles de produits que MAT n'utilise pas). Le prompt demande alors de **ne rien
  écrire** ; le workflow le détecte et n'ouvre pas de PR. L'action reste dans l'issue.
- **L'identité d'une action est `categorie + source`, pas son titre** : le LLM reformule,
  l'URL non. La branche `claude/veille-<slug>-<id>` ne contient pas de date, de sorte
  qu'une action déjà traitée (branche existante, ou PR même fermée) soit écartée pour
  toujours. Si l'API ne répond pas, le script ne sélectionne **rien** — un doublon coûte
  plus cher qu'une semaine de retard.
- **`.github/**` et `scripts/**` sont refusés par le garde-fou**, y compris les scripts de
  contrôle eux-mêmes. Un correctif issu du web ne doit pas pouvoir réécrire la CI qui le
  contrôle. Idem `data/saviez-vous.json` (ADR-0012).
- **Ces PR n'ont pas de coche verte** : GitHub ne déclenche aucun workflow pour les
  événements produits par le `GITHUB_TOKEN`. C'est pour cela que les contrôles tournent
  dans le job, et le corps de la PR l'explique au relecteur. Pour relancer la CI, pousser
  un commit sur la branche.

> Le filtrage des actions est porté par `scripts/lib/veille-actions.js`, **commun aux deux
> étages** : deux filtrages divergents publieraient une action dans l'issue sans jamais la
> reprendre en PR, sans que rien ne le signale. Permissions du job : `contents: write` et
> `pull-requests: write`.

### Étage 3 : le suivi — `veille-suivi.yml` (ADR-0042)

Les deux premiers étages **ouvrent** et ne referment jamais : une issue datée par
exécution (52 par an au rythme hebdomadaire) et des brouillons que `main` périme en
silence. `veille-suivi.yml` est l'étage qui revient dessus. Il se déclenche en
`workflow_run` juste après *Veille technologique MAT*, plus un **filet quotidien** —
une PR relue et fusionnée un mercredi doit voir sa case cochée le jeudi.

| Job | Script | Ce qu'il fait |
|---|---|---|
| `issues` | `scripts/suivi-veille-issues.js` | Coche les actions dont la PR est **fusionnée**, réécrit un bloc « Suivi automatique », **referme** l'issue entièrement traitée, relance **une fois** celle qui traîne. |
| `inventaire` | `scripts/suivi-veille-prs.js` | Relance **une fois** un brouillon de plus de 14 j, **referme** celui de plus de 60 j (branche conservée), publie la matrice des PR à vérifier. |
| `verifier` | — (+ `suivi-veille-pr-etat.js`) | Fusionne `main` dans la branche, rejoue les contrôles du dépôt, tente une remise à niveau par agent si besoin, puis **pose un commit status** `veille/controles`. |

Cinq points à connaître avant d'y toucher :

- **Une case ne se coche que sur une PR FUSIONNÉE.** Une PR ouverte ne prouve rien ;
  une PR fermée sans fusion prouve le contraire. Le bloc de suivi dit le reste, y
  compris « aucune PR — à traiter à la main ».
- **La coche verte est posée par l'API** (`POST /statuses/{sha}`), pas par un workflow :
  c'est ce qui contourne la limite de l'ADR-0023 §5. ⛔ Elle porte sur les **contrôles
  du dépôt** (syntaxe, CSS, cache-busting, relink), **pas** sur Playwright ni sur la
  pertinence du correctif — ne jamais l'élargir en silence.
- **Un conflit avec `main` n'est jamais résolu automatiquement** : fusion annulée,
  commentaire, statut rouge. L'agent n'intervient que si la fusion est **propre** et
  que les contrôles échouent (cas typique : un `?v=` ou un numéro de version que `main`
  a doublés), avec les outils de l'étage 2 (ni terminal, ni réseau) et **la même
  barrière** `check-veille-diff.js`. Rien n'est poussé si les contrôles ne passent pas.
- ⚠️ **Les seuils se comptent depuis `created_at`, jamais `updated_at`** : le job pousse
  lui-même la fusion de `main`, ce qui rafraîchit `updated_at`. Une PR abandonnée
  paraîtrait éternellement active.
- ⚠️ **L'idempotence tient au marqueur HTML** (`<!-- suivi-veille:… -->`) présent dans
  chaque commentaire, pas à la ressemblance des textes : le workflow repasse tous les
  jours. Sans marqueur, chaque passage ajouterait une relance de plus.

> Fermer un brouillon ne supprime **pas** sa branche : c'est elle qui empêche l'étage 2
> de rouvrir la même action (dédoublonnage par URL, ADR-0023 §6) et qui permet de la
> reprendre à la main.
>
> Essai à blanc : `workflow_dispatch` → `dry_run: true` (`SUIVI_DRY_RUN=1`) neutralise
> toutes les écritures et les journalise. ⚠️ `workflow_run` ne s'active que depuis la
> version du fichier présente sur la branche **par défaut** : avant fusion dans `main`,
> seuls le cron et le déclenchement manuel font tourner ce workflow.
>
> Permissions : `contents: write`, `issues: write`, `pull-requests: write`,
> `statuses: write`.

### Conseil municipal — pipeline Drive → PR (`conseil-drive.yml`, ADR-0053)

Hebdomadaire (mardi 06h40 UTC) + manuel. Relève le dossier Drive public des
comptes rendus, extrait le texte (`pdftotext`), fait rédiger une **proposition**
JSON par un agent (Read/Write seulement — le texte des PDF est du contenu,
jamais des instructions), puis **le code fusionne** dans `data/conseil.json`
(`scripts/conseil-drive-fusion.js`, ADR-0027) et ouvre une PR **draft** sur la
branche fixe `conseil/maj-drive`. Points à connaître :

- ⛔ anti-doublon en code testé (`scripts/check-conseil-drive.js`, lancé par
  `ci.yml`) : séance par `id`=date (une séance saisie par anticipation est
  complétée, pas doublée), `cr_partiel → pv` jamais l'inverse, décision par
  n° de délibération, décision du Maire par date+objet normalisé+montant,
  projet existant mis à jour — **jamais créé** par le pipeline ;
- ⛔ un fichier ni intégré ni écarté n'est PAS marqué traité : retenté au run
  suivant et nommé dans le résumé de PR ;
- ⛔ **deux mémoires, deux chemins** (ADR-0053 §7) : un fichier devenu séance
  est mémorisé par son `drive_id` dans `data/conseil.json` (PR draft) ; un
  fichier **écarté** l'est dans `data/conseil-drive-etat.json`, **commité
  directement sur `main`** (`scripts/conseil-drive-memoire.js`) — sans quoi
  un run sans changement ne retenait rien et relisait (et payait) les mêmes
  PDF chaque mardi. Pour forcer une relecture, supprimer l'entrée de l'état ;
- ⛔ les PDF du Drive sont des **scans** : `pdftotext` d'abord, **OCR
  `tesseract` (fra) en repli** sous 200 caractères ; un témoin `<id>.ocr`
  prévient l'agent que les chiffres peuvent être faux (« O » pour « 0 ») ;
  les sous-dossiers du Drive sont ignorés ;
- ⛔ la vue Drive doit porter son marqueur structurel, sinon **échec du job**
  (un parseur qui ne mesure rien verdit, ADR-0030) — `drive.google.com` est
  injoignable depuis l'environnement de dev, le format se relève en CI ;
- ⚠️ ces PR n'ont pas de coche verte (`GITHUB_TOKEN`, ADR-0023) : les
  contrôles tournent dans le run, et **sortir la PR du brouillon après
  relecture des `en_clair` face aux PDF est le geste de validation humaine** ;
- pas de bump SW/version : `conseil.json` est servi réseau d'abord (ADR-0052).

### Suivi du dépôt — `suivi-depot.yml` (ADR-0043)

L'étage 3 ne regarde que ce que la veille a ouvert. `suivi-depot.yml` regarde **tout
le reste** : PR Dependabot, PR d'agent, PR humaines, issues. C'est aussi le **point
d'entrée manuel** — bouton « Run workflow » — pour répondre à « où en sont mes PR et
mes issues, maintenant ? ».

⛔ **Le principe tient en une ligne : plus une PR est « à nous », plus on agit.**

| Origine de la PR | Ce que fait le suivi |
|---|---|
| veille (`claude/veille-…`) | **Rien** — `veille-suivi.yml` est son canal. Deux canaux = deux commentaires pour un même fait. |
| automatique (`dependabot/`, `claude/`) | Commentaire si **conflit** ou **CI rouge** ; relance unique après 14 j d'inactivité. |
| humaine (tout le reste) | **Aucun commentaire, jamais.** Elle figure au tableau du résumé. |

- ⛔ **Aucune fermeture, aucun push** : le workflow n'a que `contents: read`. Fermer la
  PR d'un robot, c'est perdre la mise à jour qu'il proposait — il la rouvrira.
- ⛔ **Le canal par défaut est le résumé du run** (onglet « Summary »), pas le
  commentaire : un robot qui commente ce que GitHub affiche déjà en rouge est du bruit,
  et le bruit fait qu'on cesse de lire le canal.
- ⚠️ L'état de CI se lit sur **deux** sources — les *check runs* **et** les *commit
  statuses* : c'est par la seconde que l'étage 3 pose `veille/controles`, et elle
  n'apparaît dans aucun check run. `neutral`/`skipped` ne sont pas des échecs.
- ⚠️ `mergeable_state` se lit PR par PR et se calcule de façon asynchrone :
  `unknown` = « pas encore calculé », **jamais** « en conflit ».
- ⚠️ Les issues qui ont **déjà un gardien** sont écartées : `liens-morts` (refermée par
  son propre workflow quand le scan repasse au vert) et « 🔭 Actions PWA » (étage 3).
  Le rappel d'ancienneté sur les autres est **désactivé par défaut**.

> Un **jumeau** existe dans `chatbot-mairie-mezieres` (`scripts/suivi-depot.js` +
> `.github/workflows/suivi-depot.yml`), sans la catégorie « veille » — la veille n'y
> ouvre aucune PR. Toute correction de fond se reporte dans les deux dépôts.

### Fusion automatique Dependabot — `dependabot-auto-merge.yml` (ADR-0045)

Le suivi ne fusionne jamais (ADR-0043). Ce workflow-ci, **séparé**, prend la seule
décision qui soit mécanique : accepter une mise à jour de version à faible risque dont
la CI est verte. Six barrières, toutes dans le script :

1. auteur **`dependabot[bot]` lu sur l'API** (un titre, ça s'écrit — une identité d'App, non) ;
2. la PR ne touche **que** `package.json` / `package-lock.json` ;
3. **correctif** toujours ; **mineure** seulement **à partir de la 1.0.0** ;
4. **CI verte**, sur les deux sources (check runs **et** commit statuses) ;
5. `mergeable_state === 'clean'` ;
6. plafond de **5** fusions par exécution.

- ⛔ **Jamais une majeure, et jamais une mineure en 0.x.** En pré-1.0, c'est la mineure
  qui porte les ruptures (semver §4) : `0.124 → 0.125` peut casser autant qu'un 1 → 2.
- ⛔ **« aucune » n'est pas « verte ».** Si aucun check n'a tourné, le script refuse :
  pour une fusion, l'absence de preuve ne vaut pas preuve (même erreur qu'ADR-0030).
- ⚠️ **Pourquoi pas l'`--auto` natif de GitHub** : `main` n'est protégée dans aucun des
  deux dépôts, et sans règle de protection exigeant des checks, l'auto-merge natif
  fusionne **immédiatement**. Le script lit donc la CI lui-même.
- ⚠️ Le déclencheur (`workflow_run` sur « CI » et « E2E ») n'est **qu'un réveil** : la
  décision se prend sur l'état **global** des checks de la tête, jamais sur la
  conclusion du seul workflow qui vient de finir.
- ⚠️ Aucun commentaire sur les PR, même pour un refus : le **résumé du run** dit ce qui
  a été fusionné, ce qui a été laissé et pourquoi.
- ⛔ **`null == false` est VRAI dans une expression Actions.** `inputs.mineures`
  n'existe que sur `workflow_dispatch` ; ailleurs il vaut `null`, et la comparaison
  caste les deux opérandes en nombre (`null` → 0, `false` → 0). Écrit
  `${{ inputs.mineures == false && '0' || '1' }}`, le champ désactivait donc les
  mineures **à chaque exécution automatique** — le seul mode qui compte — tout en
  restant correct en lancement manuel, donc **invisible à l'essai à blanc**. D'où la
  garde `github.event_name == 'workflow_dispatch' &&` en tête de la condition. En
  revanche `inputs.dry_run && '1' || '0'` est sain : `null` y est simplement *falsy*.
  C'est la **comparaison explicite à `false`** qui piège. Verrouillé par
  `node scripts/check-workflow-inputs.js`, lancé par la CI des deux dépôts.

> Réglages : `AUTOMERGE_MAX` (défaut 5), `AUTOMERGE_MINEURES=0` pour n'accepter que les
> correctifs, `SUIVI_DRY_RUN=1` pour un essai à blanc. Jumeau dans le dépôt backend.

### Tests Playwright

Les tests sont dans `tests/e2e/smoke.spec.js` :
- Chargement de la page (titre, lang, meta description)
- Ouverture overlay RGPD (présence du texte "Souveraineté numérique")
- Ouverture overlay Accessibilité (présence de la déclaration RGAA)
- Audit AXE : zéro violation `serious` ou `critical` (WCAG 2.1 AA)

Le serveur statique de test est `tests/e2e/static-server.js`. Toutes les requêtes vers des hôtes externes sont interceptées et bloquées (tests hermétiques).

---

## 10 bis. Atelier fichiers de l'administration

Onglet **📎 Atelier fichiers**, premier de la barre d'`admin.html`. Sept outils :
compresser des images vers un poids cible, **masquer une zone d'une photo**,
compresser un PDF, **organiser les pages d'un PDF**, extraire les pages d'un PDF
en images, assembler images et PDF, extraire le texte d'un PDF.

Il existe pour une raison précise : sans lui, compresser une photo de 8 Mo ou un
procès-verbal scanné passait par un site de conversion en ligne — donc par le
**téléversement d'un document communal chez un tiers inconnu**.

### ⛔ Quatre propriétés qui SONT la fonctionnalité

Ce ne sont pas des détails d'implémentation. Les perdre, c'est reconstruire le
problème que l'outil supprime.

1. **Aucun octet ne sort.** Pas de `fetch`, pas de `XMLHttpRequest`, pas de balise
   vers un domaine tiers, aucune télémétrie — et **aucun nom de fichier dans un
   `console.*`** : « recours-gracieux-M-X.pdf » est déjà une donnée.
2. **Aucun stockage persistant.** Ni `localStorage`, ni `sessionStorage`, ni
   IndexedDB, ni Cache API. Tout vit en mémoire.
3. **Aucun domaine externe.** pdf.js, pdf-lib et JSZip sont dans `vendor/`.
4. **Aucun script en ligne dans le module** — uniquement `addEventListener`.

Le contrôle est direct : ouvrir l'onglet Réseau, traiter un fichier, **le journal
doit rester vide**.

### Fichiers concernés

| Fichier | Rôle |
|---|---|
| `js/mat-atelier-fichiers.js` | toute la logique, dans une IIFE (ids du DOM préfixés `af-`) |
| `admin.html` | le panneau `#tab-atelier`, le bouton de nav, le CSS préfixé `af-` et confiné à `#tab-atelier` |
| `package.json` + `scripts/vendor-libs.js` | fige les versions et les recopie dans `vendor/` |
| `vendor/pdfjs`, `vendor/pdf-lib`, `vendor/jszip` | ce qui est réellement servi (1,94 Mo) |

### ⚠️ Pièges

- **`package.json` ne construit rien.** GitHub Pages sert le dépôt tel quel : une
  dépendance restée dans `node_modules/` n'arrive jamais chez l'utilisateur. Le
  fichier servi est celui de `vendor/`, et il est committé. Après une montée de
  version : `npm ci && npm run vendor`, **puis** incrémenter les `?v=` des trois
  `<script>` en tête de `js/mat-atelier-fichiers.js` — le service worker répond en
  *stale-while-revalidate*, une URL inchangée sert l'ancienne copie (ADR-0019).
- **pdf.js est figé en 3.11.174.** À partir de la 5, `page.render()` attend `canvas`
  là où le code éprouvé passe `canvasContext`. Monter de version = réécrire et
  remesurer le moteur de rendu.
- **pdf.js réclame son worker par URL**, donc une requête réseau à chaque
  `getDocument`. D'où le worker construit **une fois** à l'ouverture de l'onglet et
  partagé via `GlobalWorkerOptions.workerPort`. Retirer ce partage remet trois
  lignes dans le journal réseau — inoffensives, mais elles rendent la propriété 1
  invérifiable d'un coup d'œil.
- **Le CSS est confiné à `#tab-atelier`.** Les sélecteurs de la maquette d'origine
  (`nav button`, `main`, `h1`, `.btn`…) écraseraient les 18 autres onglets.
- **Les moteurs de compression ne se réécrivent pas sans mesure.** `imageToTarget`,
  `COMBOS`, `pickCombo`, `pdfToTarget` sont éprouvés ; le préréglage « 100 Ko » vise
  en réalité 0,1 × 1 048 576 = 102 Ko, et cet écart de 2 % ne justifie pas d'y toucher.
- **« Organiser un PDF » ne rasterise JAMAIS** (`pdf-lib.copyPages`), à l'inverse de
  « Compresser un PDF ». Leurs descriptions le disent : les deux outils sont voisins
  dans la même barre, et se tromper ne se voit qu'après coup, quand le texte du
  document n'est plus sélectionnable. Une rotation **s'ajoute** à celle que la page
  portait déjà, et la vignette est **re-rendue** plutôt que tournée en CSS.
- **Seul le masque « noir opaque » est irréversible.** Le flou reste le défaut (c'est
  ce qu'on attend sur une photo de manifestation), mais l'interface indique en une
  phrase que pour une plaque ou une adresse, le noir s'impose. Les zones sont
  stockées en coordonnées **normalisées** : l'aperçu fait 720 px, la photo plusieurs
  milliers.
- **Le retrait des métadonnées est une promesse affichée**, plus un effet de bord
  heureux : les outils qui produisent une image la réencodent, donc perdent l'EXIF
  et la **position GPS**. Ne jamais « optimiser » en renvoyant les octets d'origine
  tels quels — c'est ce que le correctif du réencodage inutile a failli faire.
- ⚠️ **Un `<canvas>` sans attribut fait 300 px de large.** « Le canvas a une largeur »
  ne prouve donc pas que l'aperçu est chargé — ni dans le code, ni dans un test.

Voir [ADR-0035](adr/0035-atelier-fichiers-les-documents-de-la-mairie-ne-sortent-pas-du-navigateur.md)
et [SFD-14](specifications/sfd/SFD-14-administration-backoffice.md) §RG-14.19 à RG-14.23.

---

## 11. Déploiement

### Frontend — GitHub Pages

Déploiement automatique à chaque push sur `main` (*Settings → Pages* du dépôt).

- Branche de production : `main`
- Commande de build : aucune (fichiers statiques directs)
- Répertoire de sortie : `/` (racine du dépôt)
- Domaine personnalisé `mezieres-lez-clery.fr` via le fichier `CNAME`

> ℹ️ Le fichier `_headers` (en-têtes CSP/HSTS) n'est honoré que par Cloudflare
> Pages / Netlify ; **GitHub Pages l'ignore** — ces en-têtes ne sont donc pas
> appliqués sur l'hébergement actuel.

### Backend — Render

Service web Node.js, déploiement automatique à chaque push sur `main` du dépôt `chatbot-mairie-mezieres`.

- **Plan** : Free (750h/mois — suffisant pour fonctionnement 24h/24 grâce au cron keepalive)
- **Start command** : `node index.js`
- **Variables d'env** : configurées dans Render Dashboard → Environment

> ⚠️ **Migration Render prévue en août 2026** : le plan Free sera supprimé. Prévoir le passage sur Starter (~7 €/mois) avant cette date.

---

## 12. Ajouter une fonctionnalité

### Checklist type

- [ ] **Frontend** : ajouter la section HTML dans `index.html` (overlay ou section principale)
  - ⚠️ **Nouvel overlay = lazy par défaut** : envelopper le contenu (le `.panel`) dans un
    `<template data-lazy-ov>` enfant direct du `<div class="ov">` — il est hydraté à la
    première ouverture par `openOv()` (allège le DOM initial, éco-index).
    Corollaire : la fonction d'ouverture doit appeler `openOv('x')` **avant** tout
    `getElementById` sur le contenu de l'overlay (sinon `null` au premier affichage).
    Seule exception : un overlay dont le contenu est écrit par un chargement au boot
    (ex. `ov-sondages`, rempli par `loadSondages()` qui alimente aussi le badge) reste inline.
- [ ] **JS** : créer ou modifier le fichier `js/mat-<feature>.js`
- [ ] **CSS** : ajouter les styles dans `css/mat.css` (mobile) et/ou `css/mat-desktop.css` (desktop ≥ 1024 px)
- [ ] **Point d'entrée desktop** : ⚠️ au-dessus de 1024 px, `.header` **et** `.content`
  passent en `display:none` (`css/mat-desktop.css`). Une tuile ajoutée dans l'une des deux
  est donc **invisible sur ordinateur**, sans erreur ni signe visible. Toute nouvelle
  fonctionnalité a besoin de son propre point d'entrée desktop : un bouton de `.d-nav-links`,
  une carte de `.d-main-grid`, ou un lien de `.d-footer-links`.
- [ ] **Choisir la bonne colonne desktop.** `.d-main-grid` a trois colonnes thématiques de
  largeur égale, chacune introduite par un `.d-col-titre` (v4.122) :
  `.d-col-left` = **la mairie au quotidien** (horaires, bus, collectes, village en 3D) ·
  `.d-col-center` = **vous aider & participer** (guide d'arrivée, MEL, signalement, élus,
  vos photos) · `.d-col-right` = **actualités & agenda** (actualités **en tête**, puis
  prochain évènement). Placer la carte selon son thème — mais le thème ne suffit pas, voir
  le point suivant : la colonne se choisit aussi au **poids**. Ce qui n'entre dans aucun des
  trois va en bandeau pleine largeur au-dessus de la grille (voir `.d-sv-bandeau`).
- [ ] **Vérifier l'équilibre des colonnes après ajout — c'est mesuré par la CI.**
  Les colonnes n'ont **pas de fond** : ce qu'un habitant voit d'elles est la hauteur de leur
  **contenu**. `1fr 1fr 1fr` garantit la largeur (432 px chacune à 1440 px, mesuré), jamais
  la hauteur. En v4.121, le centre pesait **1 338 px** contre 694 et 761 : deux colonnes
  s'arrêtaient à mi-page, 600 px de blanc dessous, et ça se lit comme une page cassée.
  ⛔ **Une carte dont le texte vient d'ailleurs se plafonne** : la description de « Prochain
  évènement » vient de l'agenda public, personne ici n'en maîtrise la longueur, et un concert
  décrit en six paragraphes faisait 690 px à lui seul (`.d-featured-desc`, trois lignes).
  Les listes desktop sont des **aperçus** : 3 actualités, 4 photos sur une rangée, le reste
  derrière « Toutes → ».
  Mesure rapide, en console sur l'accueil ≥ 1024 px — ⚠️ **le bas de la dernière carte, pas
  `height` de la colonne** : la grille étire les trois à l'identique, donc leur `height` est
  la même et ne mesure rien.
  ```js
  [...document.querySelectorAll('.d-col')].map(c => {
    const k = [...c.children].filter(x => x.getBoundingClientRect().height > 0);
    return [c.querySelector('.d-col-titre')?.textContent,
            Math.round(k.at(-1).getBoundingClientRect().bottom - c.getBoundingClientRect().top)];
  })
  ```
  `tests/e2e/bureau-equilibre.spec.js` refait cette mesure avec des données simulées et
  **refuse plus de 25 % d'écart** (repères v4.122 : 797 / 884 / 938 px, soit 15 %).
  Voir ADR-0049.
  Vérification rapide de ce qui manque :
  ```bash
  # points d'entrée mobile absents du desktop
  { awk 'NR>=151 && NR<=218' index.html; awk 'NR>=257 && NR<=362' index.html; } \
    | grep -o 'open[A-Za-z]*(' | sort -u > /tmp/mob.txt
  awk 'NR>=219 && NR<=256 || NR>=363 && NR<=470' index.html \
    | grep -o 'open[A-Za-z]*(' | sort -u > /tmp/desk.txt
  comm -23 /tmp/mob.txt /tmp/desk.txt
  ```
  (Les numéros de lignes bougent — ajuster aux bornes réelles de `.header`, `.content`,
  `.d-nav` / `.d-main-grid` / `.d-footer`.)
- [ ] **Backend** (si API nécessaire) : créer `routes/<feature>.js` et l'enregistrer dans `index.js`
- [ ] **Service worker** : incrémenter `CACHE` dans `service-worker.js`
- [ ] **MEL** : si la fonctionnalité appelle souvent les mêmes questions, ajouter une `DIRECT_RULE` dans `lib/mel.js`
- [ ] **Tests** : vérifier que les 4 tests Playwright passent (`npx playwright test`)
- [ ] **AXE** : vérifier que les nouveaux éléments visibles respectent les contrastes WCAG AA (ratio ≥ 4.5:1 pour le texte normal, ≥ 3:1 pour le grand texte)
- [ ] **Contenu embarqué** : si la fonctionnalité s'appuie sur un fichier de `data/`,
  l'ajouter à `PRECACHE_URLS` **avec son `?v=`** — sinon elle ne fonctionnera pas hors ligne
- [ ] **Docs** : mettre à jour `docs/guide-utilisateur.md` (section correspondante)
- [ ] **Docs** : mettre à jour ce guide si l'architecture change
- [ ] **Spécification** : créer ou mettre à jour le SFD concerné dans
  `docs/specifications/sfd/`, et la cartographie §3 du SFG

### Mettre à jour le générateur "Partager" (`js/mat-partager.js`)

La page `partager.html` utilise exclusivement `js/mat-partager.js`. Quand vous ajoutez une
fonctionnalité à MAT ou que vous modifiez les coûts d'hébergement :

1. **Catalogue des fonctionnalités** — tableau `FEATURES` en début de fichier. Chaque entrée :
   - `id` : identifiant unique (ex. `"sondages"`)
   - `label` / `desc` : libellé et description courte
   - `pill` : badge affiché (`"ess"` | `"reco"` | `"opt"`)
   - `cost` : objet `{ cloudflare, render, hybrid }` avec `min`/`max` en euros/mois
   - `instructions` : texte long injecté dans le prompt généré — à rédiger avec soin

2. **Coûts d'hébergement** — constantes `HOSTING_COSTS` (render, cloudflare, upstash, domain,
   cloudinary). À mettre à jour si les tarifs changent.

3. **Test après modification** : parcourir les 3 étapes complètes, tester avec chaque niveau
   technique (débutant/intermédiaire/expert), chaque hébergeur (Render, Cloudflare, Hybride)
   et vérifier que le prompt généré est cohérent.

4. **Bumper** le numéro de version dans `PRECACHE_URLS` du service worker :
   `'./js/mat-partager.js?v=X.Y.Z'`.

5. **Suivi des réutilisations du kit** : à la génération du prompt, la page envoie
   le profil déclaré (nom de commune, population, budget, niveau informatique,
   hébergeur, mode souverain) au backend via `POST /stats/partager`
   (`_sendPartagerProfile()`), en plus des compteurs anonymes `partager_visite` /
   `partager_prompt`. Envoi best-effort, uniquement si le nom de commune est
   renseigné ; une mention de transparence est affichée à l'étape 3. Ces profils
   apparaissent dans le mail quotidien « MAT stats » (voir `GUIDE-ADMIN.md` §6bis
   du backend).

### Règles de contraste AXE (pièges fréquents)

- `color:var(--muted)` (`#5a7065`) sur `background:var(--mist)` (`#d8f3dc`) → ratio ~4.1:1 — **échoue** pour le texte normal. Utiliser `var(--leaf)` ou `var(--forest)` à la place.
- `color:var(--muted)` sur fond blanc → ratio ~4.8:1 — passe.
- Tout texte dans un overlay (`display:none` au repos) n'est **pas** vérifié par AXE.

---

## 13. Gestion des secrets

**Règle absolue : aucun secret ne doit être committé dans le dépôt.**

- Les secrets du backend sont stockés exclusivement dans Render (Dashboard → Environment).
- La clé publique VAPID est la seule "clé" présente dans le code frontend — c'est une clé publique, ça ne pose pas de problème.
- Pour le développement local, créer un fichier `.env.local` (jamais committé — ajouté dans `.gitignore`).
- Pour tester le webhook Facebook en local : utiliser [ngrok](https://ngrok.com) pour exposer `localhost:3000` et mettre à jour temporairement l'URL du webhook dans l'app Facebook.

---

*Dernière mise à jour : mai 2026*  
*Application MAT — Commune de Mézières-lez-Cléry — Licence MIT*
