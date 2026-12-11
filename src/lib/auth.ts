import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { AUTH_LIMITS, getClientIp, rateLimit } from "./security";

// Emails autorisés (toi et ta copine uniquement)
const ALLOWED_EMAILS = process.env.ALLOWED_EMAILS?.split(",").map(e => e.trim().toLowerCase()) || [];
const MAX_USERS = 2;

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },

  pages: {
    signIn: "/login",
    signOut: "/login",
    error: "/login",
    verifyRequest: "/verify-email",
    newUser: "/calendar",
  },

  providers: [
    // Google OAuth
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      allowDangerousEmailAccountLinking: true,
    }),

    // Email/Password
    Credentials({
      id: "credentials",
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (
          typeof credentials?.email !== "string" ||
          typeof credentials?.password !== "string"
        ) {
          return null;
        }

        const email = credentials.email.trim().toLowerCase();
        const password = credentials.password;

        // Anti force brute : par IP et par compte visé
        const ip = getClientIp(request.headers);
        const { limit, windowMs } = AUTH_LIMITS.login;
        if (
          !rateLimit(`login:ip:${ip}`, limit, windowMs) ||
          !rateLimit(`login:email:${email}`, limit, windowMs)
        ) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.password) {
          return null;
        }

        if (!user.emailVerified) {
          return null; // email non vérifié
        }

        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.avatar,
        };
      },
    }),

    // Magic Link Callback : le jeton reçu par email est vérifié et consommé
    // ici, côté serveur. Ne jamais accepter un simple email.
    Credentials({
      id: "magic-link-callback",
      name: "magic-link-callback",
      credentials: {
        token: { label: "Token", type: "text" },
      },
      async authorize(credentials, request) {
        const token = credentials?.token;
        if (typeof token !== "string" || token.length === 0) {
          return null;
        }

        const { limit, windowMs } = AUTH_LIMITS.token;
        if (!rateLimit(`magic-callback:ip:${getClientIp(request.headers)}`, limit, windowMs)) {
          return null;
        }

        const magicToken = await prisma.token.findUnique({
          where: { token },
        });

        if (
          !magicToken ||
          magicToken.type !== "MAGIC_LINK" ||
          magicToken.usedAt ||
          magicToken.expiresAt < new Date()
        ) {
          return null;
        }

        // Consommation atomique : un jeton ne sert qu'une fois, même en cas
        // de deux requêtes simultanées.
        const consumed = await prisma.token.updateMany({
          where: { id: magicToken.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        if (consumed.count !== 1) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: magicToken.email },
        });

        if (!user) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.avatar,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        // Première connexion - récupérer les infos complètes
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
          select: {
            id: true,
            email: true,
            name: true,
            firstName: true,
            lastName: true,
            image: true,
            avatar: true,
            partnerId: true,
            currentStatus: true,
          },
        });

        if (dbUser) {
          token.id = dbUser.id;
          token.email = dbUser.email;
          token.name = dbUser.name;
          token.firstName = dbUser.firstName;
          token.lastName = dbUser.lastName;
          // Priorité: avatar custom > image OAuth
          token.avatar = dbUser.avatar || dbUser.image;
          token.partnerId = dbUser.partnerId;
          token.currentStatus = dbUser.currentStatus;
        }
      }

      // Update session demandé par le client : seulement l'affichage.
      // partnerId et currentStatus viennent toujours de la base (ci-dessous),
      // jamais du client.
      if (trigger === "update" && session) {
        if (typeof session.name === "string") token.name = session.name;
        if (typeof session.avatar === "string") token.avatar = session.avatar;
      }

      // Rafraîchir les droits depuis la base à chaque requête : une
      // dissociation de partenaire ou une suppression de compte prend effet
      // immédiatement, au lieu d'attendre l'expiration du JWT (30 jours).
      if (!user && token.id) {
        const fresh = await prisma.user.findUnique({
          where: { id: token.id },
          select: { partnerId: true, currentStatus: true },
        });
        if (!fresh) {
          return null; // compte supprimé → session invalide
        }
        token.partnerId = fresh.partnerId;
        token.currentStatus = fresh.currentStatus;
      }

      return token;
    },

    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.user.name = token.name as string | null;
        session.user.firstName = token.firstName as string | null;
        session.user.lastName = token.lastName as string | null;
        session.user.image = token.avatar as string | null;
        session.user.partnerId = token.partnerId as string | null;
        session.user.currentStatus = token.currentStatus as string;
      }
      return session;
    },

    async signIn({ user, account }) {
      // Vérifier si l'email est autorisé
      if (user.email) {
        const normalizedEmail = user.email.toLowerCase();

        // Vérifier la liste blanche
        if (ALLOWED_EMAILS.length > 0 && !ALLOWED_EMAILS.includes(normalizedEmail)) {
          return false; // Refuser la connexion
        }

        // Pour les nouveaux utilisateurs OAuth (pas credentials ni magic-link-callback)
        if (account?.provider === "google") {
          const existingUser = await prisma.user.findUnique({
            where: { email: normalizedEmail },
          });

          if (!existingUser) {
            const userCount = await prisma.user.count();
            if (userCount >= MAX_USERS) {
              return false; // Refuser si max atteint
            }
          }
        }
      }

      return true;
    },
  },

  events: {
    async createUser({ user }) {
      // Créer les données par défaut pour les nouveaux utilisateurs OAuth
      if (user.id) {
        await createDefaultUserData(user.id);
      }
    },
  },
});

// Fonction pour créer les données par défaut d'un utilisateur
async function createDefaultUserData(userId: string) {
  // Créer les paramètres par défaut
  await prisma.userSettings.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });

  // Créer les catégories par défaut
  const defaultCategories = [
    { name: "Travail", color: "#3b82f6", icon: "briefcase" },
    { name: "Personnel", color: "#22c55e", icon: "user" },
    { name: "Couple", color: "#ec4899", icon: "heart" },
    { name: "Santé", color: "#ef4444", icon: "heart-pulse" },
    { name: "Loisirs", color: "#f59e0b", icon: "gamepad" },
  ];

  for (const cat of defaultCategories) {
    await prisma.category.upsert({
      where: { userId_name: { userId, name: cat.name } },
      create: { ...cat, userId },
      update: {},
    });
  }
}

// Types étendus pour TypeScript
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string | null;
      firstName: string | null;
      lastName: string | null;
      image: string | null;
      partnerId: string | null;
      currentStatus: string;
    };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    email: string;
    name: string | null;
    firstName: string | null;
    lastName: string | null;
    avatar: string | null;
    partnerId: string | null;
    currentStatus: string;
  }
}
