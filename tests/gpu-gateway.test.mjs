import test from "node:test";
import assert from "node:assert/strict";
import { engineConfig, validateGpuJob, filterGpuOutputs } from "../functions/_lib/gpu.js";

test("GPU engine configuration requires HTTPS and a server-side token", () => {
  assert.throws(() => engineConfig({}), /not configured/);
  assert.throws(() => engineConfig({GPU_ENGINE_URL:"http://gpu.example",GPU_ENGINE_TOKEN:"secret"}), /HTTPS/);\n  assert.throws(() => engineConfig({GPU_ENGINE_URL:"https://gpu.example/path",GPU_ENGINE_TOKEN:"secret"}), /without a path/);
  assert.equal(engineConfig({GPU_ENGINE_URL:"https://gpu.example/",GPU_ENGINE_TOKEN:"secret"}).origin,"https://gpu.example");
});

test("GPU job schema validates prompt, ratio, duration and MP4 output", () => {
  const valid = validateGpuJob({schema_version:"cinemaforge.job.v1",project:{prompt:"A cinematic shot",duration:"10 seconds",aspect_ratio:"16:9 Landscape"},requested_outputs:["video/mp4"]});
  assert.equal(valid.project.prompt,"A cinematic shot");
  assert.throws(()=>validateGpuJob({schema_version:"wrong",project:{prompt:"x"},requested_outputs:["video/mp4"]}),/schema/);
  assert.throws(()=>validateGpuJob({schema_version:"cinemaforge.job.v1",project:{prompt:"x",duration:"200 seconds"},requested_outputs:["video/mp4"]}),/between 1 and 120/);
});

test("GPU output allowlist rejects untrusted hosts and unsafe URLs", () => {
  const result=filterGpuOutputs([
    {mime_type:"video/mp4",url:"https://media.example.test/a.mp4"},
    {mime_type:"video/mp4",url:"https://evil.example.test/a.mp4"},
    {mime_type:"video/mp4",url:"http://media.example.test/a.mp4"},
    {mime_type:"text/html",url:"https://media.example.test/a.html"}
  ],"media.example.test");
  assert.equal(result.length,1);
  assert.equal(result[0].url,"https://media.example.test/a.mp4");
});
