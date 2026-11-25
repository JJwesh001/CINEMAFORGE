const API_BASE = "https://api.minimax.io";
function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
export async function onRequestPost({ request, env }) {
  if (env.MINIMAX_GENERATION_ENABLED !== "true") {
    return json({ error: "Video generation is currently disabled. No paid request was sent to MiniMax." }, 403);
  }
  if (!env.MINIMAX_API_KEY) return json({ error: "The MiniMax API key is not configured for this deployment." }, 503);
  let input;
  try { input = await request.json(); } catch { return json({ error: "Please send a valid JSON request." }, 400); }
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  const duration = Number(input.duration);
  const resolution = input.resolution === "2K" ? "2K" : "768P";
  const ratios = new Set(["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"]);
  const ratio = ratios.has(input.ratio) ? input.ratio : "16:9";
  if (!prompt) return json({ error: "Enter a video prompt first." }, 400);
  if (prompt.length > 7000) return json({ error: "The prompt must be 7,000 characters or fewer." }, 400);
  if (!Number.isInteger(duration) || duration < 4 || duration > 15) return json({ error: "MiniMax H3 supports whole-number durations from 4 to 15 seconds." }, 400);
  let upstream;
  try {
    upstream = await fetch(API_BASE + "/v2/video_generation", {
      method: "POST",
      headers: { "Authorization": "Bearer " + env.MINIMAX_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "MiniMax-H3",
        content: [{ type: "text", text: prompt }],
        duration, resolution, ratio,
        generate_audio: input.generateAudio !== false
      })
    });
  } catch { return json({ error: "Could not reach MiniMax. Please try again later." }, 502); }
  let data = {};
  try { data = await upstream.json(); } catch {}
  if (!upstream.ok || !data.task_id) {
    const providerMessage = data.error?.message || data.message || "MiniMax did not accept the generation request.";
    return json({ error: providerMessage, providerStatus: upstream.status, requestId: data.request_id || null }, upstream.ok ? 502 : upstream.status);
  }
  return json({ taskId: data.task_id, status: "queued", requestId: data.request_id || null });
}
export async function onRequestGet({ request, env }) {
  if (!env.MINIMAX_API_KEY) return json({ error: "The MiniMax API key is not configured for this deployment." }, 503);
  const taskId = new URL(request.url).searchParams.get("task_id") || "";
  if (!/^[A-Za-z0-9_-]{6,160}$/.test(taskId)) return json({ error: "A valid task_id is required." }, 400);
  let upstream;
  try {
    upstream = await fetch(API_BASE + "/v2/query/video_generation/" + encodeURIComponent(taskId), {
      headers: { "Authorization": "Bearer " + env.MINIMAX_API_KEY }
    });
  } catch { return json({ error: "Could not check the MiniMax task. Please retry." }, 502); }
  let data = {};
  try { data = await upstream.json(); } catch {}
  if (!upstream.ok || !data.task) {
    const providerMessage = data.error?.message || data.message || "MiniMax could not return this task status.";
    return json({ error: providerMessage, providerStatus: upstream.status, requestId: data.request_id || null }, upstream.ok ? 502 : upstream.status);
  }
  const task = data.task;
  return json({
    taskId, status: task.status || "unknown",
    videoUrl: task.status === "succeeded" ? (task.content && task.content.url) || null : null,
    error: task.status === "failed" || task.status === "cancelled" ? (task.error || "The generation task did not complete.") : null
  });
}
