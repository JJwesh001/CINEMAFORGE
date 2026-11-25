# CINEMAFORGE local setup on Windows

## What works without installing a video model

Open the CINEMAFORGE preview in Chrome or Edge. The 3D Studio runs in the browser and uses the computer's graphics hardware. It can export WebM video at the selected aspect ratio with a 1080p target. Complex scenes and long clips take longer to render.

The optional prompt brain downloads a small WebLLM model on first use and requires WebGPU. It is not a hosted AI service; inference runs in the browser after the model is downloaded.

## Local AI video mode

Local AI mode requires a local ComfyUI installation, a compatible video model and an API-format workflow. These are not included in the website because video-model weights are large and have separate licences.

1. Install ComfyUI from its official instructions: https://github.com/Comfy-Org/ComfyUI
2. Install a video model and its required custom nodes using the model's official documentation. Keep model licences and notices.
3. Start ComfyUI on its default local address, http://127.0.0.1:8188.
4. Export the workflow using ComfyUI's API format.
5. Double-click `local-forge-bridge\\start-bridge.bat` in this repository.
6. In CINEMAFORGE's Local AI Studio, check the local connection, load the API workflow JSON, and generate.

The bridge uses only Python's standard library. No API key, cloud account, paid inference or usage credits are involved.

## Hardware note for this computer

The known Dell Inspiron 7415 configuration has 8 GB system RAM and integrated AMD Radeon graphics. It is suitable for developing the app and rendering modest procedural 3D scenes, but it is not a realistic host for modern high-quality video diffusion models such as the multi-billion-parameter Wan family. Do not download several-gigabyte video checkpoints onto this laptop expecting smooth 1080p AI video generation.

Use Local AI Studio on a stronger computer you control if one becomes available. CINEMAFORGE does not silently fall back to paid or quota-limited cloud services.

## Security

The bridge binds to 127.0.0.1 only. Its browser origin allow-list includes the official CINEMAFORGE preview and production Pages domains. Do not expose the bridge or ComfyUI port to the public internet.
