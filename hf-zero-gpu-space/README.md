---
title: CINEMAFORGE Wan 2.2 Experimental
emoji: 🎬
colorFrom: yellow
colorTo: purple
sdk: gradio
sdk_version: 5.33.0
python_version: 3.10
app_file: app.py
suggested_hardware: zero
---

# CINEMAFORGE Wan 2.2 experimental backend

Experimental Gradio Space using the separately licensed Wan 2.2 TI2V-5B Diffusers checkpoint. Output is 1280×704 (landscape) or 704×1280 (portrait), 24 fps. This is a third-party open model integrated as an optional backend; it is not CINEMAFORGE's own trained model.

## Limits and honest expectations

- ZeroGPU free accounts have a small daily GPU allowance and queue availability is not guaranteed.
- The model is large. Loading and generating may exceed free GPU time; a failed/queued request does not mean the CINEMAFORGE studio is broken.
- The first build deliberately limits output to a short 2-second clip and 20 denoising steps to test feasibility.
- Do not use this as a production SLA or promise unlimited free generation.
- No token is needed for a public Space. Keep the Space public if you want the browser studio to call it without exposing credentials.

## Deploy

Create a new Hugging Face Space with Gradio SDK and ZeroGPU hardware, then upload the contents of this folder to the Space root. The Space must be public for the no-token browser connection. The app downloads the model from the official Wan-AI repository on first run.

## Model

Wan-AI/Wan2.2-TI2V-5B-Diffusers. See its model card and licence before commercial use:
https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B-Diffusers
