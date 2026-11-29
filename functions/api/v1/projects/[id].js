import { jsonError } from "../../../_lib/projects.js";

export async function onRequest({ request, env, data, params }) {
  if (!env.DB) return jsonError("Project database is not configured.", 503);
  const id = String(params.id || "");
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return jsonError("Invalid project ID.");
  if (request.method === "GET") {
    const row = await env.DB.prepare(
      "SELECT payload FROM projects WHERE user_id = ? AND project_id = ?"
    ).bind(data.user.id, id).first();
    if (!row) return jsonError("Project not found.", 404);
    try { return Response.json({ project: JSON.parse(row.payload) }); }
    catch { return jsonError("Stored project data is unreadable.", 500); }
  }
  if (request.method === "DELETE") {
    const result = await env.DB.prepare(
      "DELETE FROM projects WHERE user_id = ? AND project_id = ?"
    ).bind(data.user.id, id).run();
    if (!result.meta?.changes) return jsonError("Project not found.", 404);
    return Response.json({ deleted: true, id });
  }
  return jsonError("Method not allowed.", 405);
}
