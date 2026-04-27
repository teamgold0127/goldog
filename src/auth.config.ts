import type { NextAuthConfig } from "next-auth";
import GitHub from "next-auth/providers/github";
import { NextResponse } from "next/server";

const PUBLIC_API_PREFIXES = [
  "/api/auth",
  "/api/webhooks",
  "/api/cron",
  "/api/health",
];

export const authConfig: NextAuthConfig = {
  providers: [GitHub],
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    authorized({ request, auth }) {
      const { pathname } = request.nextUrl;
      if (pathname === "/login") return true;
      if (PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p))) return true;

      const signedIn = !!auth;
      if (signedIn) return true;

      if (pathname.startsWith("/api")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return false;
    },
    // open redirect defense: block redirects to external hosts
    async redirect({ url, baseUrl }) {
      try {
        if (url.startsWith("/")) return `${baseUrl}${url}`;
        const target = new URL(url);
        const base = new URL(baseUrl);
        return target.origin === base.origin ? url : baseUrl;
      } catch {
        return baseUrl;
      }
    },
  },
};
