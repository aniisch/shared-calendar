# DEVBOOK - Calendrier Couple

Guide de développement complet avec toutes les étapes d'implémentation.

---

## Table des Matières

1. [Phase 1 : Initialisation](#phase-1--initialisation)
2. [Phase 2 : Authentification](#phase-2--authentification)
3. [Phase 3 : Base de Données](#phase-3--base-de-données)
4. [Phase 4 : UI/UX de Base](#phase-4--uiux-de-base)
5. [Phase 5 : Calendrier](#phase-5--calendrier)
6. [Phase 6 : Gestion des Événements](#phase-6--gestion-des-événements)
7. [Phase 7 : To-Do Lists](#phase-7--to-do-lists)
8. [Phase 8 : Système Partenaire](#phase-8--système-partenaire)
9. [Phase 9 : Notifications](#phase-9--notifications)
10. [Phase 10 : Paramètres](#phase-10--paramètres)
11. [Phase 11 : Optimisation & Finition](#phase-11--optimisation--finition)
12. [Phase 12 : Déploiement](#phase-12--déploiement)
13. [Refonte décembre 2026 — Plan](#refonte-décembre-2026--plan)
14. [Roadmap Future](#roadmap-future)

---

## État d'Avancement Global

| Phase | Description | Statut |
|-------|-------------|--------|
| 1 | Initialisation | ✅ Complété |
| 2 | Authentification | ✅ Complété |
| 3 | Base de Données | ✅ Complété |
| 4 | UI/UX de Base | ✅ Complété |
| 5 | Calendrier | ✅ Complété |
| 6 | Gestion des Événements | ✅ Complété |
| 7 | To-Do Lists | ✅ Complété |
| 8 | Système Partenaire | ✅ Complété |
| 9 | Notifications | ✅ Complété |
| 10 | Paramètres | ✅ Complété |
| 11 | Optimisation & Finition | ✅ Complété |
| 12 | Déploiement | ⏳ À faire |
| 13–18 | Refonte décembre 2026 (voir plan) | ⏳ En cours (13–15 ✅, 16 en bascule) |

---

## Phase 1 : Initialisation ✅

### 1.1 Setup du Projet
- [x] Créer le projet Next.js 14 avec TypeScript
- [x] Configurer TailwindCSS
- [x] Ajouter le package.json avec toutes les dépendances
- [x] Configurer tsconfig.json
- [x] Configurer next.config.ts
- [x] Configurer tailwind.config.ts avec les couleurs custom
- [x] Créer postcss.config.mjs
- [x] Créer components.json pour shadcn/ui

### 1.2 Dépendances principales
- `next`, `react`, `react-dom` - Framework
- `next-auth`, `@auth/prisma-adapter` - Authentification
- `@prisma/client`, `prisma` - ORM
- `tailwindcss`, `tailwindcss-animate` - Styling
- `@radix-ui/*` - Composants headless
- `lucide-react` - Icônes
- `date-fns` - Manipulation dates
- `react-hook-form`, `zod` - Formulaires
- `nodemailer` - Emails
- `next-themes` - Thèmes dark/light
- `@tanstack/react-query` - Data fetching & caching
- `rrule` - Récurrence événements

### 1.3 Structure des Dossiers
```
src/
├── app/
│   ├── (auth)/           # Routes publiques auth
│   ├── (dashboard)/      # Routes protégées
│   └── api/              # API Routes
├── components/
│   ├── ui/               # shadcn/ui
│   ├── calendar/         # Composants calendrier
│   ├── events/           # Composants événements
│   ├── todos/            # Composants tâches
│   ├── notifications/    # Composants notifications
│   ├── partner/          # Composants partenaire
│   ├── auth/             # Composants auth
│   ├── layout/           # Header, etc.
│   └── providers/        # Context providers
├── hooks/                # Custom hooks React Query
├── lib/                  # Utilitaires
└── middleware.ts         # Protection routes
```

---

## Phase 2 : Authentification ✅

### 2.1 Configuration NextAuth v5
- [x] Provider Credentials (email/mot de passe)
- [x] Provider Google OAuth
- [x] Provider Magic Link (custom avec tokens)
- [x] JWT strategy avec session étendue
- [x] Prisma Adapter

### 2.2 Pages d'Authentification
- [x] `/login` - Page de connexion
- [x] `/register` - Page d'inscription
- [x] `/forgot-password` - Mot de passe oublié
- [x] `/reset-password` - Reset mot de passe
- [x] `/verify-email` - Vérification email

### 2.3 API Routes Auth
- [x] `/api/auth/[...nextauth]`
- [x] `/api/auth/register`
- [x] `/api/auth/magic-link`
- [x] `/api/auth/verify-email`
- [x] `/api/auth/forgot-password`
- [x] `/api/auth/reset-password`

### 2.4 Sécurité
- [x] Middleware de protection des routes
- [x] ALLOWED_EMAILS pour limiter les inscriptions
- [x] MAX_USERS = 2 pour mode couple privé
- [x] Hachage bcrypt des mots de passe
- [x] Tokens sécurisés avec expiration

---

## Phase 3 : Base de Données ✅

### 3.1 Modèles Prisma
- [x] `User` - Utilisateur avec relation partenaire self-referencing
- [x] `UserSettings` - Paramètres utilisateur
- [x] `Account` - Comptes OAuth (NextAuth)
- [x] `Session` - Sessions utilisateur
- [x] `Token` - Tokens custom (magic link, reset password)
- [x] `PartnerInvitation` - Invitations partenaire
- [x] `Event` - Événements calendrier avec récurrence
- [x] `Reminder` - Rappels d'événements
- [x] `Todo` - Tâches à faire
- [x] `Category` - Catégories personnalisées
- [x] `Notification` - Notifications in-app
- [x] `EventHistory` - Historique des modifications

### 3.2 Enums
- `UserStatus` - AVAILABLE, BUSY, OUT_OF_FRANCE, DO_NOT_DISTURB, OFFLINE
- `EventVisibility` - PRIVATE, SHARED, BUSY_ONLY
- `EventStatus` - BUSY, AVAILABLE, OUT_OF_FRANCE, TENTATIVE
- `TodoPriority` - LOW, MEDIUM, HIGH, URGENT
- `NotificationType` - EVENT_REMINDER, EVENT_CREATED, TODO_ASSIGNED, etc.

---

## Phase 4 : UI/UX de Base ✅

### 4.1 Composants Layout
- [x] Header responsive avec navigation
- [x] ThemeToggle (dark/light/system)
- [x] UserMenu avec dropdown
- [x] NotificationBell avec badge

### 4.2 Composants shadcn/ui
- button, card, input, label, separator
- dropdown-menu, avatar, dialog, select
- textarea, switch, popover, calendar
- alert-dialog, scroll-area, sonner (toasts)

### 4.3 Providers
- [x] ThemeProvider (next-themes)
- [x] SessionProvider (next-auth)
- [x] QueryProvider (react-query)

---

## Phase 5 : Calendrier ✅

### 5.1 Vues Calendrier
- [x] `MonthView` - Grille 6x7 avec événements
- [x] `WeekView` - Timeline 7 jours avec créneaux
- [x] `DayView` - Créneaux horaires 30min
- [x] `YearView` - 12 mini-mois cliquables

### 5.2 Fonctionnalités
- [x] Navigation entre dates
- [x] Bouton "Aujourd'hui"
- [x] Jour actuel surligné
- [x] Navigation entre vues
- [x] Locale française

---

## Phase 6 : Gestion des Événements ✅

### 6.1 API Events
- [x] `GET /api/events` - Liste avec filtres (view, date, includePartner)
- [x] `POST /api/events` - Créer événement
- [x] `GET /api/events/[id]` - Détails
- [x] `PUT /api/events/[id]` - Modifier
- [x] `DELETE /api/events/[id]` - Supprimer
- [x] `GET/PUT /api/events/[id]/reminders` - Rappels

### 6.2 Fonctionnalités
- [x] Formulaire complet (titre, dates, lieu, description)
- [x] Sélecteur de couleurs (8 choix)
- [x] Catégories personnalisées
- [x] Visibilité (Privé/Partagé/Occupé)
- [x] Récurrence (quotidien, hebdo, mensuel, annuel)
- [x] Rappels configurables
- [x] Historique des modifications

---

## Phase 7 : To-Do Lists ✅

### 7.1 API Todos
- [x] `GET /api/todos` - Liste (filter, shared, priority)
- [x] `POST /api/todos` - Créer
- [x] `PUT /api/todos/[id]` - Modifier
- [x] `DELETE /api/todos/[id]` - Supprimer
- [x] `PATCH /api/todos/[id]` - Toggle completion
- [x] `POST /api/todos/[id]/convert` - Convertir en événement

### 7.2 Fonctionnalités
- [x] Priorités (LOW, MEDIUM, HIGH, URGENT)
- [x] Date d'échéance avec indicateur retard
- [x] Partage avec partenaire
- [x] Assignation au partenaire
- [x] Conversion todo → événement

---

## Phase 8 : Système Partenaire ✅

### 8.1 API Partner
- [x] `GET /api/partner` - Info partenaire + invitations
- [x] `POST /api/partner/invite` - Envoyer invitation
- [x] `DELETE /api/partner/invite` - Annuler invitation
- [x] `GET /api/partner/invite/[token]` - Détails invitation
- [x] `POST /api/partner/accept` - Accepter invitation
- [x] `POST /api/partner/decline` - Refuser invitation
- [x] `DELETE /api/partner/unlink` - Dissocier partenaire

### 8.2 Fonctionnalités
- [x] Invitation par email
- [x] Page d'acceptation publique
- [x] Liaison bidirectionnelle des comptes
- [x] Affichage statut partenaire (icône coeur)
- [x] Email de notification

---

## Phase 9 : Notifications ✅

### 9.1 API Notifications
- [x] `GET /api/notifications` - Liste (limit, unread)
- [x] `PATCH /api/notifications` - Marquer comme lu
- [x] `DELETE /api/notifications` - Supprimer

### 9.2 Types de Notifications
- EVENT_CREATED, EVENT_UPDATED, EVENT_DELETED
- TODO_ASSIGNED, TODO_COMPLETED
- PARTNER_INVITATION, PARTNER_ACCEPTED

### 9.3 Fonctionnalités
- [x] Badge compteur non-lus
- [x] Dropdown avec liste des notifications
- [x] Marquer tout comme lu
- [x] Notifications automatiques

---

## Phase 10 : Paramètres ✅

### 10.1 Pages Settings
- [x] `/settings/profile` - Nom, prénom, avatar
- [x] `/settings/appearance` - Thème, couleurs, formats date/heure
- [x] `/settings/notifications` - Préférences email, push, rappels
- [x] `/settings/categories` - Gestion catégories personnalisées
- [x] `/settings/partner` - Gestion partenaire

### 10.2 API User
- [x] `GET/PUT /api/user/profile`
- [x] `GET/PUT /api/user/settings`
- [x] `GET/PUT/DELETE /api/categories/[id]`

---

## Phase 11 : Optimisation & Finition ✅

### 11.1 React Query
- [x] QueryProvider configuré
- [x] Hooks personnalisés (useEvents, useTodos)
- [x] Cache automatique (1 minute staleTime)
- [x] Invalidation automatique après mutations

### 11.2 Composants Partagés
- [x] LoadingSpinner, PageLoader, InlineLoader
- [x] EmptyState (events, todos, notifications)
- [x] ErrorBoundary, ErrorDisplay

### 11.3 Récurrence & Rappels
- [x] Bibliothèque RRule pour récurrence
- [x] Presets (quotidien, hebdo, mensuel, annuel, jours ouvrés)
- [x] Date de fin optionnelle
- [x] Expansion des occurrences dans l'API
- [x] Rappels configurables par événement

---

## Phase 12 : Déploiement ⏳

### 12.1 Checklist pré-déploiement
- [ ] Variables d'environnement configurées
- [ ] Base de données PostgreSQL prête
- [ ] Google OAuth configuré avec URLs de prod
- [ ] SMTP fonctionnel
- [ ] Build sans erreurs (`npm run build`)

### 12.2 Variables Production
```env
NEXTAUTH_URL="https://ton-domaine.com"
NEXTAUTH_SECRET="nouveau-secret-genere"
DATABASE_URL="postgresql://..."
```

### 12.3 Google OAuth Console
- Ajouter domaine aux origines autorisées
- Ajouter callback URL
- Passer en mode "Production"

---

## Refonte décembre 2026 — Plan

> Contexte : l'app est hors ligne (Next 14 vulnérable). Aujourd'hui le couple s'organise dans Notion (« To do list with love❤ ») et un workflow n8n copie les réunions et activités du mois vers Google Calendar, puis notifie via Home Assistant. Objectif : tout faire dans l'app, sans Notion, n8n ni Home Assistant.
> Règle : le circuit Notion + n8n reste actif jusqu'à la bascule (phase 16).

### Phase 13 : Remise à niveau et sécurité ✅
- [x] 🔴 **Corriger la faille de connexion** (11/12 ; testé : email seul ou faux jeton → refusé ; connexion par vrai lien à tester en réel) : le provider `magic-link-callback` connecte n'importe qui sur simple email (`/login?magicEmail=…&verified=true` suffit). Il doit exiger un jeton à usage unique, vérifié et consommé côté serveur dans `authorize`, au lieu d'un email.
- [x] Next 14 → **16.5** + React 19.3 (`middleware.ts` → `proxy.ts`, `next lint` supprimé → ESLint en direct, API asynchrones `params`/`cookies`)
- [x] next-auth 5.0.0-beta.32 (compatible Next 16 ; `overrides` npm pour son peer nodemailer)
- [ ] Prisma : 6.19 pour l'instant (`@auth/prisma-adapter` ne supporte pas encore Prisma 7) → passage à 7 avec SQLite en phase 15 ; les 4 failles restantes de `npm audit` viennent de la CLI Prisma 6
- [x] zod 4, nodemailer 10, @hookform/resolvers 5, ESLint 9 (config plate), radix/react-query à jour : 48 failles → 4 (CLI Prisma)
- [x] Relecture sécurité des routes API (11/12) : partenaire relu en base à chaque requête (dissociation immédiate, `partnerId` non modifiable par le client), événements « Occupé » sans catégorie/couleur/récurrence, catégories vérifiées, récurrences limitées (anti-DoS), limitation de débit sur connexion et emails, jetons consommés atomiquement, redirection après connexion limitée au site, emails échappés, en-têtes de sécurité, `/api/partner/invite` privé
- [x] Déploiement de test sur le réseau local : PM2 `calendar` sur 3085, `.env.production.local` → `http://192.168.1.29:3085` (11/12, pas de `pm2 save`)
- [x] Tests d'Anis (11/12)
- [x] Mise en ligne côté serveur : `.env.production.local` supprimé, `pm2 save` (11/12)
- [x] En ligne sur `https://calendar.anis-chaarana.fr` (tunnel `appli-web-perso`), connexion Google OK (11/12)
- [ ] Repasser en erreur les règles `react-hooks/set-state-in-effect` et `immutability` (en avertissement, voir `eslint.config.mjs`)
- [x] `NEXTAUTH_SECRET` changé (11/12, `.env` et `.env.production`)

### Phase 14 : Logo, PWA et notifications push ✅
- [x] Icônes depuis le logo, coins remplis par un dégradé (`node scripts/make-icons.mjs`) : `src/app/icon.png`, `src/app/apple-icon.png`, `public/icons/*` (192, 512, maskable)
- [x] `src/app/manifest.ts` + `public/sw.js` (push + ouverture au toucher) + métadonnées iOS : app installable
- [x] Web Push (`web-push`, clés VAPID dans les `.env`) : table `PushSubscription`, routes `/api/push/{key,subscribe,test}`, endpoints limités aux services push connus (anti-SSRF), carte « Notifications sur cet appareil » dans les paramètres (guide l'installation sur iPhone)
- [x] **Envoi des rappels** chaque minute dans le process Next (`src/instrumentation.ts` → `src/lib/reminder-worker.ts`), récurrences comprises, un seul envoi par occurrence (`ReminderDelivery`), au propriétaire et au partenaire si l'événement est partagé ; testé (sélection, doublons, chiffrement VAPID de bout en bout)
- [x] Choix des rappels dans le formulaire d'événement (rappel par défaut des paramètres présélectionné, « Aucun » possible)
- [x] Activité du partenaire (événement partagé créé/modifié/supprimé, tâche assignée/terminée, invitation) aussi en push ; interrupteur email retiré (aucun email de rappel)
- [x] Corrigé au passage : modifier une occurrence d'un événement récurrent (id inexistant) et perte de la récurrence à la modification
- [x] Testé sur iPhone (11/12) : app installée, abonnement Apple enregistré, notification de test reçue
- [ ] Préférences par type de notification (plus tard, si besoin)

### Phase 15 : Base de données locale ✅
- [x] Neon (cloud) → **SQLite** local : `data/calendar.db` (prod) et `data/dev.db` (dev), mode WAL, dossier `data/` en 700 et ignoré par git (11/12)
- [x] Annotations `@db.Text` retirées ; tri des priorités de tâches par rang (SQLite trie les enums par ordre alphabétique) et échéances vides en dernier ; `docker-compose.yml` (Postgres) supprimé
- [x] Reprise des données Neon → SQLite : 71 lignes, comparaison champ par champ identique, 0 clé étrangère cassée ; export gardé dans `data/neon-export-2026-12-11.json`
- [x] Projet Neon fermé par Anis, ancienne adresse retirée des `.env` (11/12)
- [x] Script de sauvegarde `npm run db:backup` (`VACUUM INTO` + vérification, 7 dernières gardées dans `data/backups/`)
- [x] Sauvegarde chaque nuit à 3 h 30 (crontab de `anis`, log `data/backups/backup.log`)
- [ ] Prisma 7 quand `@auth/prisma-adapter` le supportera (corrige les 4 failles restantes de la CLI)

### Phase 16 : Remplacer Notion et n8n (sujet 1) ⏳
- [x] Tables `Activity`, `MonthlySurprise`, `CoupleMeeting`, `Topic`, `MeetingItem` (partagées entre partenaires ; responsable null = les deux ; `notionId` pour l'import)
- [x] **Refonte (12/12) autour de la réunion** : plus de planning « par semaine » ; activités et discussions sont des sujets mis à l'ordre du jour (`MeetingItem` : planifiée / plus tard / résolue / à reprendre) ; « Clore la réunion » reporte le reste à la suivante (créée au besoin)
- [x] Une activité se planifie à une date libre (en réunion ou directement) : événement partagé lié (`Event.activityId`) avec rappels, partenaire prévenu
- [x] Surprise du mois **imposée et secrète** : tour de rôle, activité et notes masquées pour l'autre, modification réservée au responsable
- [x] Onglet « Nous » : Réunion, Activités, Discussions, Surprise (4 onglets visibles sur mobile)
- [x] Import Notion (11/12) : 18 activités, 11 discussions, 2 réunions (liens réunion ↔ sujet repris dans l'ordre du jour) — `scripts/import-notion.ts`
- [ ] Bascule : une semaine en parallèle, puis désactiver le workflow n8n « 🏠 Couple » (avec accord d'Anis) et révoquer le jeton Home Assistant qu'il contient en clair

### Phase 17 : Idées du moment à Paris (sujet 2) ✅
- [x] Récupération quotidienne dans le process Next (`src/lib/ideas.ts`, `startIdeasWorker`, `IDEAS_FETCH=off`) : open data **Que Faire à Paris** (export JSON sans clé, événements en cours ou qui commencent dans les 60 jours, ~2 500) + flux RSS **Sortiraparis** (`/rss/sortir`, rubriques filtrées : restos, expos, spectacles, balades… ; pas de dates d'événement). Tables `Idea` (unique par source + id), `IdeaReaction` (❤️ / masquer, par personne), `IdeaSourceRun` ; purge des idées passées ou disparues, sauf aimées ou gardées
- [x] Tri par règles : catégories du couple déduites des tags QFAP / de la rubrique Sortiraparis, période, gratuit, recherche, enfants masqués par défaut. Contenu externe en texte brut, liens et images limités aux domaines des sources (Sortiraparis refuse l'affichage de ses images ailleurs : pas d'image)
- [x] Onglet « Idées » dans « Nous » : J'aime (visible des deux, filtre Coups de cœur), Garder (→ `Activity.ideaId`, puis réunion ou planification comme toute activité), Masquer, Rafraîchir (2/h)
- [x] Partage de lien : `/nous?url=…&text=…` ouvre une nouvelle activité préremplie ; `share_target` du manifest pour Android ; Raccourci iOS documenté dans le README (Safari ne gère pas le Share Target)
- [ ] Plus tard : OpenAgenda, autres flux RSS, tri assisté par Claude ; pas de scraping Instagram ou TikTok (CGU, fragile)

### Phase 18 : Synchronisation avec Google Calendar ✅
- [x] Sens choisi par Anis (11/12) : **synchro dans les deux sens** via l'API Google Calendar
- [x] Autorisation Google par compte, séparée de la connexion (`/api/google/calendar/connect` → `callback`, état anti-CSRF en cookie, scopes `calendar.events` + `calendar.calendarlist.readonly`, `access_type=offline`), agenda choisi dans Paramètres → Google Agenda, jeton de rafraîchissement chiffré (`secret-box.ts`, AES-256-GCM, clé HKDF du secret NextAuth)
- [x] App → Google (`src/lib/google-calendar.ts`, API REST sans dépendance) : `GoogleEventMap` `eventId` ↔ `googleEventId` (sans clé étrangère, pour supprimer la copie quand l'événement disparaît) ; PRIVATE non exporté sauf réglage (alors « private » chez Google) ; événements SHARED du partenaire en option (lecture seule)
- [x] Google → App : lecture incrémentale (`syncToken`, relecture complète si 410) toutes les 2 minutes (`GOOGLE_SYNC=off`) ; visibilité des événements importés réglable (BUSY_ONLY par défaut) ; RRULE reprises si `isAllowedRecurrenceRule`
- [x] Conflit : la modification la plus récente gagne, changements venus de Google journalisés dans `EventHistory` (`source: "google"`)
- [x] Config Google Cloud par Anis le 12/12 (API activée, URI de redirection, branding + page `/confidentialite`, app publiée) ; compte d'Anis connecté à un agenda dédié, synchro vérifiée
- [ ] Connexion du compte de la partenaire
- [ ] Remplace la recopie faite aujourd'hui par n8n (workflow « 🏠 Couple ») : à désactiver ensuite, sur accord d'Anis
- Limites connues : occurrences modifiées individuellement dans une série Google ignorées ; fenêtre de 30 jours dans le passé

### Phase 19 : Refonte de l'interface ✅
- [x] Navigation : barre d'onglets en bas sur mobile (Accueil, Agenda, Nous, Tâches, Idées ; « Idées » sorti de « Nous » à la demande d'Anis, « Moi » = avatar en haut à droite), colonne à gauche sur ordinateur (`components/layout/app-shell.tsx`, `nav.ts`) ; barre du haut réduite au logo, au titre et à la cloche (badge de non-lus) ; fin du menu hamburger, du menu avatar et des doublons
- [x] Accueil « Aujourd'hui » (`/accueil`, page d'arrivée, `start_url` de l'app) : statut du partenaire, événements du jour et du lendemain, nouveautés, prochaine réunion, surprise du mois (secrète), idées du week-end, tâches du jour
- [x] Onglet « Moi » (`/moi`) : profil, partenaire, Google Agenda, réglages, thème, déconnexion ; les pages `/settings/*` y renvoient (retour en haut à gauche)
- [x] « Nous » : sous-onglets en sélecteur horizontal (Réunion, Activités, Discussions, Surprise) ; page `/idees` ; `/calendar?new=1` pour l'accueil
- [x] Idées : articles hors sujet (jeux vidéo, guides cadeaux) écartés par mots-clés (`OFF_TOPIC`)
- [x] Couleur principale corail du logo, coins plus doux, plein écran iPhone (`viewportFit: cover`, safe-area)

---

## Roadmap Future

### Import Intelligent d'Événements
- [ ] Parser emails Doctolib (RDV médicaux)
- [ ] Parser emails Nibelis (congés, absences)
- [ ] Parser billets d'avion (emails compagnies)
- [ ] Parser réservations (hôtels, restaurants)
- [ ] Détection automatique via IA

### Autres Améliorations
- [ ] PWA (Progressive Web App)
- [ ] Notifications push navigateur
- [ ] Mode hors-ligne
- [ ] Widget calendrier
- [ ] Export ICS/iCal

---

## Commandes Utiles

```bash
# Développement
npm run dev                    # Lancer le serveur dev

# Build
npm run build                  # Build production
npm run start                  # Lancer en production

# Base de données
npx prisma studio              # Interface visuelle BDD
npx prisma db push             # Sync schema → BDD
npx prisma generate            # Générer client Prisma

# Composants UI
npx shadcn@latest add [name]   # Ajouter composant shadcn
```

---

*Dernière mise à jour : 01 Janvier 2026*
