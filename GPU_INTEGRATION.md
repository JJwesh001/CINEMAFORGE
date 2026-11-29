# CINEMAFORGE GPU integration contract

Status: **gateway code implemented; infrastructure not deployed**. The same-origin API is implemented as authenticated Cloudflare Pages Functions under `functions/api/gpu/v1/`. It is deliberately not marked ready until a real authenticated GPU engine and model checkpoint respond healthy.

## Architecture

- The browser remains a single CINEMAFORGE studio. It sends project briefs and production plans to the same-origin `/api/gpu/v1` API.
- Cloudflare Pages Functions provide the public API gateway, Cloudflare Access authentication boundary, D1 job registry, per-account daily quota, idempotency and status proxy.
- A separately rented GPU machine runs the CINEMAFORGE-owned inference runtime and model checkpoint.
- Large input media and generated outputs should move through object storage using short-lived signed URLs; do not proxy multi-gigabyte files through a Worker.
- GPU credentials and provider secrets are server-side only. Never put a GPU token in browser JavaScript, localStorage, project JSON, or Git.

## Required API

### `GET /api/gpu/v1/health`

Returns HTTP 200 only when the gateway can reach a compatible engine.

```json
{"service":"cinemaforge-gpu","api_version":"v1","status":"ready","engine":{"status":"ready","model_id":"forge-video","checkpoint":"<version-or-null>"}}
```

If the model is not loaded, return a non-200 status with a useful `error`. Do not report ready merely because the Worker is running.

### `POST /api/gpu/v1/jobs`

Accepts `schema_version`, `project` (name, prompt, direction, aspect_ratio, duration, scenes, production_plan), and `requested_outputs`. Validate size, duration, supported ratios, verified user ownership and a configurable per-account daily job limit (10 by default) before queueing.

Returns HTTP 202:

```json
{"job_id":"opaque-id","status":"queued","created_at":"ISO-8601"}
```

### `GET /api/gpu/v1/jobs/{job_id}`

Returns `job_id`, `status` (`queued|validating|running|succeeded|failed|cancelled`), optional `progress` (0..1), `stage`, and optional `error`. On success, include `outputs` with a short-lived `url`, `mime_type`, `size_bytes`, and `expires_at`.

### `POST /api/gpu/v1/jobs/{job_id}/cancel`

Cancels a queued/running job where supported and returns its new state.

## Security and operational requirements

1. Put the Worker route behind Cloudflare Access (or equivalent authenticated identity). The Worker must validate identity server-side and enforce per-user authorization on every job read/cancel.
2. Store GPU origin, access token, storage credentials, and signing keys as Worker secrets/bindings. Never return them to clients.
3. Use opaque, unguessable job IDs; rate-limit submissions; enforce prompt/media limits; log request IDs without logging private prompts or tokens.
4. Restrict GPU origin egress and require authenticated Worker-to-GPU requests. Verify webhook signatures if callbacks are used.
5. Keep source uploads and outputs in private object storage. Issue short-lived signed download URLs; define retention and deletion.
6. Validate model/checkpoint version, output MIME type, and output URL host before exposing a download.
7. Support idempotency keys so a retry does not launch duplicate expensive GPU work.
8. Before returning an output, verify its object-storage host against a server-side allowlist owned by the deployment, not a host supplied by the client.
9. The browser accepts only `video/mp4` outputs with HTTPS URLs and rejects malformed URLs or embedded URL credentials. This is defense in depth; it does not replace gateway-side host allowlisting.


## GPU engine internal contract

The GPU service should expose authenticated `/health`, `/v1/jobs`, `/v1/jobs/{id}`, and `/v1/jobs/{id}/cancel` routes with the same normalized schema. It owns model loading, VRAM scheduling, generation, safety checks, output encoding, and checkpoint versioning. The Cloudflare gateway owns product-facing auth, quota, project ownership, and job records.

## Gateway implementation and deployment bindings\n\n- `functions/api/gpu/v1/_middleware.js` verifies the Cloudflare Access identity before any gateway operation.\n- `functions/api/gpu/v1/health.js` only reports ready when the upstream engine and model report ready.\n- `functions/api/gpu/v1/jobs.js` validates and submits jobs, applies per-user daily limits and idempotency.\n- `functions/api/gpu/v1/jobs/[id].js` enforces per-user job ownership for status and cancellation.\n- `functions/_lib/gpu.js` keeps the upstream token server-side and only releases HTTPS MP4 outputs from the configured host allowlist.\n- The D1 migration creates the GPU job registry and unique per-user idempotency key.\n\nRequired Pages Functions bindings/secrets: `DB`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `GPU_ENGINE_URL`, `GPU_ENGINE_TOKEN`, and `GPU_OUTPUT_HOSTS`. Optional `GPU_DAILY_JOB_LIMIT` defaults to 10. `GPU_ENGINE_URL` must be an HTTPS origin without a path. `GPU_OUTPUT_HOSTS` is a comma-separated exact hostname allowlist. Never expose `GPU_ENGINE_TOKEN` to the browser.\n\n## What is ready without GPU

- Browser transport, request validation, job polling/backoff, cancellation, and same-origin API boundary are implemented in `gpu-client.js`.
- The studio has a GPU hand-off panel; it stays unavailable until the real health endpoint confirms a compatible loaded engine.
- Existing local procedural renderers, Director Core, knowledge library, project save/import, and ForgeVideo research/training code remain separate and usable.
- The ForgeVideo model still needs rights-cleared captioned video, GPU training/evaluation, a checkpoint, and inference deployment. None is fabricated by this integration scaffold.

## Acceptance tests when infrastructure is provisioned

- Health is green only after model weights load and a small inference warm-up succeeds.
- Submit a valid project; receive one job ID; poll through queued/running to succeeded.
- Retry with the same idempotency key; confirm no duplicate GPU job.
- Cancel a queued job and verify terminal state.
- Verify unauthorized users cannot read or cancel another user's job.
- Confirm signed output download expires and no private GPU secret appears in browser network responses.
- Run one short generation and verify MP4 metadata, audio policy, frame rate, dimensions, duration, and project association.
