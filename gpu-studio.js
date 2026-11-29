/* CINEMAFORGE GPU hand-off controls. Requires gpu-client.js and the existing studio form. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const status = $("cfGpuStatus"), connect = $("cfGpuCheckBtn"), generate = $("cfGpuGenerateBtn"), cancel = $("cfGpuCancelBtn");
  if (!status || !connect || !generate || !window.CFGPUClient) return;
  let activeJob = null, connected = false;
  const say = message => { status.textContent = message; };
  const setReady = ready => { connected = ready; generate.disabled = !ready; };
  const showJob = job => {
    const p = Number(job.progress);
    say(`Job ${job.job_id || activeJob}: ${job.status || "unknown"}${Number.isFinite(p) && p >= 0 ? " • " + Math.round(p * 100) + "%" : ""}${job.stage ? " • " + job.stage : ""}`);
  };
  connect.addEventListener("click", async () => {
    connect.disabled = true; setReady(false); say("Checking the CINEMAFORGE GPU engine…");
    try {
      const result = await window.CFGPUClient.health();
      if (result.status !== "ready" || result.engine?.status !== "ready") throw new Error("The gateway is reachable, but the model engine is not ready.");
      setReady(true);
      say("GPU engine ready" + (result.engine.model_id ? " • " + result.engine.model_id : "") + ". You can submit a production job.");
    } catch (error) { say("GPU engine unavailable: " + error.message); }
    finally { connect.disabled = false; }
  });
  generate.addEventListener("click", async () => {
    if (!connected || activeJob) return;
    generate.disabled = true; connect.disabled = true;
    try {
      const project = typeof readForm === "function" ? readForm() : null;
      const accepted = await window.CFGPUClient.submit(project);
      if (!accepted.job_id) throw new Error("The GPU gateway did not return a job ID.");
      activeJob = accepted.job_id; cancel.hidden = false; cancel.disabled = false;
      showJob(accepted);
      const result = await window.CFGPUClient.waitForJob(activeJob, showJob);
      const output = (result.outputs || []).find(item => item.mime_type === "video/mp4" && item.url);
      if (!output) throw new Error("The job completed but did not return a downloadable MP4 output.");
      const safeUrl = window.CFGPUClient.validateOutput(output);
      const preview = $("cfGpuPreview"), download = $("cfGpuDownload");
      preview.src = safeUrl; preview.hidden = false; preview.load();
      download.href = safeUrl; download.hidden = false;
      say("Generation complete. Preview and download are ready.");
      activeJob = null; cancel.hidden = true; setReady(true);
    } catch (error) {
      say("GPU job: " + error.message + (activeJob ? " Job ID: " + activeJob : ""));
      if (!activeJob) setReady(connected);
    } finally { connect.disabled = false; if (!activeJob) generate.disabled = !connected; }
  });
  cancel.addEventListener("click", async () => {
    if (!activeJob) return;
    cancel.disabled = true;
    try {
      const result = await window.CFGPUClient.cancel(activeJob);
      showJob(result); activeJob = null; cancel.hidden = true; setReady(connected);
    } catch (error) { say("Cancellation could not be confirmed: " + error.message); cancel.disabled = false; }
  });
  say("Not connected. GPU generation will activate when the authenticated Cloudflare gateway and rented GPU engine are deployed.");
  setReady(false); cancel.hidden = true;
})();
