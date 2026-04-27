import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AppHeader } from "@/components/dashboard/app-header";

// AppHeader branches on process.env.AUTH_SECRET / auth() result, so force the layout
// itself to be dynamic. Without this, the layout prerenders at build time with an empty env,
// and the production container's runtime env is never reflected (banner always shown regression).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Goldog",
  description: "Goldog — single-tenant Render deploy orchestrator",
  // Next.js automatically picks up src/app/icon.png + apple-icon.png.
  // Adding a manifest to metadata would enable PWA (currently favicon only).
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans antialiased">
        <Providers>
          <AppHeader />
          {children}
        </Providers>
      </body>
    </html>
  );
}
