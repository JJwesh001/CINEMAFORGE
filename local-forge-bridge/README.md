# CINEMAFORGE Local Forge Bridge

A no-subscription, no-credit, self-hosted execution path for AI video generation.

## What it does

- Connects the CINEMAFORGE web application to a ComfyUI process running on the same computer.
- Uses Python's standard library only; the bridge has no pip dependencies.
- Submits ComfyUI API-format workflows, automatically inserts the user prompt into detected positive text-encoder nodes, checks job history and retrieves generated output.
- Preserves negative prompt fields and the original loaded workflow.
- Restricts browser access to the official CINEMAFORGE preview and production origins by default; extra origins can be set with FORGE_ALLOWED_ORIGINS.
- Does not call paid APIs, cloud inference services or quota-limited demos.

## The honest cost boundary

The software is free. Video inference still requires storage, memory, electricity and capable compute. If no suitable computer is available, an always-on remote GPU is generally not free. This setup deliberately does not switch to a paid or credit-based provider.

## Stack

1. CINEMAFORGE: our own prompt interpreter, director, continuity planning, project management and interface.
2. ComfyUI: local workflow runtime. It is a separate GPL-3.0 process; review its obligations before redistributing a combined product.
3. Wan 2.2: optional open video model. Its upstream repository states Apache-2.0 for the project and models; verify all component/model-card terms before commercial use.
4. Blender: optional free/open-source 3D asset creation and scene production.
5. FFmpeg: optional media conversion and post-production; review the licence/build configuration of any binary distributed.
6. Existing CINEMAFORGE browser renderer: no-download procedural fallback, not learned photorealistic video.

Official projects:
- ComfyUI: https://github.com/Comfy-Org/ComfyUI
- Wan 2.2: https://github.com/Wan-Video/Wan2.2
- Blender: https://www.blender.org/
- FFmpeg: https://ffmpeg.org/

## Local setup

1. Install ComfyUI on a computer you control, following its official local installation instructions. Do not use Comfy Cloud.
2. Start ComfyUI. Its default local address is http://127.0.0.1:8188.
3. Install a compatible video model and workflow locally. Wan 2.2 TI2V-5B is one possible starting point, but not every computer can run it.
4. Export the ComfyUI workflow in API format and keep the JSON file on your computer.
5. Start the bridge with Python 3.10+:

    python local-forge-bridge/server.py

6. Check readiness at http://127.0.0.1:8765/health. A successful response reports ok=true and comfyui=connected.

## API

- GET /health — local ComfyUI readiness and queue counts.
- POST /prompt — JSON body: {"workflow": { ...ComfyUI API-format workflow... }}.
- GET /history/{prompt_id} — job history.
- GET /output?filename=...&subfolder=...&type=output — retrieves a validated output file.

## Security

- The bridge binds only to 127.0.0.1 and must not be exposed publicly.
- Browser origins are allow-listed by default to the CINEMAFORGE preview and production domains. Set FORGE_ALLOWED_ORIGINS only to exact origins you control; do not use a wildcard.
- Do not submit private media to third-party hosted endpoints in this self-hosted setup.

## Current integration status

The browser UI can load an API-format workflow, map the user prompt into positive text-encoder nodes, submit the job, poll for output and retrieve the generated file. Users still need to install ComfyUI, model weights and a compatible video workflow locally. A healthy bridge proves connectivity, not that a video model is installed or ready.
