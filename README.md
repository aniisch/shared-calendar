# Calendrier Couple

Calendrier partagé pour deux : événements, tâches, organisation du couple et idées de sorties à Paris. L'app s'installe sur le téléphone, envoie les rappels en notification et garde les données sur votre serveur.

Next.js 16 · React 19 · TypeScript · Prisma + SQLite · NextAuth v5 · Tailwind + shadcn/ui · PWA (Web Push)

## Fonctionnalités

L'app s'ouvre sur **Accueil**, le résumé du jour : vos événements à tous les deux, les nouveautés, la prochaine réunion, la surprise du mois, les idées du week-end et les tâches du jour. On navigue avec 5 onglets, en bas sur téléphone et à gauche sur ordinateur : **Accueil · Agenda · Nous · Tâches · Idées**. L'avatar en haut à droite ouvre « Moi » : profil, partenaire, Google Agenda, réglages, thème et déconnexion.

- **Calendrier** : vues mois, semaine, jour et année ; récurrences ; catégories et couleurs ; historique des modifications.
- **Visibilité** de chaque événement : privé, partagé, ou « Occupé » (l'autre voit le créneau sans les détails).
- **Partenaire** : invitation par e-mail, comptes liés, statut de disponibilité. Deux comptes au maximum.
- **Tâches** : personnelles ou partagées, priorité, échéance, assignation, conversion en événement.
- **Nous**, organisé autour de la réunion de couple :
  - **Réunion** : ordre du jour, puis on planifie les activités et on tranche les discussions ; ce qui n'est pas réglé passe à la réunion suivante.
  - **Activités** : vos envies, à planifier à une date libre.
  - **Discussions** : les sujets importants et les décisions prises.
  - **Surprise du mois** : chacun son tour, secrète pour l'autre.
- **Idées** (onglet à part entière) : sorties du moment à Paris (Que Faire à Paris, Sortiraparis), mises à jour chaque jour. ❤️ pour les signaler à l'autre, « Garder » pour en faire une activité.
- **Rappels et notifications push** sur iPhone et Android. Les rappels d'un événement partagé arrivent aux deux.
- **Synchro Google Agenda** dans les deux sens, par compte (Paramètres → Google Agenda), toutes les 2 minutes.
- **Connexion** par e-mail et mot de passe, Google ou lien magique ; limitée aux e-mails autorisés.

## Sur le téléphone

- **Installer l'app** : sur iPhone, ouvrir le site dans Safari, puis Partager → « Sur l'écran d'accueil ». Ensuite, Paramètres → Notifications → activer.
- **Ajouter un lien Instagram ou TikTok** : sur Android, l'app apparaît dans le menu Partager. Sur iPhone, il faut créer une fois un Raccourci « Ajouter à Nous » dans l'app Raccourcis :
  1. Dans les détails du raccourci (ⓘ), activer « Afficher dans la feuille de partage », avec les types URL et Texte.
  2. Ajouter l'action **Encoder en URL**.
  3. Ajouter l'action **Texte** : `https://<votre-domaine>/nous?url=` suivi de la variable « Texte encodé en URL ».
  4. Ajouter l'action **Ouvrir les URL**.

  Ensuite, Partager → « Ajouter à Nous » ouvre une nouvelle activité avec le lien déjà rempli.

## Installation

```bash
npm install                 # génère aussi le client Prisma
cp .env.example .env        # puis compléter (voir les commentaires du fichier)
npx prisma db push          # crée la base SQLite
npm run dev                 # http://localhost:3000
```

Production : `npm run build && npm run start`, servi en **HTTPS**. HTTPS est obligatoire pour les notifications et l'installation sur iPhone.

### Google Cloud (connexion et synchro Agenda)

Dans le client OAuth « Application Web » :
- URI de redirection : `https://<domaine>/api/auth/callback/google` (connexion) et `https://<domaine>/api/google/calendar/callback` (synchro).
- Activer **Google Calendar API** dans la Bibliothèque.
- **Branding** : page d'accueil `https://<domaine>`, confidentialité `https://<domaine>/confidentialite`, domaine autorisé. Ne pas mettre de logo : cela déclenche une vérification par Google.
- **Audience** : passer l'app en **Production**. En mode « Test », l'accès à l'agenda expire au bout de 7 jours. L'écran « application non validée » est normal : Paramètres avancés → Continuer.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` / `build` / `start` | Développement, build, production |
| `npm run lint` · `npx tsc --noEmit` | Vérifications |
| `npm run db:backup` | Sauvegarde de la base dans `data/backups/` (7 gardées, à lancer chaque nuit en cron) |
| `npx prisma db push` · `npx prisma studio` | Schéma → base · explorer la base |
| `node scripts/make-icons.mjs` | Régénère les icônes depuis `public/brand/logo-source.jpg` |
| `npx tsx scripts/import-notion.ts <fichier.json>` | Import unique d'un export Notion |

Les tâches de fond (rappels, idées, synchro Google) tournent dans le serveur Next.js lui-même. Elles se coupent avec `REMINDERS_WORKER=off`, `IDEAS_FETCH=off` et `GOOGLE_SYNC=off`.

## À venir

- Import d'événements depuis les e-mails (rendez-vous, billets, réservations)
- Export ICS, mode hors ligne

Licence MIT (voir `LICENSE`).
