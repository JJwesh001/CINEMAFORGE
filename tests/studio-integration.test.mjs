import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../studio.html", import.meta.url), "utf8");

test("studio exposes all GPU hand-off controls exactly once", () => {
  const ids = ["cfGpuPanel","cfGpuCheckBtn","cfGpuGenerateBtn","cfGpuCancelBtn","cfGpuStatus","cfGpuPreview","cfGpuDownload"];
  for (const id of ids) {
    const matches = html.match(new RegExp('id="' + id + '"', "g")) || [];
    assert.equal(matches.length, 1, id + " should exist exactly once");
  }
});

test("GPU generation starts disabled and output media starts hidden", () => {
  assert.match(html, /id="cfGpuGenerateBtn" disabled/);
  assert.match(html, /id="cfGpuPreview" controls playsinline hidden/);
  assert.match(html, /id="cfGpuDownload" hidden/);
});

test("studio loads the client before its controls and keeps the existing local engine", () => {
  const client = html.indexOf('<script src="gpu-client.js" defer></script>');
  const controls = html.indexOf('<script src="gpu-studio.js" defer></script>');
  const localEngine = html.indexOf('<script src="engine.js" defer></script>');
  assert.ok(client >= 0 && controls > client);
  assert.ok(localEngine >= 0);
  assert.match(html, /id="cfGenerateBtn"/);
  assert.match(html, /id="cfAnalyseBtn"/);
});

test("GPU panel clearly distinguishes a provisioned model from the local renderer", () => {
  assert.match(html, /authenticated Cloudflare gateway/);
  assert.match(html, /local 3D renderer/);
});

test("studio exposes account sync controls and loads the offline-first sync client", () => {
  assert.match(html, /id="cfCloudSyncBtn" disabled/);
  assert.match(html, /id="cfCloudSyncStatus"/);
  assert.match(html, /Zero-cost mode: projects and characters stay on this device/);
  assert.ok(html.includes('<script src="project-sync.js" defer></script>'));
});

test("studio integrates Motion Studio and Character Continuity Library", () => {
  for (const id of ["cfCharacterLibrary","cfCharacterName","cfCharacterAppearance","cfCharacterSave","cfCharacterList","cfMotionStudio","cfMotionCanvas","cfMotionExport","cfMotionScrub"]) {
    assert.ok(html.includes('id="' + id + '"'), id + " should be present");
  }
  assert.ok(html.includes('<script src="character-library.js" defer></script>'));
  assert.ok(html.includes('<script src="motion-studio.js" defer></script>'));
});

test("Motion Studio exposes voiceover music and sound-effect mixing inputs", async () => {
  const script = await readFile(new URL("../motion-studio.js", import.meta.url), "utf8");
  for (const id of ["cfMotionVoiceover","cfMotionMusic","cfMotionSfx","cfMotionVoiceVolume","cfMotionMusicVolume","cfMotionSfxVolume","cfMotionAudioStatus"]) {
    assert.ok(html.includes('id="' + id + '"'), id + " should be present in the studio");
  }
  assert.match(script, /createMediaStreamDestination/);
  assert.match(script, /MediaRecorder/);
});

test("zero-cost static deployment uses GitHub Pages without Cloudflare secrets", async () => {
  const workflow = await readFile(new URL("../.github/workflows/deploy-github-pages.yml", import.meta.url), "utf8");
  assert.match(workflow, /actions\/upload-pages-artifact@v3/);
  assert.match(workflow, /actions\/deploy-pages@v4/);
  assert.match(workflow, /pages: write/);
  assert.match(workflow, /id-token: write/);
  assert.doesNotMatch(workflow, /CLOUDFLARE_|wrangler|cloudflare\/wrangler-action/);
  for (const file of ["index.html", "studio.html", "character-library.js", "motion-studio.js", "gpu-client.js", "gpu-studio.js", "knowledge-base.js", "prompt-brain.js", "director-engine.js", "engine.js", "three-engine.js"]) {
    assert.ok(workflow.includes(file), file + " must be included in the published static site");
  }
});
