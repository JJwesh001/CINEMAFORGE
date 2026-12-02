# CINEMAFORGE — Product Specification

## Product objective
CINEMAFORGE is an owned, modular film-production environment that turns a creative brief into a managed audiovisual production. It is not merely a prompt wrapper around one video model. Its differentiating layer is the production system: creative direction, continuity, shot planning, model routing, asset management, generation orchestration, editing, review, and delivery.

## Product principles
1. The live marketing homepage is separate from the studio application and must not be destabilised by studio development.
2. The user owns the source code, project metadata, prompts, original assets, outputs, configurations, and backups.
3. GPU providers and AI models are replaceable infrastructure adapters, not owners of the workflow.
4. No paid compute, model download, dataset upload, or external publishing occurs without explicit approval.
5. Every generation is traceable to its project, shot, model/version, parameters, input assets, and output files.
6. A workflow must report honestly whether media is planned, queued, generating, generated, failed, or reviewed.
7. Models must be selected by capability, hardware fit, licence, quality, and cost—not brand preference.
8. Deterministic planning and editing must remain usable without a rented GPU.

## Intended users and modes
- Internal studio mode: founder-led creation and testing.
- Production mode: multi-project workspaces, reusable assets, shot review and delivery.
- Future client mode: controlled project sharing, approvals, quotas, and billing. Client billing is not part of the first operational milestone.

## End-to-end workflow
1. Create project: title, brief, format, target duration, frame rate, aspect ratio, language, genre, delivery profile.
2. Develop: premise, synopsis, script, scene breakdown, shot list, dialogue, narration and sound brief.
3. Director analysis: extract characters, locations, props, wardrobe, actions, mood, lighting, camera intent, chronology and continuity constraints. Preserve source prompt and allow human edits.
4. Asset bible: persistent character identity sheets, location/environment descriptions, props, wardrobe, reference media, rights/provenance and version history.
5. Pre-production: timeline, shot dependencies, coverage, estimated durations, model requirements, unresolved questions and production readiness checks.
6. Generation: route image/video/audio tasks to configured providers; support local and remote adapters; queue, cancel, retry and resume jobs; capture logs and costs.
7. Review: compare takes, inspect prompt adherence and continuity, approve/reject, annotate, lock approved assets.
8. Post-production: assemble timeline, trim, sequence, transitions, titles, voiceover, sound, music with rights metadata, colour and render/export.
9. Delivery: export project manifest and media in standard formats; create portable archive; verify checksums.
10. Recovery: restore project, assets, settings and job state from independent backups.

## Functional subsystems
### A. Studio UI
Unified workspace with project dashboard, script/director, asset bible, storyboard/shot list, generation queue, media library, editor/review and export. Responsive, accessible, keyboard-friendly. No separate disconnected mini-apps.

### B. Project and asset core
Projects, scenes, shots, characters, locations, props, wardrobe, reference assets, generated takes, approvals, versions and provenance. Stable IDs; schema versioning; soft delete; migrations; import/export.

### C. Director and continuity
Prompt parsing, story beat extraction, editable shot plan, continuity constraints and structured prompt packages. Never silently invent story events; flag uncertainty. Keep human-authored text and model-derived suggestions distinguishable.

### D. Model gateway
Provider-neutral interfaces for text, image, video, speech, music/sound, upscaling and interpolation. Capability registry, model/weight licence records, hardware requirements, health checks, timeout, retries and explicit fallbacks. No provider lock-in.

### E. Orchestration
Durable job queue; dependency graph; resource-aware scheduling; progress events; cancellation; idempotency; retry policy; per-job logs; GPU assignment; cost estimate and spend limits. CPU-only tasks remain available without GPU.

### F. Media pipeline
FFmpeg-based probing, transcoding, audio/video assembly and export; optional Blender/Three.js workflows for 3D; media checksums and metadata. Keep originals immutable.

### G. Storage and portability
Local development storage first; production storage adapter later. Separate database, working media, model cache and backup targets. Projects must not depend on a provider's ephemeral container disk. One-click portable project export and restore validation.

### H. Security and rights
Authentication and role boundaries before client access; secrets outside Git; upload validation; signed download access; audit trail; asset rights/provenance fields; model licence checks; retention/deletion policy. Never use unlicensed footage for training.

### I. Observability and operations
Structured logs, health/readiness endpoints, queue metrics, generation latency, failures, storage use and cost. Admin controls for providers, models, quotas, retention and maintenance.

## Delivery milestones and acceptance gates
### M0 — Architecture and inventory
Map existing code, define domain model/API contracts, record limitations and preserve production homepage. Gate: documented architecture and no production-site changes.

### M1 — Integrated application foundation
One application shell, project persistence, domain APIs, migrations, validation, error handling, automated tests and portable project archive. Gate: create/edit/reopen/export/restore a project without GPU.

### M2 — Director and continuity
Structured brief-to-script/scene/shot workflow, editable continuity bible and persistent asset registry. Gate: round-trip project data without losing chronology or user edits.

### M3 — Model gateway and orchestration
Provider adapters, model capability/licence registry, durable jobs, queue events, retries/cancellation, spend controls and mocked provider tests. Gate: full job lifecycle works with a fake provider before any paid provider is enabled.

### M4 — Real media generation
Integrate selected licensed open-weight models and optional external adapters. GPU is only required for real inference/training. Gate: repeatable prompt-to-media tests, measured hardware/cost profile and portable outputs.

### M5 — Editing and delivery
Timeline assembly, FFmpeg post-production, audio layers, render profiles, review/approval and export. Gate: deliver a finished short sequence from project assets.

### M6 — Production hardening
Backups/restore drills, security review, performance, monitoring, documentation and operational runbooks. Gate: recover on a different machine and resume work.

### M7 — Client-ready platform (later)
Multi-user workspaces, access controls, collaboration, client review, quotas and billing. Do not build billing before internal production is reliable.

## Definition of done
The product is not "complete" because a homepage renders or a prompt creates a preview. Completion requires all in-scope workflows to work end-to-end; automated tests and restore tests to pass; no critical security or rights issues; documented setup/operations; and demonstrated delivery of a finished audiovisual project. Real photorealistic generation quality is separately validated against licensed model capabilities and available compute.

## Explicit non-goals for the initial operational build
- Training a competitive foundation video model from random initialization.
- Promising arbitrary photorealistic output from procedural browser graphics.
- Locking project data to a single GPU vendor or AI provider.
- Enabling paid cloud resources by default.
- Exposing an unfinished internal studio as a public client SaaS.
