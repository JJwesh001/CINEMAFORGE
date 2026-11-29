import { callGpuEngine, gatewayError, validateGpuJob } from "../../../_lib/gpu.js";

export async function onRequestPost({ request, env, data }) {
  if (!env.DB) return Response.json({ error: "GPU job database is not configured." }, { status: 503 });
  let input;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 1024 * 1024) return Response.json({ error: "Job request is too large." }, { status: 413 });
    input = JSON.parse(raw);
  } catch { return Response.json({ error: "Request body must contain valid JSON." }, { status: 400 }); }
  let job;
  try { job = validateGpuJob(input); } catch (error) { return gatewayError(error); }
  const idempotencyKey = String(request.headers.get("Idempotency-Key") || crypto.randomUUID());
  if (idempotencyKey.length > 128 || !/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
    return Response.json({ error: "Invalid idempotency key." }, { status: 400 });
  }
  try {
    const existing = await env.DB.prepare(
      "SELECT job_id, status FROM gpu_jobs WHERE user_id = ? AND idempotency_key = ?"
    ).bind(data.user.id, idempotencyKey).first();
    if (existing) return Response.json({ job_id: existing.job_id, status: existing.status, reused: true }, { status: 202 });
    const dailyLimit = Math.max(1, Math.min(1000, Number.parseInt(env.GPU_DAILY_JOB_LIMIT || "10", 10) || 10));
    const usage = await env.DB.prepare("SELECT COUNT(*) AS total FROM gpu_jobs WHERE user_id = ? AND created_at >= date('now')").bind(data.user.id).first();
    if (Number(usage?.total || 0) >= dailyLimit) return Response.json({ error: "Daily CINEMAFORGE generation limit reached." }, { status: 429 });
    const provider = await callGpuEngine(env, "/v1/jobs", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(job)
    });
    if (!provider.job_id) return Response.json({ error: "GPU engine did not return a job identifier." }, { status: 502 });
    const jobId = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO gpu_jobs (user_id, job_id, provider_job_id, idempotency_key, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
    ).bind(data.user.id, jobId, String(provider.job_id), idempotencyKey, String(provider.status || "queued")).run();
    return Response.json({ job_id: jobId, status: String(provider.status || "queued") }, { status: 202 });
  } catch (error) { return gatewayError(error); }
}
