"use client";

import Image from "next/image";
import { Github } from "lucide-react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";

function LoginInner() {
  const error = useSearchParams().get("error");
  return (
    <main className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-sm space-y-6 rounded-lg border p-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image
            src="/goldog.png"
            alt="Goldog logo"
            width={96}
            height={96}
            priority
            className="h-24 w-24 rounded-full ring-2 ring-border"
          />
          <h1 className="text-3xl font-bold">Goldog</h1>
          <p className="text-sm text-muted-foreground">
            Sign in with GitHub to continue.
          </p>
          {error === "AccessDenied" && (
            <p className="text-sm text-destructive">
              Your GitHub account is not on the allowlist for this instance.
            </p>
          )}
          {error && error !== "AccessDenied" && (
            <p className="text-sm text-destructive">
              Sign-in failed. Please try again.
            </p>
          )}
        </div>
        <Button
          type="button"
          className="w-full"
          onClick={() => signIn("github", { callbackUrl: "/" })}
        >
          <Github className="h-4 w-4" /> Continue with GitHub
        </Button>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
