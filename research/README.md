# CINEMAFORGE ForgeVideo research plan

## Ownership principle

ForgeVideo is an original CINEMAFORGE implementation. We may study publicly published scientific principles, but we do not copy proprietary source code, model weights, private APIs, datasets, or protected assets. All training data must have documented rights for machine-learning use.

## Current implementation

- `forge_video_model.py` defines a randomly initialized spatiotemporal diffusion-transformer denoiser.
- It uses 3D latent patch embedding, per-frame spatial attention, across-frame temporal attention, text cross-attention, timestep conditioning, and an epsilon-prediction training objective.
- This is an architecture prototype only. It is not a pretrained model and cannot generate meaningful or realistic videos yet.
- The current web studio does not run this PyTorch model. It needs a separate GPU training/inference service and an encoder/decoder plus text encoder.

## Original system design

1. **Prompt understanding** — retain and expand the CINEMAFORGE knowledge graph so subjects, attributes, props, actions, spatial relations, time ordering, camera and style are explicit.
2. **Shot compiler** — translate the knowledge graph into a structured scene timeline and conditioning package. Keep subject identity and prop ownership explicit.
3. **Video representation** — develop a compact spatiotemporal latent representation and an encoder/decoder trained on licensed footage.
4. **ForgeVideo denoiser** — train the original transformer in `forge_video_model.py` to denoise sequences of video latents conditioned on text and scene controls.
5. **Temporal consistency** — add identity/reference conditioning, motion objectives, and multi-shot memory only after baseline training is stable.
6. **Evaluation** — test prompt adherence, subject/prop relationships, temporal consistency, motion plausibility, image quality, diversity and human preference on a held-out licensed set.
7. **Inference service** — package model weights and a queue-based GPU service; keep Cloudflare Pages as the front-end, not the GPU runtime.

## Training data policy

- Use footage created by CINEMAFORGE, explicitly contributed by consenting creators, or datasets whose terms clearly permit the intended machine-learning training and commercial use.
- Store source, creator, license, consent/rights evidence, caption, duration, resolution, and split in a dataset manifest.
- Exclude scraped videos with unclear rights, private footage, and material with restrictions incompatible with the intended product.
- Do not assume that public availability means training permission.

## Practical constraints

A useful video generator requires a trained video encoder/decoder, a capable text encoder, large quantities of licensed captioned video, extensive GPU training, evaluation, and inference hosting. Published research documents high GPU memory demands even for inference: for example, a 121-frame benchmark reported 17.75 GB for LTX-Video, 36.51 GB for CogVideoX 5B, and 60.09 GB for HunyuanVideo under its stated setup. These are reference measurements, not requirements for this smaller untrained prototype.

Training a competitive photorealistic foundation model from random initialization is not realistic on a free browser host or Cloudflare Pages. We can still own the architecture, prompt compiler, dataset pipeline, training code, evaluation suite and product experience, then train progressively as lawful compute and data become available.

## Public research informing design (principles, not copied implementations)

- Lu et al., ICLR 2024, *Video Diffusion Transformers via Mask Modeling*: spatial/temporal attention and flexible conditioning. https://mlanthology.org/iclr/2024/lu2024iclr-vdt/
- Hayawi & Shahriar, 2026, *Generative AI for Text-to-Video Generation: Recent Advances and Future Directions*: review of model architectures, training paradigms, datasets and evaluation. https://www.mdpi.com/2673-6470/6/1/23
- Hugging Face Diffusers, *State of Open Video Generation Models*: overview of video model components and hardware limitations. https://huggingface.co/blog/video_gen

## Immediate next engineering milestones

1. Add unit tests for tensor shapes, gradients, timestep conditioning and short video batches.
2. Build a strict dataset manifest validator and video preprocessing pipeline.
3. Implement a small licensed-data overfit experiment to validate that the model can learn a tiny controlled motion dataset. This is a research smoke test, not a quality claim.
4. Add a learned video autoencoder and text encoder interface.
5. Only after these work, scale training and connect a GPU inference endpoint to the studio.

## Implemented research modules

- `forge_components.py`: original 3D convolutional video autoencoder and UTF-8 byte-level Transformer text encoder, both randomly initialized.
- `forge_dataset.py`: JSONL manifest validation and local video frame sampling. Every record must identify its creator, source/rights record, rights basis and verified permission; paths are constrained to the selected data root.
- `train.py`: staged training with automatic mixed precision, gradient accumulation, clipping, EMA denoiser weights, activation checkpointing, optional `torch.compile`, atomic checkpoints and resume support.
- `sample.py`: DDIM-style latent sampling and MP4 export from a trained CINEMAFORGE checkpoint.
- `evaluate.py`: held-out validation metrics for autoencoder reconstruction and diffusion denoising.
- `tests/test_forge.py`: model shape/gradient tests, tokenizer tests and manifest-rights/path validation tests.
- `.github/workflows/test-forgevideo.yml`: CPU CI syntax and unit-test workflow on research changes.

## Setup and commands

Install from the repository root:

```bash
python -m pip install -r research/requirements.txt
python -m pytest -q research/tests
```

Create `data/manifest.jsonl` using the schema in `manifest.example.jsonl`, and place rights-cleared videos under `data/videos/`. The example manifest is a template only; it does not grant rights to any footage.

Train the autoencoder:

```bash
python -m research.train --manifest data/manifest.jsonl --data-root data --stage autoencoder --epochs 10 --batch-size 2 --grad-accum 4 --frames 8 --height 128 --width 128 --precision auto --output checkpoints/forge-ae.pt
```

Train the diffusion model:

```bash
python -m research.train --manifest data/manifest.jsonl --data-root data --stage diffusion --ae-checkpoint checkpoints/forge-ae.pt --epochs 10 --batch-size 1 --grad-accum 8 --frames 8 --height 128 --width 128 --precision auto --activation-checkpointing --output checkpoints/forge-video.pt
```

Evaluate an autoencoder checkpoint against records marked `validation` in the manifest:

```bash
python -m research.evaluate --manifest data/manifest.jsonl --data-root data --checkpoint checkpoints/forge-ae.pt --stage autoencoder --frames 8 --height 128 --width 128
```

Evaluate the conditional denoiser:

```bash
python -m research.evaluate --manifest data/manifest.jsonl --data-root data --checkpoint checkpoints/forge-video.pt --stage diffusion --frames 8 --height 128 --width 128
```

Generate a research sample:

```bash
python -m research.sample --checkpoint checkpoints/forge-video.pt --prompt "A girl in a yellow dress reads a book in a sunny park" --output outputs/forge-sample.mp4
```

For a short code-path smoke test, use a tiny rights-cleared dataset and `--epochs 1 --batch-size 1 --frames 2 --height 32 --width 32 --save-every 1`. A smoke test validates plumbing; it does not train a useful generator. To resume, pass `--resume checkpoints/forge-video.pt` (or the autoencoder checkpoint for that stage). Use the same architecture arguments as the saved checkpoint.

## Known boundaries

The current video autoencoder and byte-level text encoder are deliberately small research components. The byte tokenizer has no pretrained semantic knowledge; it must learn language-to-visual alignment from paired training. The model is randomly initialized. The sample command is not expected to yield realistic or prompt-faithful results until trained on a sufficiently large and diverse, rights-cleared dataset. The trainer includes mixed precision, accumulation, EMA, activation checkpointing, optional compilation and resumable checkpoints, but it is still a single-process research trainer rather than a distributed production training platform. GPU compute and substantial video data are still required.


## Product differentiation: Director Core

The browser studio now includes `director-engine.js`, an original prompt-to-production compiler. It creates an editable continuity brief and shot sequence from the permanent knowledge library, then saves that plan with the project. The goal is to make CINEMAFORGE a director-led production system: continuity, action/prop relationships, shot ordering and repeatable revisions are first-class data, not just hidden prompt text.

The current renderer remains procedural. The detailed Three.js character rig is routed only for the specific park-reading visual it was authored for; other prompts are routed to the broader procedural renderer instead of silently receiving the wrong park scene. The production plan is not proof that every planned visual is currently renderable.

## Training checkpoint compatibility

The trainer writes a versioned resumable checkpoint containing model state, optimizer state, precision-scaler state, RNG state, training arguments and optional EMA weights. `sample.py` can load this format and prefers EMA denoiser weights when present. For diffusion training, the autoencoder checkpoint must have been produced with the same `--ae-channels` setting.

The Director Core exposes editable shot descriptions, durations and camera framing, and exports the complete production plan as JSON. The studio can store this plan with the local project. The local renderers remain preview renderers; shot-by-shot GPU generation is a later inference-service integration milestone.


## Training preflight (before renting a GPU)

Run the rights-aware preflight before starting a paid training job:

```bash
python -m research.preflight --manifest data/manifest.jsonl --data-root data --json
```

The preflight checks that every manifest record has verified training rights, that source files exist inside the selected data root, and that both `train` and `validation` splits are populated. It reports detected CUDA GPUs and VRAM. It does not rent compute, download footage, or start training.

Only proceed when the dataset is rights-cleared, train/validation records are present, and GPU memory has been checked against the selected training configuration. Keep the validation split separate from training data.
