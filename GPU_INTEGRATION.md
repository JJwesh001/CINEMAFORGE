# CINEMAFORGE GPU integration

**Status: optional backend prototype implemented; not required for the zero-cost static release.** The active no-card deployment path is GitHub Pages. Cloudflare Pages Functions, D1 and Zero Trust are deferred until a secure configuration can be used without paid activation or card verification. GPU inference is also pending. The same-origin API is implemented as authenticated Cloudflare Pages Functions under `functions/api/gpu/v1/`. It will not report ready until a real CINEMAFORGE-compatible engine confirms that its model is loaded.

## Architecture

- The browser studio calls the same-origin `/api/gpu/v1` API.
- Cloudflare Pages Functions provide the authenticated API gateway, D1 job registry, per-account daily limit, idempotency handling and status proxy.
- Cloudflare Access authenticates users. The gateway verifies the signed Access JWT before handling requests.
- A separately rented GPU machine runs the inference runtime and model checkpoint.
- GPU credentials remain server-side. Large media and outputs should use private object storage and short-lived signed URLs, not pass through the Pages Function.

## API routes

| Route | Purpose |
|---|---|
| `GET /api/gpu/v1/health` | Reports ready only if the upstream engine and model are ready |
| `POST /api/gpu/v1/jobs` | Validates and submits a project; supports idempotency and a per-account daily limit |
| `GET /api/gpu/v1/jobs/{id}` | Reads only the signed-in user's job and returns normalized status |
| `POST /api/gpu/v1/jobs/{id}/cancel` | Cancels only the signed-in user's job |

The engine's health response must include `service: "cinemaforge-gpu"`, `api_version: "v1"`, `status: "ready"`, and `engine.status: "ready"`. A running gateway without loaded model weights is not considered ready.

Job requests use schema `cinemaforge.job.v1`, support the studio's four aspect ratios, durations from 1 to 120 seconds, up to 100 scenes, and request MP4 output. The default daily limit is 10 jobs per account; `GPU_DAILY_JOB_LIMIT` can change it (bounded from 1 to 1000).

## Implemented security boundaries

- `functions/api/gpu/v1/_middleware.js` verifies Cloudflare Access identity.
- `functions/_lib/gpu.js` validates the HTTPS engine origin, keeps the bearer token server-side, bounds upstream requests and filters output URLs.
- D1 job records are scoped by the verified Access subject; opaque job IDs are not sufficient to read another user's jobs.
- Idempotency keys are unique per user and are also forwarded to the GPU engine.
- Only MP4 outputs with HTTPS URLs on the exact `GPU_OUTPUT_HOSTS` allowlist are exposed.
- The browser performs an additional HTTPS/MIME validation. This does not replace server-side allowlisting.

## Optional Cloudflare Pages configuration (deferred)

This section documents a future backend option only. Do not activate Zero Trust, enter payment details, or enable any paid Cloudflare service for the current zero-cost release.



Required Pages Functions bindings and environment variables:

| Name | Type | Purpose |
|---|---|---|
| `DB` | D1 binding | Project, character and GPU job records |
| `ACCESS_TEAM_DOMAIN` | Environment variable | Cloudflare Access team domain |
| `ACCESS_AUD` | Environment variable | Access application's audience tag |
| `GPU_ENGINE_URL` | Environment variable | HTTPS origin of the rented engine; no path |
| `GPU_ENGINE_TOKEN` | Secret | Server-to-server bearer token |
| `GPU_OUTPUT_HOSTS` | Environment variable | Comma-separated exact output-storage hostnames |
| `GPU_DAILY_JOB_LIMIT` | Optional variable | Per-account daily jobs; defaults to 10 |

Never put `GPU_ENGINE_TOKEN`, Access credentials or storage signing keys in browser code, project JSON or Git.

### Deployment steps

1. Create the Cloudflare D1 database named `cinemaforge-prod`.
2. Replace `REPLACE_WITH_CLOUDFLARE_D1_DATABASE_ID` in `wrangler.d1.toml` with the ID returned by Cloudflare. The normal `wrangler.toml` remains dedicated to Pages deployment.
3. Apply `migrations/0001_projects.sql` with `wrangler d1 migrations apply cinemaforge-prod --remote --config wrangler.d1.toml`.
4. Bind that database as `DB` in the CINEMAFORGE Pages project.
5. Configure `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`; protect `studio.html` and `/api/*` with a Cloudflare Access application and an allow policy for the intended users.
6. Deploy the Pages project with the repository's `functions/` directory included.
7. Verify project and character sync without GPU. When the GPU is provisioned, set `GPU_ENGINE_URL`, `GPU_ENGINE_TOKEN`, and `GPU_OUTPUT_HOSTS`, then verify health, submit, status, cancel and output filtering.

The repository does not contain the user's Cloudflare account credentials, so D1 creation, Access policy configuration, secret creation and deployment have not been performed from this code change.

## GPU engine contract

The rented engine must expose authenticated `/health`, `/v1/jobs`, `/v1/jobs/{id}` and `/v1/jobs/{id}/cancel` routes. It owns model loading, VRAM scheduling, inference, output encoding and checkpoint versioning. The Pages gateway owns product authentication, job ownership, idempotency and per-account quota.

## Acceptance checks after deployment

- Unauthenticated API requests are rejected.
- A user cannot read or cancel another user's job.
- Health remains unavailable until the model checkpoint is loaded and a warm-up succeeds.
- Repeating an idempotency key does not launch duplicate work.
- The per-account daily limit is enforced.
- Cancellation reaches the engine and the terminal state is reported.
- Only approved HTTPS MP4 storage URLs are returned.
- A short end-to-end generation produces a playable MP4 with verified duration, frame rate, dimensions and audio policy.
