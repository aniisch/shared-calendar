import Link from "next/link";

export const metadata = { title: "Confidentialité | Calendrier Couple" };

// Page publique demandée par Google pour l'écran d'autorisation (OAuth).
export default function ConfidentialitePage() {
  return (
    <main className="container max-w-2xl py-10 space-y-6 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold">Politique de confidentialité</h1>
      <p>
        Calendrier Couple est une application privée, utilisée par deux personnes seulement (un couple). Elle n&apos;est
        pas ouverte au public et ne contient aucune publicité.
      </p>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Données conservées</h2>
        <p>
          Nom, adresse e-mail, mot de passe chiffré (si utilisé), événements, tâches, notes et réglages. Elles sont
          stockées sur un serveur personnel, ne sont ni vendues ni partagées, et ne servent qu&apos;au fonctionnement de
          l&apos;application. Chaque utilisateur peut demander leur suppression.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Google</h2>
        <p>
          La connexion avec Google sert uniquement à vous identifier (nom, e-mail, photo). Si vous activez la
          synchronisation Google Agenda, l&apos;application accède à l&apos;agenda que vous choisissez pour y copier vos
          événements et lire ceux que vous y ajoutez ; elle ne lit rien d&apos;autre. Le jeton d&apos;accès est stocké
          chiffré. Vous pouvez couper cet accès à tout moment depuis Paramètres → Google Agenda, ou depuis votre compte
          Google (Sécurité → Applications tierces).
        </p>
        <p>
          L&apos;utilisation des informations reçues des API Google respecte les{" "}
          <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
            règles Google sur les données des utilisateurs des services d&apos;API
          </a>
          , y compris les exigences d&apos;utilisation limitée.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Contact</h2>
        <p>Pour toute question : l&apos;adresse de contact indiquée sur l&apos;écran d&apos;autorisation Google.</p>
      </section>

      <p><Link className="underline" href="/">Retour à l&apos;accueil</Link></p>
    </main>
  );
}
