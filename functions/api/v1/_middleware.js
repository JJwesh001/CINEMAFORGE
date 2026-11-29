import { verifyAccessJwt } from "../../_lib/auth.js";

export async function onRequest({ request, env, data, next }) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return Response.json({ error: "Authentication required." }, { status: 401 });
  try {
    data.user = await verifyAccessJwt(token, env);
  } catch (error) {
    const message = error.message === "Access authentication is not configured."
      ? "Account authentication is not configured."
      : "Authentication failed.";
    const status = message.includes("not configured") ? 503 : 401;
    return Response.json({ error: message }, { status });
  }
  return next();
}
