import { callGpuEngine, gatewayError, GpuGatewayError } from "../../../_lib/gpu.js";

export async function onRequestGet({ env }) {
  try {
    const health = await callGpuEngine(env, "/health", { method: "GET" });
    if (health.service !== "cinemaforge-gpu" || health.api_version !== "v1") {
      throw new GpuGatewayError("The connected service is not a compatible CINEMAFORGE engine.", 503);
    }
    if (health.status !== "ready" || health.engine?.status !== "ready") {
      throw new GpuGatewayError("CINEMAFORGE GPU engine is reachable but its model is not ready.", 503);
    }
    return Response.json({
      service: "cinemaforge-gpu",
      api_version: "v1",
      status: "ready",
      engine: {
        status: "ready",
        model_id: String(health.engine.model_id || "cinemaforge-engine"),
        checkpoint: health.engine.checkpoint || null
      }
    });
  } catch (error) { return gatewayError(error); }
}
