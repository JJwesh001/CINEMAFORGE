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
- `train.py`: staged training. First train the autoencoder, then freeze it and train the text encoder and video denoiser. Includes gradient clipping, deterministic seeds and optional smoke-test step caps.
- `sample.py`: DDIM-style latent sampling and MP4 export from a trained CINEMAFORGE checkpoint.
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
python -m research.train --manifest data/manifest.jsonl --data-root data --stage autoencoder --epochs 1 --frames 8 --height 64 --width 64 --output checkpoints/forge-ae.pt
```

Train the diffusion model:

```bash
python -m research.train --manifest data/manifest.jsonl --data-root data --stage diffusion --ae-checkpoint checkpoints/forge-ae.pt --epochs 1 --frames 8 --height 64 --width 64 --output checkpoints/forge-video.pt
```

Generate a research sample:

```bash
python -m research.sample --checkpoint checkpoints/forge-video.pt --prompt "A girl in a yellow dress reads a book in a sunny park" --output outputs/forge-sample.mp4
```

For a code-path smoke test only, add `--max-steps 1` to either training command. A one-step run validates plumbing; it does not train a useful generator.

## Known boundaries

The current video autoencoder and byte-level text encoder are deliberately small research components. The byte tokenizer has no pretrained semantic knowledge; it must learn language-to-visual alignment from paired training. The model is randomly initialized. The sample command is not expected to yield realistic or prompt-faithful results until trained on a sufficiently large and diverse, rights-cleared dataset. The current training loop is a baseline, not a distributed or mixed-precision production trainer. GPU compute and substantial video data are still required.
