import { verifyAccessJwt } from "../../../_lib/auth.js";

export async function onRequest({ request, env, data, next }) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return Response.json({ error: "Authentication required." }, { status: 401 });
  try {
    data.user = await verifyAccessJwt(token, env);
  } catch (error) {
    const missing = error.message === "Access authentication is not configured.";
    return Response.json({ error: missing ? "Account authentication is not configured." : "Authentication failed." }, { status: missing ? 503 : 401 });
  }
  return next();
}
