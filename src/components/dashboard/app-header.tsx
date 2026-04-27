import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";

async function loadSession() {
  if (!process.env.AUTH_SECRET) return null;
  const { auth } = await import("@/auth");
  try {
    return await auth();
  } catch {
    return null;
  }
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold">
      <Image
        src="/goldog.png"
        alt="Goldog logo"
        width={32}
        height={32}
        priority
        className="h-8 w-8 rounded-full ring-1 ring-border"
      />
      <span>Goldog</span>
    </Link>
  );
}

export async function AppHeader() {
  const session = await loadSession();
  const user = session?.user;

  if (!process.env.AUTH_SECRET) {
    return (
      <header className="border-b bg-amber-500/10">
        <div className="container flex h-10 items-center justify-between text-xs">
          <span className="text-amber-400">
            Auth is not configured. Set AUTH_SECRET, AUTH_GITHUB_ID, AUTH_GITHUB_SECRET, and ALLOWED_GITHUB_USERS in .env, then restart the container.
          </span>
        </div>
      </header>
    );
  }

  if (!user) return null;

  const login =
    (user as { githubLogin?: string }).githubLogin ?? user.name ?? user.email;

  return (
    <header className="border-b">
      <div className="container flex h-14 items-center justify-between">
        <Brand />
        <div className="flex items-center gap-3">
          {user.image && (
            <img src={user.image} alt="" className="h-7 w-7 rounded-full" />
          )}
          <span className="text-sm text-muted-foreground">{login}</span>
          <form action="/api/auth/signout" method="POST">
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
