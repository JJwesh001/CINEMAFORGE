"""CINEMAFORGE optional Wan 2.2 ZeroGPU experiment.

Wan 2.2 is a separately licensed upstream model, not CINEMAFORGE-owned weights.
The Space is intentionally conservative: 2-second clips, 720p-class resolution,
24 fps, and 20 inference steps. Free ZeroGPU quotas are limited.
"""
import os
import tempfile
import threading

import gradio as gr
import spaces
import torch
from diffusers import AutoencoderKLWan, WanPipeline
from diffusers.utils import export_to_video

MODEL_ID = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
PIPE = None
PIPE_LOCK = threading.Lock()


def get_pipe():
    global PIPE
    if PIPE is None:
        with PIPE_LOCK:
            if PIPE is None:
                vae = AutoencoderKLWan.from_pretrained(
                    MODEL_ID, subfolder="vae", torch_dtype=torch.float32
                )
                pipe = WanPipeline.from_pretrained(
                    MODEL_ID, vae=vae, torch_dtype=torch.bfloat16
                )
                # CPU offload reduces peak VRAM demand on shared ZeroGPU hardware.
                pipe.enable_model_cpu_offload()
                if hasattr(pipe.vae, "enable_tiling"):
                    pipe.vae.enable_tiling()
                PIPE = pipe
    return PIPE


@spaces.GPU(duration=300)
def generate_video(prompt, orientation):
    prompt = (prompt or "").strip()
    if len(prompt) < 8:
        raise gr.Error("Please enter a more descriptive video prompt.")
    if len(prompt) > 1200:
        raise gr.Error("Please keep the prompt under 1,200 characters.")

    width, height = (704, 1280) if orientation == "Portrait" else (1280, 704)
    # 49 frames = 2 seconds at 24 fps. Short by design for the free-tier test.
    frames = 49
    pipe = get_pipe()

    try:
        with torch.inference_mode():
            result = pipe(
                prompt=prompt,
                negative_prompt=(
                    "low quality, blurry, flicker, watermark, subtitles, "
                    "distorted anatomy, extra limbs, duplicated subjects"
                ),
                height=height,
                width=width,
                num_frames=frames,
                num_inference_steps=20,
                guidance_scale=5.0,
            )
        video_frames = result.frames[0]
        handle, output_path = tempfile.mkstemp(suffix=".mp4")
        os.close(handle)
        export_to_video(video_frames, output_path, fps=24)
        return output_path
    except Exception as exc:
        raise gr.Error(
            "Wan 2.2 could not complete this request on the currently available "
            f"ZeroGPU allocation: {type(exc).__name__}: {exc}"
        ) from exc
    finally:
        if torch.cuda.is_available():
            torch.cuda.empty_cache()


with gr.Blocks(title="CINEMAFORGE • Wan 2.2 Experimental") as demo:
    gr.Markdown(
        "# CINEMAFORGE • Wan 2.2 experimental\n"
        "Short 720p-class video generation at 24 fps. "
        "Free shared GPU availability and daily quota are limited."
    )
    prompt = gr.Textbox(
        label="Video prompt",
        placeholder="A cinematic scene with a clear subject, action, setting and camera movement…",
        lines=4,
        max_lines=8,
    )
    orientation = gr.Radio(
        choices=["Landscape", "Portrait"], value="Landscape", label="Orientation"
    )
    run = gr.Button("Generate 2-second video", variant="primary")
    output = gr.Video(label="Generated video", format="mp4")
    run.click(generate_video, inputs=[prompt, orientation], outputs=output, api_name="generate_video")
    gr.Markdown(
        "Model: [Wan-AI/Wan2.2-TI2V-5B-Diffusers]"
        "(https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B-Diffusers). "
        "This is an experimental integration, not unlimited free hosting."
    )

if __name__ == "__main__":
    demo.queue(default_concurrency_limit=1).launch()
