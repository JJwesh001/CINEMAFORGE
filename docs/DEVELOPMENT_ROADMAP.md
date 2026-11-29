# CINEMAFORGE Development Roadmap

This roadmap governs implementation. A milestone is not complete because files have been added; its acceptance tests must pass.

## Workstream 0 — Protect and inventory
- Keep `main`, Cloudflare homepage and current public demo unchanged.
- Inventory existing JavaScript prototypes and research package.
- Record dependencies, deployment targets, data formats and known limitations.
- Keep all new work on feature branches and preview deployments.

## Workstream 1 — Product foundation
- Select application stack based on repository/deployment constraints.
- Establish one studio shell and navigation.
- Define versioned domain schemas and persistence.
- Implement project CRUD, scene/shot CRUD, assets and version history.
- Implement project archive/import/export with checksum validation.
- Add migrations, API docs, tests and local one-command development.

## Workstream 2 — Creative production
- Script/beat/scene/shot editing.
- Director extraction with editable, explainable suggestions.
- Character/location/prop/wardrobe bible.
- Reference-image association and continuity constraints.
- Storyboard and production readiness checks.
- Prompt packages generated per shot, retaining source prompt and user overrides.

## Workstream 3 — Model and job platform
- Model capability/licence registry.
- Provider adapter interface and mock adapter.
- Durable queue, dependency graph, retries, cancellation, progress and logs.
- Resource profiles, cost estimates and spend limits.
- Storage abstraction and independent backups.
- No real paid provider activated until mock lifecycle and safety controls pass.

## Workstream 4 — Media production
- Image/video/audio model adapters selected after licence and hardware review.
- Shot generation and multi-take management.
- Character/reference conditioning where supported by model.
- FFmpeg media probe, conform, trim, assembly, audio mix and export.
- 3D integration and optional Blender worker.
- Quality review and delivery package.

## Workstream 5 — Reliability and release
- Auth and workspace permissions.
- Monitoring, audit, operational runbooks.
- Security, privacy, dependency and model licence review.
- Backup/restore and migration drills.
- Performance and cost benchmarks.
- Release candidate and staged deployment, never overwrite the marketing site accidentally.

## Completion rule
The first complete internal studio release must support a project from brief through editable plan, assets, mock/real generation jobs, review, assembled export and restore. Real photorealistic output is validated only after a selected model is connected to suitable compute. Training a proprietary foundation model is a separate, later R&D programme, not a prerequisite for shipping the production software.
