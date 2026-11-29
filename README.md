# CINEMAFORGE

Original CINEMAFORGE video studio and procedural motion engine.

## Permanent knowledge library

`knowledge-base.js` is the offline-first, authored knowledge layer used by the prompt interpreter. It is loaded before `prompt-brain.js` and `engine.js`.

It currently includes vocabulary for:
- Subjects: people, vehicles, robots, animals, creatures and basic geometric subjects.
- Motion and actions: walking, flying, swimming, eating, carrying, riding, fighting, talking, holding, and more.
- Props: bags, bicycles, sandwiches, books, phones, tools, clothing and other common objects.
- Environments: cities, forests, oceans, deserts, mountains, space, rooms, castles and villages.
- Camera language, visual styles, lighting, weather and colours.

The analyser produces a structured `knowledgePlan` with subject records, actions, object links, motion, scene, camera, lighting, weather and detected terms. Object links are associated with the nearest relevant action where possible (for example, `carry -> bag` and `ride -> bicycle`). This helps keep details attached to the correct subject rather than treating a prompt as an unordered bag of keywords.

## Current limitations

This is a deterministic rule-based knowledge library, not a trained world model and not unlimited internet knowledge. It is a foundation that can be expanded with additional vocabulary, relationship rules and rendering support. The procedural renderer only draws the visual elements it currently implements; a recognised concept may appear in the scene plan before it has a dedicated visual representation.

The optional local language model is separate and is used for prompt interpretation only. The video renderer remains procedural and does not produce photorealistic learned text-to-video.


## 3D scene renderer (preview)

`three-engine.js` introduces the first Three.js-based 3D rendering path. The Generate Video action routes to this renderer when its module loads. It creates a real perspective scene with depth, physically based materials, directional lighting, shadows, fog, a park environment, and a seated human-form character assembled from 3D geometry. The rendered WebGL canvas is recorded locally to WebM with MediaRecorder.

The current 3D character is still a procedural prototype, not a production-quality scanned or artist-authored humanoid. Its first supported visual target is the seated park-reading test. It does not yet understand and render every arbitrary prompt, and the current pose animation is deliberately limited. The next engineering milestone is loading licensed rigged GLB characters and animation clips, then mapping the knowledge plan to character rigs, props, environments and shot timelines.

Three.js is loaded from jsDelivr at a pinned version (0.180.0); this is a graphics library, not a third-party video-generation service. The renderer currently uses WebGL for broader browser compatibility rather than depending on experimental WebGPU features.

## ForgeVideo model research

CINEMAFORGE is developing its own video-generation technology. The initial original, randomly initialized spatiotemporal diffusion-transformer research core is in `research/forge_video_model.py`. It is an architecture prototype, not a trained video generator. The research plan, data-rights policy, system design and compute constraints are documented in [`research/README.md`](research/README.md). The model is not yet connected to the browser renderer; it requires a lawful training dataset, a video encoder/decoder, text conditioning, GPU training and a separate inference service.

## Original ForgeVideo research pipeline

The preview branch now contains an original, randomly initialized research pipeline under `research/`:
- 3D convolutional video autoencoder and trainable byte-level text encoder.
- Factorized spatial/temporal diffusion transformer.
- Rights-verified local video manifest and dataset loader.
- Staged training CLI and latent sampling/MP4 export.
- Unit tests and a GitHub Actions CPU test workflow.

Start with [the research setup and training guide](research/README.md). This is not yet a trained or production-quality video generator. It requires properly rights-cleared captioned videos and GPU training; the model is not connected to the browser studio or deployed as an inference service. The production `main` branch and original live site remain separate from this preview research work.


## Director-led production workspace

The preview studio now includes an original Director Core (`director-engine.js`) that compiles prompts into a continuity bible and shot sequence. Project saves include the production plan. The browser renderer routes the specifically supported park-reading shot to the detailed 3D rig and sends other prompts to the broader procedural renderer, avoiding a misleading one-scene output for every prompt.

## Research training and evaluation

The `research/` package now includes the original ForgeVideo denoiser, trainable video autoencoder, byte-level text encoder, rights-verified dataset loader, mixed-precision/resumable trainer, EMA checkpointing, activation checkpointing, optional compilation, held-out evaluation and MP4 sampling. Setup, data-rights rules and commands are in [research/README.md](research/README.md).

The preview has automated Python unit tests and browser JavaScript syntax checks. A passing test suite confirms code-path correctness only; it does not mean the model has been trained or that generated clips are photorealistic. No trained checkpoint, lawful training corpus or GPU inference service is included yet.

## GPU hand-off readiness (non-GPU work)

The browser studio now includes a provider-neutral CINEMAFORGE GPU bridge:
- `gpu-client.js`: versioned same-origin API transport, health validation, job submission, status polling with backoff, and cancellation.
- `gpu-studio.js`: integrated GPU hand-off controls and MP4 preview/download handling.
- `GPU_INTEGRATION.md`: Cloudflare gateway, rented-engine API contract, security requirements and acceptance checklist.
- `tests/gpu-client.test.mjs` and `.github/workflows/test-studio.yml`: CPU-only bridge contract tests and JavaScript syntax checks.

The studio intentionally reports GPU generation as unavailable until `/api/gpu/v1/health` confirms that the authenticated CINEMAFORGE engine and model are actually loaded. The authenticated GPU gateway is implemented in Cloudflare Pages Functions but is not deployed or connected to an inference service yet. Android device testing and a live deployed-page inspection also remain manual acceptance checks; they are not represented as completed.

See [GPU integration hand-off](GPU_INTEGRATION.md) for the exact contract.

- The browser rejects generated download links unless the output is an MP4 served over HTTPS. Gateway-side storage-host allowlisting remains mandatory.
- CI also checks that the studio contains the GPU hand-off controls, that generation starts disabled, and that the existing local renderer remains present.

## Account-backed project storage (non-GPU)

The studio remains offline-first: projects, character continuity records and Motion Studio storyboards continue to save in the current browser. The new Cloudflare Pages Functions API adds authenticated account storage and cross-device sync:
- `functions/api/v1/session.js`: returns the authenticated Access identity.
- `functions/api/v1/projects.js`: lists and saves the signed-in user's projects.
- `functions/api/v1/projects/[id].js`: reads and deletes only projects owned by that user.
- `functions/api/v1/_middleware.js` and `functions/_lib/auth.js`: verify Cloudflare Access JWT signatures, issuer, audience and expiry against the Access JWKS.
- `migrations/0001_projects.sql`: D1 schema for per-user projects, reusable characters and deletion tombstones.
- `project-sync.js`: merges local and account projects and character records, including deletion tombstones, while preserving browser-only work if the account API is unavailable.
- `character-library.js`: stores reusable character identity, appearance, wardrobe, voice and continuity notes; saved characters can be inserted into the production brief.
- `motion-studio.js`: integrated local motion-graphics editor with multiple scenes, title treatments, image pan/zoom, timeline preview and WebM export.

### Cloudflare setup still required

The repository contains the implementation and migration, but account infrastructure must be provisioned in the Cloudflare account before the API can run:
1. Create a Cloudflare D1 database named `cinemaforge-prod`, replace the placeholder `database_id` in `wrangler.toml`, and apply `wrangler d1 migrations apply cinemaforge-prod --remote`.
2. Configure a Cloudflare Access application for the CINEMAFORGE site and protect the studio/API with an allow policy for the intended account.
3. Set the Pages Functions environment variables `ACCESS_TEAM_DOMAIN` (for example, `your-team.cloudflareaccess.com`) and `ACCESS_AUD` (the Access application's audience tag).
4. Apply `migrations/0001_projects.sql` to the D1 database, and bind it as `DB` in the Pages project.\n5. Set `GPU_ENGINE_URL` (HTTPS origin), `GPU_ENGINE_TOKEN` (secret), `GPU_OUTPUT_HOSTS` (comma-separated exact storage hostnames), and optionally `GPU_DAILY_JOB_LIMIT` (default 10). These are required only when the rented engine is provisioned.\n6. Set `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` as Pages Functions environment variables, protect the studio and `/api/*` routes with a Cloudflare Access allow policy, and deploy the Pages project with the `functions/` directory.\n7. Verify `/api/v1/session`, project and character create/list/delete flows. With a GPU endpoint connected, verify `/api/gpu/v1/health`, job submit/status/cancel, ownership isolation and output-host filtering.

Do not put Access tokens, signing keys, database credentials or GPU credentials in browser code or Git. The API returns 401 when a request is not authenticated and scopes every project query by the verified Access subject. A production deployment is not claimed until the Cloudflare account setup and live smoke tests are completed.

### Local checks

Run `npm test` and `npm run check` with Node.js 22. These tests validate application contracts and syntax; they do not replace live Cloudflare/Android acceptance testing.
