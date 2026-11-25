# CINEMAFORGE third-party technology and licence register

This register records intended integration boundaries. It is not legal advice. Before distributing a bundled application or using generated media commercially, retain each dependency licence and notices and review exact versions, model cards, weights, codecs, fonts, textures, sound recordings and training data used.

| Component | Intended role | Upstream licence / terms | Integration boundary |
|---|---|---|---|
| CINEMAFORGE original code | Prompt director, shot planner, orchestration, UI and original renderer | Project-owned | Written independently; do not copy proprietary code or assets |
| Three.js | Browser 3D rendering | MIT | Include MIT copyright and licence notice |
| ComfyUI | Optional local AI workflow runtime | GPL-3.0 | Separate local process over HTTP; comply with GPL obligations if distributing it or a derivative |
| Wan 2.2 | Optional local video model | Apache-2.0 upstream project licence | Keep model notices and verify exact checkpoint and component terms |
| Blender | Optional 3D asset creation and rendering | GPL | Separate executable/process; comply with GPL if redistributing Blender or modifications |
| FFmpeg | Optional muxing, transcoding and post-production | LGPL-2.1+ by default; optional GPL components | Use an appropriately licensed build; inspect enabled codecs and filters before redistribution |
| Qwen2.5-0.5B | Optional prompt-planning model candidate | Apache-2.0 according to Qwen model table | Model weights are separate from runtime; record exact quantization and source |
| WebLLM | Optional in-browser language-model runtime | Apache-2.0 project | Model weights have their own licence; downloads are local browser cache |
| Ollama | Optional local model runtime candidate | MIT project | Runtime and model-weight licences must be checked separately |

## Excluded by default

- Paid APIs, metered inference, credit systems, free trials and quota-limited hosted GPU demos.
- LTX-2.x as the default model until its separate Community Licence has been reviewed against the intended business and distribution model.
- Any model, asset, music, font or dataset with unclear provenance, missing terms or non-commercial restrictions incompatible with intended use.
- Proprietary source code, private model weights, leaked checkpoints or copied competitor assets.

## Free does not mean unlimited compute

Software and model downloads may be available at no charge, but local inference still consumes RAM, GPU/CPU time, storage and electricity. No integration can make an 8 GB integrated-graphics laptop perform like a dedicated multi-GPU server.