import { jsonError } from "../../../_lib/projects.js";

export async function onRequest({ request, env, data, params }) {
  if (!env.DB) return jsonError("Project database is not configured.", 503);
  const id = String(params.id || "");
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return jsonError("Invalid character ID.");
  if (request.method === "GET") {
    const row = await env.DB.prepare("SELECT payload FROM characters WHERE user_id = ? AND character_id = ?").bind(data.user.id, id).first();
    if (!row) return jsonError("Character not found.", 404);
    try { return Response.json({ character: JSON.parse(row.payload) }); }
    catch { return jsonError("Stored character data is unreadable.", 500); }
  }
  if (request.method === "DELETE") {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM characters WHERE user_id = ? AND character_id = ?").bind(data.user.id, id),
      env.DB.prepare("INSERT INTO character_tombstones (user_id, character_id, deleted_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(user_id, character_id) DO UPDATE SET deleted_at = CURRENT_TIMESTAMP").bind(data.user.id, id)
    ]);
    return Response.json({ deleted: true, id });
  }
  return jsonError("Method not allowed.", 405);
}
