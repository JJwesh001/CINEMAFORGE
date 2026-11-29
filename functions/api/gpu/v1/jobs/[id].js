import { callGpuEngine, filterGpuOutputs, gatewayError } from "../../../../_lib/gpu.js";

export async function onRequestGet({ env, data, params }) {
  if (!env.DB) return Response.json({ error: "GPU job database is not configured." }, { status: 503 });
  const id = String(params.id || "");
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return Response.json({ error: "Invalid job identifier." }, { status: 400 });
  try {
    const row = await env.DB.prepare(
      "SELECT provider_job_id FROM gpu_jobs WHERE user_id = ? AND job_id = ?"
    ).bind(data.user.id, id).first();
    if (!row) return Response.json({ error: "GPU job not found." }, { status: 404 });
    const provider = await callGpuEngine(env, "/v1/jobs/" + encodeURIComponent(row.provider_job_id), { method: "GET" });
    const allowed = ["queued", "validating", "running", "succeeded", "failed", "cancelled"];
    const status = allowed.includes(String(provider.status)) ? String(provider.status) : "running";
    const progress = Number(provider.progress);
    const outputs = status === "succeeded" ? filterGpuOutputs(provider.outputs, env.GPU_OUTPUT_HOSTS) : [];
    if (status === "succeeded" && (!outputs.length || !String(env.GPU_OUTPUT_HOSTS || "").trim())) {
      return Response.json({ job_id: id, status: "failed", error: "Output storage host allowlist is not configured or the output URL is not approved." });
    }
    await env.DB.prepare("UPDATE gpu_jobs SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND job_id = ?")
      .bind(status, data.user.id, id).run();
    return Response.json({
      job_id: id,
      status,
      ...(Number.isFinite(progress) ? { progress: Math.max(0, Math.min(1, progress)) } : {}),
      ...(typeof provider.stage === "string" ? { stage: provider.stage.slice(0, 120) } : {}),
      ...(typeof provider.error === "string" && status === "failed" ? { error: provider.error.slice(0, 500) } : {}),
      ...(status === "succeeded" ? { outputs } : {})
    });
  } catch (error) { return gatewayError(error); }
}

export async function onRequestPost({ env, data, params }) {
  if (!env.DB) return Response.json({ error: "GPU job database is not configured." }, { status: 503 });
  const id = String(params.id || "");
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return Response.json({ error: "Invalid job identifier." }, { status: 400 });
  try {
    const row = await env.DB.prepare(
      "SELECT provider_job_id FROM gpu_jobs WHERE user_id = ? AND job_id = ?"
    ).bind(data.user.id, id).first();
    if (!row) return Response.json({ error: "GPU job not found." }, { status: 404 });
    const provider = await callGpuEngine(env, "/v1/jobs/" + encodeURIComponent(row.provider_job_id) + "/cancel", { method: "POST" });
    const status = String(provider.status || "cancelled");
    await env.DB.prepare("UPDATE gpu_jobs SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND job_id = ?")
      .bind(status, data.user.id, id).run();
    return Response.json({ job_id: id, status });
  } catch (error) { return gatewayError(error); }
}
