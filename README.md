<p align="center">
  <img src="public/goldog.png" alt="Goldog" width="120" />
</p>

<h1 align="center">Goldog</h1>

<p align="center"><em>Ship a website from your phone. No laptop required.</em></p>

<p align="center">
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6">
  <img alt="Self-hosted" src="https://img.shields.io/badge/self--hosted-yes-success">
  <a href="./README-KR.md"><img alt="Korean README" src="https://img.shields.io/badge/Korean-README--KR-red"></a>
</p>

---

## What Goldog does

You open the dashboard on your phone, tap **New project**, type a name. Sixty
seconds later you have:

- A new GitHub repository, pre-filled with a working starter template.
- A live URL on [Render](https://render.com), already serving the first build.
- A push webhook wired up so every future `git push` redeploys
  automatically.

From that point on, any tool that can `git push` — a chat-based coding
agent on your phone, the GitHub web editor, a tablet, anything —
ships changes to production. Goldog watches the build, streams the logs,
and lets you redeploy, suspend, or roll back with one tap.

> **Mental model:** Goldog is the missing remote control for "I have a
> repo, I have Render, I just want to ship." It does not host your site.
> Render does. Goldog just connects the wires and shows you the dashboard.

```
[ Your phone ]──►[ Goldog dashboard ]
                       │
                       │ creates & monitors
                       ▼
   [ GitHub repo ]──push──►[ Render static site ]──►[ Live URL ]
```

## Why you'd use it

- **You code from your phone.** Everything in Goldog is one-tap. No CLI,
  no SSH, no fiddly settings panels.
- **You want a dashboard for many small sites.** One place to see which
  ones are live, which are building, which failed, who pushed last.
- **You want it self-hosted.** Goldog is a single Docker stack. Your
  data lives on your machine or on Render. There is no SaaS layer.
- **You care about security defaults.** GitHub OAuth allowlist, HMAC
  webhook verification, strict CSP, rate limits, and a hardened Docker
  runtime ship by default. Read the [Security model](#security-model).

## What you can do from the dashboard

| Action            | Where                                             |
| ----------------- | ------------------------------------------------- |
| Create a project  | **+ New project** → name → template → Create      |
| Watch a build     | Project page → live SSE log stream                |
| Open the live URL | Tap the URL on the project card                   |
| Redeploy          | Project page → **Redeploy**                       |
| Suspend / Resume  | Project page → **Suspend** or **Resume**          |
| Roll back         | Deploy history → **Roll back to this**            |
| PR previews       | Project page → toggle **PR previews**             |
| Delete            | Project page → trash icon                         |

Templates that ship out of the box:

| ID             | What you get                            | Build               | Publish |
| -------------- | --------------------------------------- | ------------------- | ------- |
| `vite-react`   | Vite + React + TypeScript starter       | `npm run build`     | `./dist`|
| `vite-vanilla` | Vite + Vanilla TypeScript starter       | `npm run build`     | `./dist`|
| `static-html`  | A single `index.html` with no build     | _(none)_            | `./`    |

---

## Quick start (5 minutes)

> The first time you set up Goldog, you will be at a computer for about
> five minutes. **After that, you never need to touch your computer
> again.** Everything happens on your phone.

### Step 1 — Clone and copy the env template

```bash
git clone <your-fork-url> goldog
cd goldog
cp .env.sample .env
```

### Step 2 — Open `.env` and replace every `REPLACE_ME`

You need ten values. Each one has a copy-pasteable command or a single
URL. None of them require leaving the browser.

| Variable                | How to get it                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `GITHUB_TOKEN`          | <https://github.com/settings/tokens/new> — check `repo`, `admin:repo_hook`, `delete_repo`, `workflow` → Generate.            |
| `GITHUB_OWNER`          | Your own GitHub username (e.g. `octocat`). New repos will be created under this account.                                     |
| `RENDER_API_KEY`        | <https://dashboard.render.com/u/settings#api-keys> → **Create API Key**.                                                     |
| `RENDER_OWNER_ID`       | Run `curl -H "Authorization: Bearer $RENDER_API_KEY" https://api.render.com/v1/owners` and copy the `owner.id` value.        |
| `AUTH_SECRET`           | Run `openssl rand -hex 32` and paste the result.                                                                             |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | <https://github.com/settings/applications/new> — Homepage `http://localhost:3000`, callback `http://localhost:3000/api/auth/callback/github` → Register. |
| `ALLOWED_GITHUB_USERS`  | Your own GitHub username. (Anyone you list here becomes a full admin — see [Security model](#security-model).)               |
| `INTERNAL_CRON_TOKEN`   | Run `openssl rand -hex 32` and paste the result.                                                                             |
| `RENDER_WEBHOOK_SECRET` | Run `openssl rand -hex 16` and paste the result.                                                                             |
| `POSTGRES_PASSWORD` / `REDIS_PASSWORD` | Run `openssl rand -base64 32` (twice). Paste each into both their `*_PASSWORD` and `*_URL` lines.             |

> 🔐 **Don't share your `.env`.** It is already in `.gitignore`. Never
> commit it. Never paste its contents into a chat.

### Step 3 — Boot Goldog

```bash
docker compose up -d
```

This launches Postgres, Redis, runs the database schema, and starts the
web app on `http://localhost:3000`.

### Step 4 — Connect Render to GitHub (one time)

Render needs permission to read repositories that Goldog will create:

1. Open <https://dashboard.render.com/settings#git-providers>.
2. Click **Connect GitHub** and approve.
3. _(Optional, for private repos)_ Install the **Render** GitHub App at
   <https://github.com/apps/render>.

### Step 5 — Sign in and create your first project

1. Open `http://localhost:3000` on your computer **or your phone**.
2. Sign in with GitHub.
3. Tap **+ New project**, give it a name, pick a template, tap **Create**.
4. Wait ~30 seconds. Tap the live URL when it appears.

🎉 Done. From now on, push to that repo from anywhere and Goldog ships it.

---

## Going to production (deploy Goldog itself to Render)

You don't have to keep Goldog on your laptop. The repository ships a
[`render.yaml`](./render.yaml) **Blueprint** that one-click-installs the
whole stack onto Render.

1. Push this repo to your own GitHub.
2. Open Render → **New → Blueprint** → pick this repo.
3. Render reads `render.yaml` and provisions:
   - The Goldog `web` service (Docker)
   - A free Postgres database
   - A 5-minute cron job that keeps deploy statuses fresh
4. When prompted, paste the same values from your `.env` — except
   secrets marked `generateValue: true` (Render will generate them).
5. Update your GitHub OAuth App's **Homepage URL** and **callback URL**
   to your new `https://your-goldog.onrender.com` host.

That's it. Now your Goldog dashboard is itself running on Render, and
your phone has a permanent URL to come back to.

---

## Using Goldog from your phone (the whole point)

Open your phone browser and bookmark your Goldog URL. From now on:

1. **Brainstorm or change a site** — Open a chat-based coding agent
   (anything that can edit a GitHub repo on your behalf works: Claude
   Code on iOS, ChatGPT with the GitHub connector, the GitHub mobile
   web editor, or even a friend on a laptop). Ask it to edit your repo.
2. **Push** — The agent (or you) commits and pushes.
3. **Watch** — Open the Goldog dashboard. The build status updates in
   real time. Live logs stream below.
4. **Ship** — When the status turns green, tap the URL to view your
   site. Done.

If something is wrong, tap **Roll back to this** on the previous
successful deploy. Your visitors are back to a working version in
seconds, no SSH needed.

---

## Webhooks (instant updates)

By default the dashboard polls every 20 seconds (every 5 seconds during
a build). Webhooks make updates instant:

- **GitHub push webhook** — registered automatically when
  `NEXT_PUBLIC_APP_URL` is reachable on the public internet over HTTPS.
  In local dev (where it isn't), Goldog falls back to polling.
- **Render event webhook** _(optional)_ — In Render's
  Account Settings → Webhooks, add
  `https://<your-goldog-host>/api/webhooks/render` with the same secret
  as `RENDER_WEBHOOK_SECRET`. Subscribe to `deploy_started`,
  `deploy_succeeded`, `deploy_failed`.

Both endpoints verify HMAC signatures, reject oversized payloads, and
deny replays.

---

## Security model

Goldog is a **single-tenant operator tool**. Read this carefully before
inviting anyone else.

### What this means in practice

- **Every user listed in `ALLOWED_GITHUB_USERS` is a full admin.** They
  can read every project, redeploy any of them, suspend, resume, roll
  back, and delete. There is no per-user data partition. List **only
  yourself** unless you fully trust the other operators.
- **Sign-in is gated.** Anyone not in `ALLOWED_GITHUB_USERS` is rejected
  even if they have a valid GitHub account. The check is enforced
  inside the OAuth callback.
- **Sessions are short-lived JWTs** stored in `__Host-` / `__Secure-`
  cookies — 12 hours by default, with a sliding refresh.

### What Goldog defends against

- **CSRF.** Every state-changing request must come from your own
  origin. The middleware enforces a strict allowlist.
- **Webhook forgery.** GitHub `X-Hub-Signature-256` and Render webhook
  signatures are both verified with constant-time HMAC.
- **Replay attacks.** GitHub deliveries are deduplicated by
  `X-GitHub-Delivery`. Render events outside a ±5-minute window are
  rejected.
- **IP spoofing.** Client IPs are read from a single trusted header
  per the `TRUSTED_PROXY` policy. Direct loopback access cannot
  bypass rate limits with a fake `X-Forwarded-For`.
- **Secret leakage.** Env loading is Zod-validated; production refuses
  to start without secure values. Render API errors are logged with
  secret patterns masked. Webhook secrets are never serialized to
  any API response.
- **Resource abuse.** Sliding-window rate limits, body-size caps,
  CUID-shaped ID validation, BullMQ debouncing on sync jobs.
- **Container blast radius.** `cap_drop: ALL`, `read_only: true`,
  `no-new-privileges`, non-root user, tmpfs-only writable paths, pid
  and memory caps.

### Trade-offs you should know

- **Webhook secrets and OAuth tokens are stored in Postgres at rest.**
  Encrypt the database disk and rotate `RENDER_WEBHOOK_SECRET`
  periodically. If your Postgres host is compromised, those secrets
  are exposed.
- **CSP allows `'unsafe-inline'` for scripts and styles** to keep
  Next.js + Tailwind compatibility simple. `frame-ancestors 'none'`
  and HSTS still apply.
- **Build logs are streamed but not persisted server-side.** If you
  need an audit trail, configure Render log drains.

To report a vulnerability, see [`SECURITY.md`](./SECURITY.md).

---

## FAQ

**Do I have to use Render?**
For now, yes. The deploy adapter is Render-specific. Adding a Vercel
or Cloudflare Pages adapter would be a contained change in
`src/lib/render.ts`.

**Do I have to use GitHub?**
Yes. GitHub is the source of truth (OAuth + repos + webhooks).

**Can I deploy non-static sites?**
Goldog only creates Render **static sites** out of the box. You can
manually convert a Render service to a web service afterwards;
Goldog still tracks its deploys.

**The build is stuck on "Building" — what do I check?**
Tap the **Render dashboard** link from the project page and read the
build log. It's almost always a missing dependency in the template's
`package.json` or a wrong `publishPath`.

**I get "Render could not fetch the repo."**
Render's GitHub OAuth connection isn't set up. Visit
<https://dashboard.render.com/settings#git-providers> and connect.
For private repos, also install the **Render** GitHub App.

**How do I let a friend in?**
Add their GitHub username to `ALLOWED_GITHUB_USERS` (comma-separated)
and restart. **Remember:** they will have full admin rights over every
project.

**Can I use this commercially?**
Yes. MIT licensed. See [`LICENSE`](./LICENSE).

---

## Read this in Korean

➡ [README-KR.md](./README-KR.md)

## License

[MIT](./LICENSE) — © Goldog contributors.
