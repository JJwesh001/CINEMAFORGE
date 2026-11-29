/* CINEMAFORGE GPU bridge — browser-side transport only.
 * No GPU provider, model weights, credentials, or rendering logic live in the browser.
 * The Cloudflare Worker contract is documented in GPU_INTEGRATION.md.
 */
(() => {
  "use strict";
  const API_ROOT = "/api/gpu/v1";
  const REQUEST_TIMEOUT_MS = 15000;
  const JOB_TIMEOUT_MS = 6 * 60 * 60 * 1000;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const cleanBase = value => String(value || "").trim().replace(/\/+$/, "");
  async function request(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(API_ROOT + path, {
        ...options,
        signal: controller.signal,
        credentials: "same-origin",
        headers: { "Accept": "application/json", ...(options.body ? {"Content-Type":"application/json"} : {}), ...(options.headers || {}) }
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || payload.message || `GPU service returned HTTP ${response.status}`);
      return payload;
    } finally { clearTimeout(timer); }
  }
  async function health() {
    const data = await request("/health", {method:"GET"});
    if (data.service !== "cinemaforge-gpu" || data.api_version !== "v1") {
      throw new Error("The endpoint responded, but it is not a compatible CINEMAFORGE GPU service.");
    }
    return data;
  }
  async function submit(project) {
    if (!project || !String(project.prompt || "").trim()) throw new Error("Add a production prompt before sending a GPU job.");
    return request("/jobs", {method:"POST", headers:{"Idempotency-Key":(crypto.randomUUID?crypto.randomUUID():"cf-job-"+Date.now())}, body:JSON.stringify({
      schema_version:"cinemaforge.job.v1",
      project:{
        name:String(project.name || "Untitled project"),
        prompt:String(project.prompt),
        direction:String(project.direction || ""),
        aspect_ratio:String(project.ratio || "16:9 Landscape"),
        duration:String(project.length || "5 seconds"),
        scenes:Array.isArray(project.scenes) ? project.scenes : [],
        production_plan:project.productionPlan || null
      },
      requested_outputs:["video/mp4"]
    })});
  }
  async function getJob(id) {
    if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(String(id))) throw new Error("Invalid GPU job identifier.");
    return request("/jobs/" + encodeURIComponent(id), {method:"GET"});
  }
  function validateOutput(output) {
    if (!output || output.mime_type !== "video/mp4" || typeof output.url !== "string") {
      throw new Error("The GPU service returned an unsupported output.");
    }
    let parsed;
    try { parsed = new URL(output.url); } catch { throw new Error("The GPU service returned an invalid download URL."); }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      throw new Error("The GPU service returned an unsafe download URL.");
    }
    return parsed.href;
  }
  async function cancel(id) {
    if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(String(id))) throw new Error("Invalid GPU job identifier.");
    return request("/jobs/" + encodeURIComponent(id) + "/cancel", {method:"POST"});
  }
  async function waitForJob(id, onUpdate = () => {}, options = {}) {
    const deadline = Date.now() + (options.timeoutMs || JOB_TIMEOUT_MS);
    let delay = 2000;
    while (Date.now() < deadline) {
      const job = await getJob(id);
      onUpdate(job);
      const status = String(job.status || "").toLowerCase();
      if (status === "succeeded" || status === "completed") return job;
      if (status === "failed" || status === "cancelled" || status === "canceled") {
        throw new Error(job.error || `GPU job ${status}.`);
      }
      await sleep(delay);
      delay = Math.min(10000, Math.round(delay * 1.35));
    }
    throw new Error("GPU job is still running. Its job ID is preserved; reconnect later to check it.");
  }
  window.CFGPUClient = Object.freeze({health,submit,getJob,cancel,waitForJob,validateOutput,apiRoot:API_ROOT});
})();
