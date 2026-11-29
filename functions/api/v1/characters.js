import { normalizeCharacter } from "../../_lib/characters.js";
import { jsonError } from "../../_lib/projects.js";

export async function onRequestGet({ env, data }) {
  if (!env.DB) return jsonError("Project database is not configured.", 503);
  const [rows, deleted] = await Promise.all([
    env.DB.prepare("SELECT character_id, payload FROM characters WHERE user_id = ? ORDER BY updated_at DESC LIMIT 200").bind(data.user.id).all(),
    env.DB.prepare("SELECT character_id FROM character_tombstones WHERE user_id = ?").bind(data.user.id).all()
  ]);
  const deletedIds = (deleted.results || []).map(row => String(row.character_id));
  const removed = new Set(deletedIds);
  const characters = (rows.results || []).filter(row => !removed.has(String(row.character_id))).map(row => {
    try { return JSON.parse(row.payload); } catch { return null; }
  }).filter(Boolean);
  return Response.json({ characters, deleted_ids: deletedIds });
}

export async function onRequestPost({ request, env, data }) {
  if (!env.DB) return jsonError("Project database is not configured.", 503);
  let input;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 64 * 1024) return jsonError("Character record is too large.", 413);
    input = JSON.parse(raw);
  } catch { return jsonError("Request body must contain valid JSON."); }
  let character;
  try { character = normalizeCharacter(input.character || input); }
  catch (error) { return jsonError(error.message); }
  await env.DB.batch([
    env.DB.prepare("INSERT INTO characters (user_id, character_id, payload, created_at, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT(user_id, character_id) DO UPDATE SET payload = excluded.payload, updated_at = CURRENT_TIMESTAMP").bind(data.user.id, character.id, JSON.stringify(character)),
    env.DB.prepare("DELETE FROM character_tombstones WHERE user_id = ? AND character_id = ?").bind(data.user.id, character.id)
  ]);
  return Response.json({ character, saved: true }, { status: 201 });
}
