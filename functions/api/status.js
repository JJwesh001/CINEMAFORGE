export async function onRequestGet({ env }) {
  const configured = Boolean(env.MINIMAX_API_KEY);
  const enabled = env.MINIMAX_GENERATION_ENABLED === "true";
  return Response.json({
    provider: "MiniMax H3",
    configured,
    enabled,
    message: configured
      ? (enabled ? "API key is present and generation is enabled." : "API key is present. Generation remains safely disabled until explicitly enabled.")
      : "MINIMAX_API_KEY is not available to this deployment."
  }, { headers: { "Cache-Control": "no-store" } });
}
