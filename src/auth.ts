import NextAuth, { type NextAuthConfig } from "next-auth";
import GitHub from "next-auth/providers/github";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { authConfig } from "./auth.config";

const isProd = process.env.NODE_ENV === "production";

function build(): NextAuthConfig {
  const e = env();
  if (!e.AUTH_SECRET || !e.AUTH_GITHUB_ID || !e.AUTH_GITHUB_SECRET || !e.ALLOWED_GITHUB_USERS) {
    throw new Error(
      "Auth is not configured. Set AUTH_SECRET, AUTH_GITHUB_ID, AUTH_GITHUB_SECRET, ALLOWED_GITHUB_USERS in .env."
    );
  }
  const allowlist = e.ALLOWED_GITHUB_USERS.split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return {
    ...authConfig,
    adapter: PrismaAdapter(prisma),
    providers: [GitHub({ clientId: e.AUTH_GITHUB_ID, clientSecret: e.AUTH_GITHUB_SECRET })],
    session: {
      strategy: "jwt" as const,
      maxAge: 12 * 60 * 60, // 12 hours — shorter lifetime reduces the impact of token theft
      updateAge: 60 * 60,
    },
    secret: e.AUTH_SECRET,
    cookies: {
      sessionToken: {
        name: isProd ? "__Secure-authjs.session-token" : "authjs.session-token",
        options: {
          httpOnly: true,
          secure: isProd,
          sameSite: "lax", // OAuth callback is cross-site so strict is not viable
          path: "/",
        },
      },
      callbackUrl: {
        name: isProd ? "__Secure-authjs.callback-url" : "authjs.callback-url",
        options: { httpOnly: true, secure: isProd, sameSite: "lax", path: "/" },
      },
      csrfToken: {
        name: isProd ? "__Host-authjs.csrf-token" : "authjs.csrf-token",
        options: { httpOnly: true, secure: isProd, sameSite: "lax", path: "/" },
      },
    },
    events: {
      // persist the GitHub login to the User row on first sign-up or re-login.
      // the user row may not yet exist at the signIn callback stage, so handle this in events.
      async signIn({ user, profile }) {
        const login = (profile as { login?: string } | undefined)?.login;
        if (!user?.id || !login) return;
        try {
          await prisma.user.update({
            where: { id: user.id },
            data: { githubLogin: login.toLowerCase() },
          });
        } catch {
          // even if the user row is missing due to a race, access is still granted — token.githubLogin is present
        }
      },
    },
    callbacks: {
      ...authConfig.callbacks,
      async signIn(params) {
        const login = (params.profile as { login?: string } | undefined)?.login;
        if (!login) return false;
        if (!allowlist.includes(login.toLowerCase())) return false;
        return true;
        // NOTE: githubLogin is stored in the token via the jwt callback. At the signIn stage
        // the adapter may not have created the User row yet, causing prisma.user.update to
        // throw "Record to update not found" → AccessDenied. For persistent DB storage
        // handle this in events.createUser/signIn.
      },
      async jwt({ token, user, profile }) {
        if (user) {
          (token as { id?: string }).id = (user as { id?: string }).id;
          (token as { githubLogin?: string }).githubLogin =
            (user as { githubLogin?: string }).githubLogin;
        }
        if (profile) {
          const login = (profile as { login?: string }).login;
          if (login)
            (token as { githubLogin?: string }).githubLogin = login.toLowerCase();
        }
        return token;
      },
      async session({ session, token }) {
        if (session.user) {
          (session.user as { id?: string }).id = (token as { id?: string }).id;
          (session.user as { githubLogin?: string }).githubLogin = (token as {
            githubLogin?: string;
          }).githubLogin;
        }
        return session;
      },
    },
  };
}

export const { auth, handlers, signIn, signOut } = NextAuth(() => build());
