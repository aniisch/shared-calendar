# Calendrier Couple

Un calendrier partagé moderne et élégant conçu spécialement pour les couples. Gérez vos événements, tâches et planning à deux, planifiez vos activités et vos surprises, et recevez vos rappels sur votre téléphone. L'app s'installe sur l'écran d'accueil (iPhone et Android) et toutes les données restent sur votre serveur.

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript)
![Prisma](https://img.shields.io/badge/Prisma-SQLite-2D3748?style=flat-square&logo=prisma)
![PWA](https://img.shields.io/badge/PWA-Web%20Push-5A0FC8?style=flat-square&logo=pwa)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3-38B2AC?style=flat-square&logo=tailwind-css)

---

## Fonctionnalités

### Calendrier Multi-Vues
- **Vue Mois** : Grille classique avec aperçu des événements
- **Vue Semaine** : Timeline détaillée sur 7 jours (6h-22h)
- **Vue Jour** : Créneaux horaires de 30 minutes
- **Vue Année** : 12 mini-mois cliquables pour une vision globale
- Navigation fluide entre les dates et les vues
- Jour actuel surligné visuellement

### Gestion des Événements
- Création rapide avec titre, dates, lieu et description
- **8 couleurs personnalisables** pour catégoriser visuellement
- **Visibilité configurable** :
  - `Privé` - Invisible pour votre partenaire
  - `Partagé` - Visible avec tous les détails
  - `Occupé` - Visible comme "Occupé" sans détails
- **Récurrence avancée** : Quotidien, Hebdomadaire, Bi-hebdomadaire, Mensuel, Annuel, Jours ouvrés
- **Rappels** envoyés en notification push (voir ci-dessous)
- Catégories personnalisées avec couleurs
- Historique complet des modifications

### Système Partenaire
- Invitation par email avec lien sécurisé
- Liaison bidirectionnelle des comptes
- Affichage des événements partagés du partenaire
- Statut de disponibilité visible (Disponible, Occupé, Hors France, Ne pas déranger)
- Mode privé : maximum 2 utilisateurs

### To-Do Lists
- Listes personnelles et partagées
- **4 niveaux de priorité** : Basse, Moyenne, Haute, Urgente
- Date d'échéance avec indicateur de retard
- Assignation de tâches au partenaire
- Conversion de tâche en événement calendrier

### Espace « Nous »
Organisé autour de la **réunion de couple**, où l'on passe en revue deux sortes de sujets :
- **Réunion** : la prochaine réunion (date, lieu, compte-rendu) et son ordre du jour ; pour chaque activité, « Planifier » (date libre, l'événement est ajouté au calendrier commun) ou « Plus tard » ; pour chaque discussion, « Résolu » ou « À reprendre » avec la décision prise. « Clore la réunion » reporte ce qui n'est pas tranché à la suivante. Historique des réunions passées.
- **Activités** : les envies (catégorie, budget, lieu, lien), à ajouter à la prochaine réunion ou à planifier directement ; affiche la prochaine date prévue
- **Discussions** : les sujets importants, avec priorité, statut et décisions
- **Idées** : les sorties du moment à Paris, mises à jour chaque jour depuis l'open data [Que Faire à Paris](https://opendata.paris.fr/explore/dataset/que-faire-a-paris-/) et le flux RSS de [Sortiraparis](https://www.sortiraparis.com) (rubriques sorties, restos, expos, spectacles…). Filtres : période (ce week-end, 7 jours, ce mois), gratuit, catégorie, recherche, source ; événements pour enfants masqués par défaut. « J'aime » pour signaler une idée à l'autre (❤️ visible des deux, filtre « Coups de cœur »), « Garder » pour en faire une activité (lien, lieu, dates et prix repris), « Masquer » pour ne plus la voir (pour soi seulement)
- **Ajouter un lien Instagram ou TikTok** : bouton « Lien », ou partage direct depuis le téléphone (voir ci-dessous) : la fiche d'une nouvelle activité s'ouvre avec le lien
- **Surprise du mois** : chaque mois, l'un prépare une activité pour l'autre, à tour de rôle (imposé) ; l'activité et les notes restent secrètes pour celui qui la reçoit

#### Partager un lien vers l'app
- **Android** : l'app installée apparaît dans le menu Partager.
- **iPhone** : Safari ne permet pas aux apps web de recevoir un partage, donc on passe par un Raccourci iOS (à faire une fois par téléphone) :
  1. App **Raccourcis** → **+** → renommer le raccourci en **« Ajouter à Nous »**
  2. Icône **ⓘ** (détails) → activer **« Afficher dans la feuille de partage »** ; dans le bloc « Recevoir … en entrée », ne garder que **URL** et **Texte**
  3. Ajouter l'action **« Encoder en URL »** (elle prend l'entrée du raccourci)
  4. Ajouter l'action **« Texte »** : `https://<votre-domaine>/nous?url=` puis insérer la variable **« Texte encodé en URL »** juste après le `=`
  5. Ajouter l'action **« Ouvrir les URL »** (elle prend le texte) → **OK**

  Ensuite, dans Instagram ou TikTok : **Partager** → (Plus / Autres) → **« Ajouter à Nous »**. Safari s'ouvre sur la fiche d'une nouvelle activité, avec le lien déjà rempli et un titre provisoire (« Idée vue sur Instagram ») à remplacer avant d'enregistrer. Si Safari demande de se connecter, on revient sur la fiche juste après.

### Synchronisation Google Agenda
- Dans les deux sens, par compte (Paramètres → Google Agenda) : on autorise l'accès à ses agendas Google, puis on choisit l'agenda à synchroniser (conseil : un agenda dédié « Couple »)
- App → Google : mes événements (les privés seulement si demandé, marqués « privé » chez Google), et ceux partagés par mon/ma partenaire si demandé (en lecture seule)
- Google → App : ce qui est ajouté, modifié ou supprimé dans l'agenda choisi arrive dans l'app ; visibilité au choix (« Occupé » par défaut)
- Toutes les 2 minutes, ou « Synchroniser maintenant » ; en cas de modification des deux côtés, la plus récente gagne (historique de l'événement)
- Limites : les occurrences modifiées une à une dans une série Google ne sont pas reprises ; les événements terminés depuis plus de 30 jours ne sont pas synchronisés

### Notifications et rappels
- **App installable** (PWA) : sur iPhone, Partager → « Sur l'écran d'accueil »
- **Notifications push** sur chaque appareil activé (Paramètres → Notifications), avec bouton de test
- **Rappels** choisis dans chaque événement (au début, 5 min, 15 min, 30 min, 1 h, 2 h, la veille, 1 semaine), récurrences comprises ; le rappel par défaut est réglable
- Les rappels d'un événement partagé arrivent aussi chez le partenaire
- Activité du partenaire (événement partagé, tâche assignée…) en notification et dans la cloche, avec badge de non-lus

### Paramètres Personnalisables
- **Profil** : Nom, prénom, avatar
- **Apparence** : Thème (Clair/Sombre/Système), couleurs, format de date/heure
- **Notifications** : Préférences email, push, rappels par défaut
- **Catégories** : Création, modification, suppression de catégories personnalisées

### Authentification Sécurisée
- Connexion Email / Mot de passe
- **Google OAuth** en un clic
- **Magic Links** par email
- Réinitialisation de mot de passe
- Vérification d'email
- Restriction par liste d'emails autorisés

---

## Stack Technique

### Frontend
- **Next.js 16** (App Router)
- **React 19**
- **TypeScript** pour la sécurité des types
- **TailwindCSS** pour le styling
- **shadcn/ui** pour les composants UI
- **React Query** (@tanstack/react-query) pour le cache et data fetching
- **React Hook Form** + **Zod** pour les formulaires
- **date-fns** pour la manipulation des dates
- **RRule** pour la récurrence des événements
- **Lucide React** pour les icônes

### Backend
- **Next.js API Routes**
- **Prisma ORM** avec SQLite (fichier local, sauvegarde quotidienne)
- **NextAuth.js v5** pour l'authentification
- **web-push** (VAPID) pour les notifications, service worker `public/sw.js`
- **Rappels** envoyés chaque minute par le serveur Next.js lui-même (`src/instrumentation.ts`), sans cron ni service externe ; `REMINDERS_WORKER=off` les désactive
- **Idées du moment** relues une fois par jour par le même serveur (`src/lib/ideas.ts`) ; `IDEAS_FETCH=off` le désactive
- **Synchro Google Agenda** toutes les 2 minutes (`src/lib/google-calendar.ts`, API REST Google sans dépendance) ; jetons de rafraîchissement chiffrés en AES-256-GCM avec une clé dérivée de `NEXTAUTH_SECRET` (`src/lib/secret-box.ts`) ; `GOOGLE_SYNC=off` la désactive
- **Nodemailer** pour les emails SMTP (connexion et invitation uniquement)
- **bcrypt** pour le hachage des mots de passe
- Sécurité : limitation des tentatives de connexion, liste d'emails autorisés, en-têtes de sécurité, jetons à usage unique

---

## Installation

### Prérequis
- Node.js 20.9+ (aucun serveur de base de données : SQLite)
- HTTPS en production (obligatoire pour les notifications push et l'installation sur iPhone)
- Compte Google Cloud (pour OAuth)
- Serveur SMTP (pour les emails)

### 1. Cloner le projet

```bash
git clone https://github.com/votre-username/shared-calendar.git
cd shared-calendar
```

### 2. Installer les dépendances

```bash
npm install
```

### 3. Configurer les variables d'environnement

Copier `.env.example` en `.env` et le compléter :

```env
# Base de données
DATABASE_URL="file:/chemin/absolu/vers/data/dev.db"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="votre-secret-genere"  # openssl rand -base64 32

# Google OAuth
GOOGLE_CLIENT_ID="votre-client-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="GOCSPX-votre-secret"

# SMTP Email
SMTP_HOST="smtp.votre-provider.com"
SMTP_PORT="465"
SMTP_USER="votre-email@domaine.com"
SMTP_PASSWORD="votre-mot-de-passe"
SMTP_SECURE="true"
EMAIL_FROM="Calendrier Couple <noreply@votre-domaine.com>"

# Restriction d'accès (emails autorisés, séparés par des virgules)
ALLOWED_EMAILS="email1@example.com,email2@example.com"

# Notifications push : générer les clés avec `npx web-push generate-vapid-keys`
VAPID_PUBLIC_KEY="..."
VAPID_PRIVATE_KEY="..."   # ne jamais la publier
VAPID_SUBJECT="mailto:vous@votre-domaine.com"
```

### 4. Initialiser la base de données

```bash
npx prisma db push
npx prisma generate
```

### 5. Lancer le serveur de développement

```bash
npm run dev
```

L'application est accessible sur [http://localhost:3000](http://localhost:3000)

---

## Configuration Google OAuth

1. Aller sur [Google Cloud Console](https://console.cloud.google.com)
2. Créer un nouveau projet
3. Activer l'API Google+
4. Configurer l'écran de consentement OAuth
5. Créer des identifiants OAuth 2.0 :
   - **Origines autorisées** : `http://localhost:3000`
   - **URI de redirection** : `http://localhost:3000/api/auth/callback/google`
6. Copier le Client ID et Client Secret dans `.env.local`

Pour la production, ajouter également les URLs de votre domaine.

---

## Structure du Projet

```
src/
├── app/
│   ├── (auth)/              # Pages publiques (login, register, etc.)
│   ├── (dashboard)/         # Pages protégées
│   │   ├── calendar/        # Calendrier principal
│   │   ├── todos/           # Liste des tâches
│   │   ├── nous/            # Espace « Nous » (réunion, activités, discussions, surprise)
│   │   └── settings/        # Paramètres utilisateur
│   └── api/                 # API Routes
│       ├── auth/            # Authentification
│       ├── events/          # CRUD événements
│       ├── todos/           # CRUD tâches
│       ├── categories/      # CRUD catégories
│       ├── notifications/   # Notifications
│       ├── partner/         # Système partenaire
│       ├── nous/            # Espace « Nous »
│       ├── push/            # Abonnements aux notifications push
│       └── user/            # Profil utilisateur
├── components/
│   ├── ui/                  # Composants shadcn/ui
│   ├── calendar/            # Vues du calendrier
│   ├── events/              # Formulaires événements
│   ├── todos/               # Composants tâches
│   ├── notifications/       # Notifications
│   ├── partner/             # Partenaire
│   ├── nous/                # Espace « Nous »
│   ├── auth/                # Formulaires auth
│   ├── layout/              # Header, navigation
│   └── providers/           # Context providers
├── hooks/                   # Hooks React Query
├── lib/                     # auth, prisma, mail, push, rappels, sécurité, récurrence…
├── instrumentation.ts       # Démarre l'envoi des rappels et la collecte des idées
└── proxy.ts                 # Protection des routes (ex-middleware)
```

---

## Scripts Disponibles

| Script | Description |
|--------|-------------|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run start` | Lancer en production |
| `npm run lint` | Vérification ESLint |
| `npm run db:backup` | Copie vérifiée de la base dans `data/backups/` (7 gardées) |
| `node scripts/make-icons.mjs` | Régénère les icônes de l'app depuis `public/brand/logo-source.jpg` |
| `npx tsx scripts/import-notion.ts <fichier.json>` | Import unique d'un export Notion dans l'espace « Nous » |

| Prisma | Description |
|--------|-------------|
| `npx prisma studio` | Interface visuelle BDD |
| `npx prisma db push` | Synchroniser le schéma |
| `npx prisma generate` | Générer le client Prisma |

---

## Checklist Déploiement

### Variables d'environnement
```env
NEXTAUTH_URL="https://votre-domaine.com"
NEXTAUTH_SECRET="nouveau-secret-genere"
```

### Google OAuth Console (synchro Google Agenda)
- [ ] API « Google Calendar API » activée dans le projet
- [ ] Écran de consentement : scopes `calendar.events` et `calendar.calendarlist.readonly` ajoutés, application **publiée** (en mode « Test », Google fait expirer l'autorisation au bout de 7 jours)
- [ ] URI de redirection autorisée : `https://<votre-domaine>/api/google/calendar/callback`
- [ ] Branding : page d'accueil `https://<votre-domaine>`, politique de confidentialité `https://<votre-domaine>/confidentialite` (page publique de l'app), domaine autorisé ; pas de logo (déclencherait une vérification Google)

### Google OAuth Console
- [ ] Ajouter `https://votre-domaine.com` aux origines autorisées
- [ ] Ajouter `https://votre-domaine.com/api/auth/callback/google` aux URIs de redirection
- [ ] Passer l'app en mode "Production"

### Sécurité
- [ ] Générer un nouveau NEXTAUTH_SECRET (`openssl rand -base64 32`)
- [ ] Vérifier que `.env` est dans `.gitignore`
- [ ] Sauvegarde quotidienne de `data/calendar.db` (`npm run db:backup` en cron)
- [ ] Dossier `data/` lisible par le seul utilisateur du serveur (base, sauvegardes)

### Notifications
- [ ] Clés VAPID générées et présentes dans l'environnement de production
- [ ] Site servi en HTTPS, puis sur chaque téléphone : installer l'app et activer les notifications

---

## Roadmap

### Synchronisation Google Calendar (dans les deux sens)
- [x] Autorisation Google par compte, calendrier cible au choix
- [x] Envoi des événements de l'app vers Google (visibilité respectée)
- [x] Lecture incrémentale des changements Google

### Idées de sorties à Paris
- [x] Collecte quotidienne (open data « Que Faire à Paris », flux RSS Sortiraparis), triée par catégories
- [x] « J'aime », « Garder » (devient une activité), « Masquer » ; partage de liens depuis le téléphone
- [ ] Autres sources (OpenAgenda, autres flux RSS), tri assisté par IA

### Import Intelligent d'Événements
- [ ] Parser emails Doctolib (rendez-vous médicaux)
- [ ] Parser emails Nibelis (congés, absences professionnelles)
- [ ] Parser billets d'avion (emails des compagnies aériennes)
- [ ] Parser réservations (hôtels, restaurants, spectacles)
- [ ] Détection automatique via IA

### Autres Améliorations
- [x] PWA (app installable)
- [x] Notifications push et rappels
- [ ] Mode hors-ligne avec synchronisation
- [ ] Widget calendrier pour bureau
- [ ] Export ICS/iCal
- [ ] Partage de calendrier par lien

---

## Licence

Ce projet est privé et destiné à un usage personnel.

---

Développé avec Next.js, TypeScript et beaucoup de soin pour les couples organisés.
