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
