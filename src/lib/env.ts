import { z } from "zod";

const isProd = process.env.NODE_ENV === "production";

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    GITHUB_TOKEN: z.string().optional(),
    GITHUB_APP_ID: z.string().optional(),
    GITHUB_APP_PRIVATE_KEY: z.string().optional(),
    GITHUB_APP_INSTALLATION_ID: z.string().optional(),
    GITHUB_OWNER: z.string().min(1, "GITHUB_OWNER is required"),

    RENDER_API_KEY: z.string().min(1, "RENDER_API_KEY is required"),
    RENDER_OWNER_ID: z.string().min(1, "RENDER_OWNER_ID is required"),
    RENDER_REGION: z.string().default("oregon"),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

    INTERNAL_CRON_TOKEN: z
      .string()
      .min(32, "INTERNAL_CRON_TOKEN must be at least 32 chars (openssl rand -hex 32)"),

    RENDER_WEBHOOK_SECRET: z.string().optional(),

    NEXT_PUBLIC_APP_URL: z.string().url().optional(),

    AUTH_SECRET: z
      .string()
      .min(32, "AUTH_SECRET must be at least 32 chars (openssl rand -hex 32)")
      .optional(),
    AUTH_URL: z.string().url().optional(),
    AUTH_TRUST_HOST: z
      .enum(["true", "false"])
      .optional()
      .transform((v) => v === "true"),
    AUTH_GITHUB_ID: z.string().optional(),
    AUTH_GITHUB_SECRET: z.string().optional(),
    ALLOWED_GITHUB_USERS: z.string().optional(),

    REDIS_URL: z.string().default("redis://localhost:6379"),

    // Reverse-proxy trust policy. "xff" is the safe default for generic proxies
    // (Render, nginx, Fly). Switch to "cf" only when running behind Cloudflare and
    // CF-Connecting-IP is guaranteed to reach the origin.
    TRUSTED_PROXY: z.enum(["none", "cf", "xff"]).default(isProd ? "xff" : "none"),

    // additional allowed origins (comma-separated). Default is NEXT_PUBLIC_APP_URL.
    ALLOWED_ORIGINS: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (isProd) {
      if (!v.AUTH_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["AUTH_SECRET"],
          message: "AUTH_SECRET is required in production",
        });
      }
      if (!v.RENDER_WEBHOOK_SECRET || v.RENDER_WEBHOOK_SECRET.length < 16) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["RENDER_WEBHOOK_SECRET"],
          message: "RENDER_WEBHOOK_SECRET (>=16 chars) is required in production",
        });
      }
      if (!v.NEXT_PUBLIC_APP_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["NEXT_PUBLIC_APP_URL"],
          message: "NEXT_PUBLIC_APP_URL is required in production (e.g. https://your-domain.example)",
        });
      }
      // Auth must not be optional in production — enforced for normal operation after bootstrap is complete.
      // (also checked again in auth.ts build(), but blocking at the env stage enables fail-fast)
      if (!v.AUTH_GITHUB_ID || !v.AUTH_GITHUB_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["AUTH_GITHUB_ID"],
          message: "AUTH_GITHUB_ID/AUTH_GITHUB_SECRET are required in production",
        });
      }
      if (!v.ALLOWED_GITHUB_USERS || v.ALLOWED_GITHUB_USERS.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ALLOWED_GITHUB_USERS"],
          message: "ALLOWED_GITHUB_USERS must contain at least one GitHub login in production",
        });
      }
      // GitHub credentials: either a PAT or a GitHub App must be configured.
      const hasPat = !!v.GITHUB_TOKEN;
      const hasApp = !!(v.GITHUB_APP_ID && v.GITHUB_APP_PRIVATE_KEY && v.GITHUB_APP_INSTALLATION_ID);
      if (!hasPat && !hasApp) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["GITHUB_TOKEN"],
          message:
            "GitHub credentials required: set GITHUB_TOKEN, or all of GITHUB_APP_ID/GITHUB_APP_PRIVATE_KEY/GITHUB_APP_INSTALLATION_ID",
        });
      }
    }
  });

let cached: z.infer<typeof schema> | null = null;

export function env() {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}
