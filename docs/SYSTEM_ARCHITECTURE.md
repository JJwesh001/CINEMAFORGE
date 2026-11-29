# CINEMAFORGE — System Architecture

## Architecture decision
Build a modular monolith for the first operational release, with clear internal boundaries and provider adapters. This avoids premature microservices, reduces hosting cost, and keeps deployment manageable for a small team. Split workers/services only when measured load justifies it.

## Logical topology
```
Studio Web Application
  |-- Project / Script / Director / Asset Bible / Shot Board
  |-- Generation Queue / Review / Timeline / Export
  |
Application API (versioned)
  |-- Identity & Workspace boundary
  |-- Project & Asset domain
  |-- Director / Continuity domain
  |-- Model Registry & Provider Gateway
  |-- Workflow / Job Orchestrator
  |-- Media Pipeline / Export
  |-- Audit / Cost / Operations
  |
Persistence
  |-- Relational database: project metadata, jobs, versions, approvals
  |-- Object/file storage: source media, references, takes, exports
  |-- Cache: model downloads and disposable working files
  |-- Independent backups: database + object manifests + checksums
  |
Workers
  |-- CPU worker: parsing, validation, probing, FFmpeg orchestration
  |-- GPU worker: image/video/audio inference and optional training
  |-- 3D worker: Blender/headless render tasks where required
  |
Adapters
  |-- Text / image / video / speech / sound / upscale / interpolation
  |-- Local open-weight runtime
  |-- Cloud GPU execution
  |-- FFmpeg / Blender
```

## Repository boundaries
- Existing static homepage remains the marketing site.
- Existing browser prototypes are retained as reference implementations until their capabilities are migrated and tested in the integrated studio.
- New application code lives under `apps/studio`, `services/api`, and `packages/core` (or an equivalent agreed layout after dependency inventory).
- Existing `research/` remains isolated from production inference. Research checkpoints are not production model artifacts.
- Never replace or merge into the live homepage as part of an internal studio change without a dedicated review.

## Core domain entities
- Workspace: owner, members, roles, settings.
- Project: title, brief, status, format, frame rate, aspect ratio, target duration, version.
- Script: ordered acts/scenes/beats/dialogue/narration and revisions.
- Scene: location, time, mood, environment, continuity scope.
- Shot: order, duration, action, camera, lens/framing, movement, lighting, audio intent, generation status.
- Character: stable identity key, description, reference assets, wardrobe variants, approved version.
- Location / Prop / Wardrobe: canonical reusable assets and references.
- MediaAsset: immutable source/generated file metadata, storage key, checksum, rights/provenance, media probe.
- GenerationJob: task type, provider/model/version, input snapshot, parameters, dependency, status, progress, cost, logs and output assets.
- Take / Review: output variants, annotations, approval state and reviewer.
- Timeline / Export: ordered media/audio layers, render settings and delivery manifest.
- Provider / Model: capabilities, licence, VRAM/compute profile, terms checked date, endpoint and secret reference.

## API conventions
- Version prefix: `/api/v1`.
- JSON request/response schemas with validation and stable error envelope.
- UUID identifiers; UTC timestamps; explicit schema versions.
- Pagination for collections; idempotency keys for job creation.
- Long-running generation is asynchronous: create job -> poll or subscribe to events -> inspect outputs.
- Do not return credentials or raw provider secrets to the browser.
- Use signed/authorised media URLs, not public bucket paths.

## Job lifecycle
```
draft -> validated -> queued -> preparing -> running -> reviewing -> succeeded
                                      |-> retry_wait -> queued
                                      |-> cancelling -> cancelled
                                      |-> failed
```
Terminal jobs are immutable; retries create attempt records. Cancellation is best-effort and must report actual provider state. A failed provider must not destroy project assets or job input snapshots.

## Provider contract
Every adapter declares:
- stable provider and model IDs, version/revision and licence reference;
- capabilities (text-to-image, image-to-video, text-to-video, speech, etc.);
- accepted input modalities, dimensions, durations, frame rates and parameter ranges;
- estimated resource requirements and whether local GPU is required;
- submit, status, cancel, fetch-output and health operations;
- timeout/retry semantics and provider request IDs.

The orchestration layer never embeds vendor-specific assumptions into project or shot records. Model availability and licensing are checked before job submission.

## Storage contract
- Metadata DB is not a media store.
- Source/reference files and outputs are stored under stable project/asset keys.
- Working directories and GPU container disks are disposable.
- Model cache can be re-downloaded; project assets and checkpoints cannot be assumed recoverable.
- Backups are versioned and independent from the compute provider.
- Export archive contains a manifest, project JSON, asset files or references, checksums, licence/provenance metadata and app/schema version.
- Restore test must run on a separate environment before production sign-off.

## Security and operational rules
- Secrets via environment/secret manager, never committed.
- Separate development, preview and production configurations.
- Resource spend caps and explicit provider enablement.
- Validate file type, size, duration and archive paths on upload/import.
- Audit sensitive actions and provider job operations.
- Rights metadata travels with source assets and generated outputs.
- Provider outages degrade generation, not project editing or access to existing files.

## Quality gates
- Domain unit tests and API contract tests.
- Database migration tests from an empty DB and prior supported schema.
- Mock provider contract tests, including timeout/failure/cancel.
- Media integration tests using small synthetic fixtures.
- End-to-end create -> plan -> queue mock job -> review -> export -> restore.
- Backup restore test and cross-machine portability test.
- Browser accessibility, responsive UI and security checks.
