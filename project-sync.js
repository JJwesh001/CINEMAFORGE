/* Account-backed project and character sync. Local content remains usable offline. */
(() => {
  "use strict";
  const STORE = "cinemaforge_projects_v03";
  const DELETED = "cinemaforge_deleted_project_ids_v1";
  const CHARACTERS = "cf_character_library_v1";
  const DELETED_CHARACTERS = "cf_character_deleted_ids_v1";
  const $ = id => document.getElementById(id);
  const button = $("cfCloudSyncBtn"), status = $("cfCloudSyncStatus");
  if (!button || !status) return;
  const say = message => { status.textContent = message; };
  const readArray = key => { try { const value=JSON.parse(localStorage.getItem(key)||"[]"); return Array.isArray(value)?value:[]; } catch { return []; } };
  const writeArray = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const request = async (path, options = {}) => {
    const response = await fetch(path, {
      ...options, credentials: "same-origin",
      headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) }
    });
    const type = response.headers.get("content-type") || "";
    if (!type.includes("application/json")) throw new Error("Please sign in through the CINEMAFORGE secure access page, then try again.");
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Account service returned HTTP " + response.status);
    return payload;
  };
  const mergeById = (remote, local, deleted) => {
    const merged = new Map();
    for (const item of [...(remote || []), ...(local || [])]) {
      if (!item || !item.id || deleted.has(String(item.id))) continue;
      const previous = merged.get(String(item.id));
      const time = Date.parse(item.updated || "") || 0;
      const previousTime = Date.parse(previous?.updated || "") || 0;
      if (!previous || time >= previousTime) merged.set(String(item.id), item);
    }
    return [...merged.values()];
  };
  async function syncCollection(path, key, deletedKey, field) {
    const remote = await request(path);
    const localDeleted = readArray(deletedKey).map(String);
    const deleted = new Set([...(remote.deleted_ids || []).map(String), ...localDeleted]);
    for (const id of localDeleted) await request(path + "/" + encodeURIComponent(id), { method: "DELETE" });
    const merged = mergeById(remote[field], readArray(key), deleted);
    const saved = [];
    for (const item of merged) {
      const result = await request(path, { method: "POST", body: JSON.stringify({ [field === "projects" ? "project" : "character"]: item }) });
      saved.push(result[field === "projects" ? "project" : "character"]);
    }
    writeArray(key, saved);
    writeArray(deletedKey, []);
    return saved.length;
  }
  async function sync() {
    button.disabled = true;
    say("Connecting securely to your CINEMAFORGE account…");
    try {
      const session = await request("/api/v1/session");
      const projectCount = await syncCollection("/api/v1/projects", STORE, DELETED, "projects");
      const characterCount = await syncCollection("/api/v1/characters", CHARACTERS, DELETED_CHARACTERS, "characters");
      if (typeof window.renderProjects === "function") window.renderProjects();
      window.CFCharacterLibrary?.refresh?.();
      const identity = session.user?.email || "your account";
      say("Sync complete for " + identity + ". " + projectCount + " project(s) and " + characterCount + " character(s) are stored in your account and on this device.");
    } catch (error) {
      say("Cloud sync unavailable: " + error.message + " Your browser-saved projects and characters have not been removed.");
    } finally { button.disabled = false; }
  }
  button.addEventListener("click", sync);
})();
