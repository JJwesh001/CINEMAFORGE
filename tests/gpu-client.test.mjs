import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../gpu-client.js", import.meta.url), "utf8");
async function loadClient(fetchImpl) {
  const window = {};
  vm.runInNewContext(source, {
    window, fetch: fetchImpl, AbortController, setTimeout, clearTimeout, crypto: { randomUUID: () => "test-idempotency-1234" },
    encodeURIComponent, URL, Date, Promise, Error, String, Number, Math
  });
  return window.CFGPUClient;
}
const json = (body, status=200) => new Response(JSON.stringify(body), {
  status, headers: {"Content-Type":"application/json"}
});

test("health accepts only the CINEMAFORGE v1 service", async () => {
  const client = await loadClient(async () => json({
    service:"cinemaforge-gpu", api_version:"v1", status:"ready",
    engine:{status:"ready", model_id:"forge-video"}
  }));
  const result = await client.health();
  assert.equal(result.engine.model_id, "forge-video");
});

test("health rejects an unrelated endpoint", async () => {
  const client = await loadClient(async () => json({service:"other",api_version:"v1"}));
  await assert.rejects(client.health, /not a compatible CINEMAFORGE GPU service/);
});

test("submit validates prompt before making a network request", async () => {
  let called = false;
  const client = await loadClient(async () => { called = true; return json({job_id:"job-1"}); });
  await assert.rejects(client.submit({prompt:"  "}), /production prompt/);
  assert.equal(called, false);
});

test("submit sends a versioned project and requests MP4", async () => {
  let captured;
  const client = await loadClient(async (url, options) => {
    captured = {url, options};
    return json({job_id:"job-1",status:"queued"}, 202);
  });
  const accepted = await client.submit({
    name:"Test",prompt:"A cinematic test",direction:"Warm light",
    ratio:"16:9 Landscape",length:"5 seconds",scenes:[],productionPlan:{shots:[]}
  });
  assert.equal(accepted.job_id, "job-1");
  assert.equal(captured.url, "/api/gpu/v1/jobs");
  assert.match(captured.options.headers["Idempotency-Key"], /^([A-Za-z0-9_-]{8,}|cf-job-\\d+)$/);
  const body = JSON.parse(captured.options.body);
  assert.equal(body.schema_version, "cinemaforge.job.v1");
  assert.deepEqual(body.requested_outputs, ["video/mp4"]);
  assert.equal(body.project.production_plan.shots.length, 0);
});

test("job identifiers are validated before requests", async () => {
  let called = false;
  const client = await loadClient(async () => { called = true; return json({}); });
  await assert.rejects(client.getJob("../other-user-job"), /Invalid GPU job identifier/);
  assert.equal(called, false);
});

test("generated MP4 output accepts HTTPS signed URLs", async () => {
  const client = await loadClient(async () => json({}));
  assert.equal(
    client.validateOutput({mime_type:"video/mp4",url:"https://storage.example.test/file.mp4?signature=abc"}),
    "https://storage.example.test/file.mp4?signature=abc"
  );
});

test("generated output rejects non-HTTPS URLs and unexpected media", async () => {
  const client = await loadClient(async () => json({}));
  assert.throws(() => client.validateOutput({mime_type:"video/mp4",url:"http://storage.example.test/file.mp4"}), /unsafe download URL/);
  assert.throws(() => client.validateOutput({mime_type:"text/html",url:"https://storage.example.test/file.html"}), /unsupported output/);
  assert.throws(() => client.validateOutput({mime_type:"video/mp4",url:"javascript:alert(1)"}), /unsafe download URL/);
});
