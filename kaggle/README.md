# CINEMAFORGE free GPU lab (Kaggle)

This is the first free hosted-GPU execution route we are preparing for CINEMAFORGE.

## What it is
- An on-demand Kaggle notebook using a free GPU accelerator when Kaggle makes one available.
- Runs a short 480p text-to-video test with the public Wan 2.1 1.3B Diffusers checkpoint.
- No paid inference API, payment token, or Hugging Face access token is configured.
- It is not a continuously hosted API. Kaggle controls GPU availability, queues, weekly quotas, and notebook session lifetime.

## Start
1. Create/sign in to a Kaggle account: https://www.kaggle.com/
2. Open **Code** and choose **New Notebook**.
3. In Notebook options, choose **GPU** as the accelerator. If the GPU option is unavailable, account verification or availability restrictions may apply.
4. Download `cinemaforge_free_gpu_video_lab.ipynb` from this folder in the CINEMAFORGE GitHub preview branch, then import/upload it into Kaggle.
5. Run the cells from top to bottom. Edit `PROMPT` in the generation cell to change the scene.
6. Download `/kaggle/working/cinemaforge_test.mp4` from the notebook output/files panel before the session ends.

## Hardware and output expectations
The notebook is configured for a P100-class 16 GB GPU using float16 and CPU offload. Wan's 1.3B model documentation specifies 480p as the recommended resolution and reports about 8.19 GB VRAM for the model; Diffusers' pipeline example lists an 11 GB VRAM requirement. Actual peak memory and run time vary. If the assigned GPU is smaller or memory is insufficient, the run may fail; this is an experiment, not a guarantee.

## Ownership and licenses
CINEMAFORGE owns this notebook, prompt orchestration and integration code. The Wan model weights and Diffusers library are separate third-party components under their respective licenses and terms. This is not CINEMAFORGE's own trained video foundation model and does not imply an affiliation with Wan/Alibaba or Kaggle. Review model terms before commercial use.

## Why Kaggle
Kaggle provides a free GPU notebook environment, but GPU access is quota-limited and may be queued or unavailable. It is suitable for on-demand research and generation experiments, not a permanent public inference endpoint.
