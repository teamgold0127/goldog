# Security Policy

## Reporting a vulnerability

If you discover a security issue in Goldog, please report it privately
via GitHub Security Advisories on this repository, **not** by opening a
public issue or pull request. We will acknowledge receipt within 7 days
and aim to provide a remediation or mitigation within 30 days for
issues of high severity.

When reporting, please include:

- A description of the issue and its impact.
- Reproduction steps or a minimal proof-of-concept.
- The commit hash or release version where you observed the issue.
- Any suggested remediation, if you have one.

## Supported versions

Goldog is distributed as source. Only the `main` branch receives
security fixes. Operators are responsible for rebuilding and
redeploying their own forks/installs.

## Threat model

Goldog assumes a **single-tenant operator deployment**. Every entry in
`ALLOWED_GITHUB_USERS` is a full administrator. There is no per-user
data isolation; the project list, deployments, and lifecycle controls
are global to all signed-in operators.

The defenses Goldog ships with are documented in the
[Security model](./README.md#security-model) section of the README.

The deployment is **out of scope** for any guarantee. Operators are
responsible for:

- Encrypting the Postgres data volume at rest.
- Rotating `AUTH_SECRET`, `RENDER_API_KEY`, `GITHUB_TOKEN`, and the
  per-project GitHub webhook secrets on a schedule.
- Putting an HTTPS-terminating reverse proxy (Cloudflare, Render's
  built-in TLS, nginx + Let's Encrypt) in front of the web container
  and aligning `TRUSTED_PROXY` with that choice.
- Restricting Render and GitHub credentials to the minimum scopes
  documented in `.env.sample`.
- Monitoring `console.error` output for repeated webhook signature
  failures or auth denials.

## What is in scope

- Authentication and authorization paths.
- Webhook signature verification.
- HTTP security headers (CSP, HSTS, frame-ancestors, etc.).
- Rate limiting and request-size limits.
- Server-side request forgery, command injection, and template
  injection in the project provisioning pipeline.
- Secret handling (env loading, logging, response serialization).

## What is out of scope

- Reports against operator misconfigurations (e.g., setting
  `TRUSTED_PROXY` incorrectly, exposing the database port).
- Reports requiring a compromised `ALLOWED_GITHUB_USERS` operator
  account.
- Reports requiring a compromised Render or GitHub account.
- Denial-of-service via raw network volume (use a CDN/WAF in front).
