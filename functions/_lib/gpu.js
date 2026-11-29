export class GpuGatewayError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

export function engineConfig(env) {
  let origin = String(env.GPU_ENGINE_URL || ""); while (origin.endsWith("/")) origin = origin.slice(0, -1);
  const token = String(env.GPU_ENGINE_TOKEN || "");
  if (!origin || !token) throw new GpuGatewayError("CINEMAFORGE GPU engine is not configured.", 503);
  let parsed;
  try { parsed = new URL(origin); } catch { throw new GpuGatewayError("GPU engine URL is invalid.", 503); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) throw new GpuGatewayError("GPU engine must use a secure HTTPS origin without a path.", 503);
  return { origin, token };
}

export function validateGpuJob(input) {
  if (!input || typeof input !== "object" || input.schema_version !== "cinemaforge.job.v1") {
    throw new GpuGatewayError("Unsupported CINEMAFORGE job schema.", 400);
  }
  const project = input.project;
  if (!project || typeof project !== "object" || Array.isArray(project)) throw new GpuGatewayError("Project details are required.", 400);
  const prompt = String(project.prompt || "").trim();
  if (!prompt || prompt.length > 30000) throw new GpuGatewayError("A production prompt of 1–30000 characters is required.", 400);
  const ratio = String(project.aspect_ratio || "16:9 Landscape");
  if (!["16:9 Landscape", "9:16 Portrait", "1:1 Square", "2.39:1 Cinematic"].includes(ratio)) {
    throw new GpuGatewayError("Unsupported aspect ratio.", 400);
  }
  const durationText = String(project.duration || "5 seconds");
  const duration = Number.parseInt(durationText, 10);
  if (!Number.isFinite(duration) || duration < 1 || duration > 120) throw new GpuGatewayError("Clip duration must be between 1 and 120 seconds.", 400);
  if (Array.isArray(project.scenes) && project.scenes.length > 100) throw new GpuGatewayError("A project may contain at most 100 scenes.", 400);
  if (!Array.isArray(input.requested_outputs) || !input.requested_outputs.includes("video/mp4")) {
    throw new GpuGatewayError("The requested output must include video/mp4.", 400);
  }
  return {
    schema_version: "cinemaforge.job.v1",
    project: {
      name: String(project.name || "Untitled project").slice(0, 120),
      prompt,
      direction: String(project.direction || "").slice(0, 5000),
      aspect_ratio: ratio,
      duration: durationText,
      scenes: Array.isArray(project.scenes) ? project.scenes.slice(0, 100) : [],
      production_plan: project.production_plan && typeof project.production_plan === "object" ? project.production_plan : null
    },
    requested_outputs: ["video/mp4"]
  };
}

export function filterGpuOutputs(outputs, allowlist) {
  const hosts = new Set(String(allowlist || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean));
  if (!Array.isArray(outputs)) return [];
  return outputs.flatMap(output => {
    if (!output || output.mime_type !== "video/mp4" || typeof output.url !== "string") return [];
    let url;
    try { url = new URL(output.url); } catch { return []; }
    if (url.protocol !== "https:" || url.username || url.password || url.port || !hosts.has(url.hostname.toLowerCase())) return [];
    return [{
      url: url.href,
      mime_type: "video/mp4",
      size_bytes: Number.isFinite(Number(output.size_bytes)) ? Number(output.size_bytes) : null,
      expires_at: typeof output.expires_at === "string" ? output.expires_at : null
    }];
  });
}

export async function callGpuEngine(env, path, options = {}) {
  const { origin, token } = engineConfig(env);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(origin + path, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        Authorization: "Bearer " + token,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new GpuGatewayError("GPU engine rejected the request (HTTP " + response.status + ").", 502);
    return payload;
  } catch (error) {
    if (error instanceof GpuGatewayError) throw error;
    throw new GpuGatewayError(error.name === "AbortError" ? "GPU engine request timed out." : "GPU engine is unavailable.", 502);
  } finally { clearTimeout(timer); }
}

export function gatewayError(error) {
  const status = Number.isInteger(error?.status) ? error.status : 502;
  return Response.json({ error: error?.message || "GPU gateway error." }, { status });
}
