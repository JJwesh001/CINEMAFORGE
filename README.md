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


## 3D production renderer (preview)

`three-engine.js` is an original procedural Three.js renderer. It consumes the structured production specification from `production-core.js`, builds supported 3D environments and multiple supported subject types, animates basic actions and simple props, applies camera movement and lighting, and records WebM video locally. It supports landscape, portrait, square and cinematic-wide output. `audio-engine.js` can add a generated ambient audio bed using the Web Audio API.

This is a functioning procedural production path, not a trained photorealistic text-to-video model. Some prompts, anatomy, interactions, physics and camera instructions are still approximated; production-quality rigged characters, detailed lip sync, rich asset coverage and learned video synthesis remain future milestones. The optional local language model improves prompt interpretation only.

Three.js is loaded from jsDelivr at a pinned version (0.180.0); it is a graphics library, not a third-party video-generation service. The renderer uses WebGL for broad browser compatibility.
 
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


## Integrated production pipeline (engine-preview)

The preview branch now includes an original production orchestration layer in `production-core.js`. It compiles the prompt and authored knowledge plan into a structured production specification containing subjects, actions, props, scene, camera, lighting, weather, continuity notes, and timed story beats. The optional local language model can contribute interpretation when the user explicitly loads it.

The Three.js renderer consumes that specification and creates procedural 3D environments, multiple supported subjects, basic subject motion, simple prop interactions, camera movement, lighting and recorded WebM output. It supports landscape, portrait, square and cinematic-wide output layouts. This remains a procedural renderer: it does not yet have artist-authored rigged character assets, robust physical simulation, production-grade lip sync, or learned photorealistic video synthesis. The original ForgeVideo research model is separate and remains untrained until rights-cleared training data and suitable compute are available.

 
The preview also includes `audio-engine.js`, which synthesizes a simple optional ambient sound bed locally with the Web Audio API (wind-like noise, low environmental tone, and weather/scene-dependent filtering). It is not a licensed sound library or voiceover system. Users can disable ambience in the studio.


## Integrated local production modes

CINEMAFORGE now has two coordinated production paths:

- **3D Studio:** the browser-side Three.js renderer uses the shared production specification, deterministic environment generation, shot-timed camera framing and WebM recording. 1080p is the target output size; performance depends on the local GPU/CPU and scene complexity.
- **Local AI Studio:** loads a ComfyUI API-format workflow, injects the current user prompt into detected positive text-encoder nodes, submits it to a ComfyUI instance on the user's own computer, polls for completion and retrieves the generated output through the local bridge.

The two modes share the prompt and production-planning layer. They do not share a video model: 3D Studio is procedural rendering; Local AI Studio runs whichever compatible model the user has installed locally.

## Preview deployment

The `engine-preview` branch is configured to deploy to the Cloudflare Pages preview branch automatically after pushes. This does not merge application code into `main` or change the production branch.

## Local bridge setup

See [LOCAL_SETUP_WINDOWS.md](LOCAL_SETUP_WINDOWS.md) for Windows instructions. The bridge uses Python's standard library and binds only to loopback. ComfyUI and model weights are separate local installations.


## Free-compute policy

CINEMAFORGE does not depend on paid APIs, trials, prepaid credits, or account upgrades for its core workflow. Hosted GPU experiments are excluded unless official terms verify durable no-cost access for the intended workload. Free notebook GPUs may be used for research experiments, but are not treated as production inference servers because availability and session duration are limited. The supported baseline remains the original browser-based procedural renderer and optional user-owned local inference through ComfyUI.



## CINEMAFORGE Production Agent

The preview now includes `production-agent.js`, an original browser-side workflow orchestrator. From the Production Agent panel it can:
1. Read the project brief and target duration.
2. Compile the continuity bible with the Director Core.
3. Prepare a timed production specification with Production Core (and optionally use the locally loaded prompt brain).
4. Invoke the existing native CINEMAFORGE renderer.
5. Monitor the renderer and verify that a downloadable video is available.

The agent is an orchestration layer over the existing browser tools, not a trained autonomous foundation model. Its output verification confirms that a video file was produced; visual quality and story continuity still require human review. The native 3D renderer is procedural. The optional Local AI Studio remains a separate user-owned ComfyUI workflow.
