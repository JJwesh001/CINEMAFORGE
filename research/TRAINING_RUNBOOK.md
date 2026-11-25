# CINEMAFORGE ForgeVideo — training runbook

This is the operational path for training CINEMAFORGE's original, randomly initialized research model. It does not download third-party model weights or scrape video. A successful smoke test is not a photorealistic generator.

## 1. What must exist before training

- A folder of video clips that CINEMAFORGE owns, creators have explicitly contributed with documented consent, or licenses explicitly permit the intended ML training and commercial use.
- A completed JSONL manifest based on [manifest.example.jsonl](manifest.example.jsonl). Keep the rights agreement/source record outside the public repository; put only a non-sensitive record identifier in the manifest.
- Separate `train`, `validation`, and eventually `test` splits. Do not put near-duplicate segments from one source video across splits.
- A CUDA GPU environment for meaningful experiments. GitHub Actions and Cloudflare Pages are not model-training hosts.

## 2. Audit data and hardware first

From the repository root:

```bash
python -m pip install -r research/requirements.txt
python -m research.preflight --manifest data/manifest.jsonl --data-root data --output reports/forge-preflight.json
```

The audit reports readable clips, frame counts, dimensions, split counts, free disk and available GPU. It rejects missing files, unsafe paths and records without verified rights metadata. It cannot independently determine whether a license or consent record is legally sufficient.

## 3. Run a tiny pipeline smoke test

Use only a handful of short, rights-cleared clips. The example below is intentionally tiny and CPU/GPU dependent:

```bash
python -m research.train --manifest data/manifest.jsonl --data-root data --stage autoencoder --epochs 1 --batch-size 1 --grad-accum 1 --frames 2 --height 32 --width 32 --ae-channels 16 --precision auto --save-every 1 --output checkpoints/forge-ae-smoke.pt
python -m research.evaluate --manifest data/manifest.jsonl --data-root data --checkpoint checkpoints/forge-ae-smoke.pt --stage autoencoder --frames 2 --height 32 --width 32
```

This checks data decoding, forward/backward, checkpoint writing and held-out reconstruction metrics. It is not a useful production model.

## 4. First controlled autoencoder experiment

After the smoke test passes, use consistent dimensions divisible by 16 and increase frames/resolution only when GPU memory permits:

```bash
python -m research.train --manifest data/manifest.jsonl --data-root data --stage autoencoder --epochs 10 --batch-size 1 --grad-accum 4 --frames 8 --height 128 --width 128 --ae-channels 32 --precision auto --output checkpoints/forge-ae-v1.pt
python -m research.evaluate --manifest data/manifest.jsonl --data-root data --checkpoint checkpoints/forge-ae-v1.pt --stage autoencoder --frames 8 --height 128 --width 128
```

Do not proceed to diffusion training until reconstructions preserve recognizable content and temporal changes. The current evaluation metrics are diagnostics, not a human realism score.

## 5. Diffusion experiment (only after the autoencoder is acceptable)

```bash
python -m research.train --manifest data/manifest.jsonl --data-root data --stage diffusion --ae-checkpoint checkpoints/forge-ae-v1.pt --epochs 10 --batch-size 1 --grad-accum 8 --frames 8 --height 128 --width 128 --precision auto --activation-checkpointing --output checkpoints/forge-video-v1.pt
python -m research.evaluate --manifest data/manifest.jsonl --data-root data --checkpoint checkpoints/forge-video-v1.pt --stage diffusion --frames 8 --height 128 --width 128
```

Keep the same autoencoder channel count for both stages. Resume an interrupted run with `--resume path/to/checkpoint.pt` and the same architecture/training arguments.

## 6. Compute strategy

- First inspect the GPU with the preflight report. Never assume a free notebook runtime has a GPU, enough VRAM, persistent storage or uninterrupted availability.
- If a free notebook GPU is available, mount its persistent storage, clone this repository, place the rights-cleared dataset there, and run the commands above. Save checkpoints and logs to persistent storage frequently.
- If only CPU is available, run tests and a tiny smoke test; do not mistake this for foundation-model training.
- Do not store datasets, rights agreements or checkpoints in the public Git repository. Keep large files in private storage with access controls.
- Training must be started in the compute environment by its account holder. ChatGPT can author code, inspect logs/reports supplied here, diagnose failures and prepare revisions, but cannot silently provision GPU time or keep an external notebook running after the session.

## 7. Quality gates before calling anything a generator

1. Autoencoder reconstruction: inspect original/reconstructed clips side by side.
2. Diffusion: compare held-out conditional denoising and unconditional baselines.
3. Prompt faithfulness: test unseen prompts covering subject, action, object ownership, setting, camera and temporal order.
4. Temporal consistency: inspect identity, anatomy, object permanence and motion across every frame.
5. Human review: score blind samples for coherence, realism, prompt adherence and diversity.
6. Keep a fixed held-out test set; never tune on it.

The current model and trainer are research-stage. They do not yet implement distributed training, a production text encoder, robust perceptual/video losses, large-scale data curation, or a hosted inference service. Do not market the current checkpoints as a competitive video model.
