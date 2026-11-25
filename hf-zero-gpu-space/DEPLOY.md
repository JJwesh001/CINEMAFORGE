# Deploying the experimental Space

1. Create a Hugging Face account if you do not already have one.
2. Create a **new public Space** using the Gradio SDK and ZeroGPU hardware.
3. Upload the files in this folder to the Space root: `README.md`, `app.py`, and `requirements.txt`.
4. Wait for the Space to build and load the model. The first run downloads several GB of weights and may take time.
5. Copy the Space's public URL, for example `https://your-name-cinemaforge-wan.hf.space`.
6. In CINEMAFORGE's Wan 2.2 panel, paste that URL and connect.

Do not paste an access token into CINEMAFORGE or into chat. This integration is designed for a public, no-token Space. The Space is optional and does not affect the existing 3D or local AI modes.
