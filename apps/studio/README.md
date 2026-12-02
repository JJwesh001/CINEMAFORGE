# CINEMAFORGE Production Studio

This is the integrated, browser-based production workspace under active development. It is intentionally separate from the marketing homepage and the earlier procedural renderer.

See the [CINEMAFORGE Visual Design System](../../docs/VISUAL_DESIGN_SYSTEM.md) and its [editable Canva Design Bible](https://www.canva.com/d/tyunrx8UPknga7q) for the shared visual direction.

## Run locally

From the repository root, start the included dependency-free Node server:

```bash
npm start
```

Open [http://127.0.0.1:8787/apps/studio/](http://127.0.0.1:8787/apps/studio/). The API persists project JSON under the ignored local data/projects/ folder. The server binds to 127.0.0.1 by default and does not expose itself to the network. For a static preview without the API, use `python -m http.server 8000`; the app falls back to browser local storage.

The app uses the existing root-level `knowledge-base.js` and `director-engine.js` for deterministic brief analysis. No package installation or GPU is required for the planning workspace.

## Implemented in this build

- Single production workspace with overview, story direction, shot list, cast/assets, production queue, and delivery/backup views.
- Project creation, browser-local persistence, optional local API persistence, open/delete, and JSON export/import.
- A dependency-free Node server with versioned health, model registry, and project CRUD endpoints; local JSON project storage is excluded from Git.
- Director Core integration to create a continuity bible and editable shot breakdown.
- Editable shot beats, durations, camera coverage and generation briefs; shot reordering.
- Character records for appearance, wardrobe and performance notes.
- Reference-file metadata tracking. This does not upload or permanently store the original files.
- Production request preparation and explicit blocked status when no generation provider is configured.
- Responsive layout and no external runtime dependencies.

## Honest capability boundary

This is a functioning production-planning application, not yet the completed CINEMAFORGE generation platform. The production queue currently prepares and tracks requests but deliberately does not fabricate rendered outputs. No AI video model, GPU worker, audio generation, timeline editor, media rendering service, authentication or cloud storage is connected in this build.

Project metadata is saved in the current browser's local storage and, when launched through npm start, mirrored to the local Node API in data/projects/. Export project packages regularly. Reference asset entries store file metadata only; copy the original files separately. Do not clear browser data before exporting projects.

## Next integration work

1. Add a versioned project API and durable database/storage adapter.
2. Add provider/model registry with licence and hardware capability checks.
3. Implement durable asynchronous job orchestration and a real inference adapter.
4. Add media ingest, timeline assembly, audio, render/export and restore tests.
5. Run end-to-end browser tests against the integrated workflow before calling the studio production-ready.
