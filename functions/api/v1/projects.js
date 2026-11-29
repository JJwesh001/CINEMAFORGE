import { MAX_PROJECT_BYTES, normalizeProject, jsonError } from "../../_lib/projects.js";

export async function onRequestGet({ env, data }) {
  if (!env.DB) return jsonError("Project database is not configured.", 503);
  const [result, deleted] = await Promise.all([
    env.DB.prepare(
      "SELECT project_id, payload, created_at, updated_at FROM projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100"
    ).bind(data.user.id).all(),
    env.DB.prepare(
      "SELECT project_id FROM project_tombstones WHERE user_id = ?"
    ).bind(data.user.id).all()
  ]);
  const deletedIds = (deleted.results || []).map(row => String(row.project_id));
  const removed = new Set(deletedIds);
  const projects = (result.results || []).filter(row => !removed.has(String(row.project_id))).map(row => {
    try { return JSON.parse(row.payload); } catch { return null; }
  }).filter(Boolean);
  return Response.json({ projects, deleted_ids: deletedIds });
}

export async function onRequestPost({ request, env, data }) {
  if (!env.DB) return jsonError("Project database is not configured.", 503);
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_PROJECT_BYTES) return jsonError("Project payload is too large.", 413);
  let input;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_PROJECT_BYTES) return jsonError("Project payload is too large.", 413);
    input = JSON.parse(raw);
  } catch { return jsonError("Request body must contain valid JSON."); }
  let project;
  try { project = normalizeProject(input.project || input); }
  catch (error) { return jsonError(error.message); }
  const payload = JSON.stringify(project);
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO projects (user_id, project_id, payload, created_at, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT(user_id, project_id) DO UPDATE SET payload = excluded.payload, updated_at = CURRENT_TIMESTAMP"
    ).bind(data.user.id, project.id, payload),
    env.DB.prepare(
      "DELETE FROM project_tombstones WHERE user_id = ? AND project_id = ?"
    ).bind(data.user.id, project.id)
  ]);
  return Response.json({ project, saved: true }, { status: 201 });
}
