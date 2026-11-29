/* Account-backed project sync. Local projects remain usable when offline. */
(() => {
  "use strict";
  const STORE = "cinemaforge_projects_v03";
  const DELETED = "cinemaforge_deleted_project_ids_v1";
  const $ = id => document.getElementById(id);
  const button = $("cfCloudSyncBtn"), status = $("cfCloudSyncStatus");
  if (!button || !status) return;
  const say = message => { status.textContent = message; };
  const localProjects = () => {
    try { const value = JSON.parse(localStorage.getItem(STORE) || "[]"); return Array.isArray(value) ? value : []; }
    catch { return []; }
  };
  const deletedIds = () => {
    try { const value = JSON.parse(localStorage.getItem(DELETED) || "[]"); return Array.isArray(value) ? value.map(String) : []; }
    catch { return []; }
  };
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
  async function sync() {
    button.disabled = true;
    say("Connecting securely to your CINEMAFORGE account…");
    try {
      const session = await request("/api/v1/session");
      const remote = await request("/api/v1/projects");
      const deleted = new Set([...(remote.deleted_ids || []).map(String), ...deletedIds()]);
      for (const id of deletedIds()) {
        await request("/api/v1/projects/" + encodeURIComponent(id), { method: "DELETE" });
      }
      const merged = new Map();
      for (const project of [...(remote.projects || []), ...localProjects()]) {
        if (!project || !project.id || deleted.has(String(project.id))) continue;
        const previous = merged.get(String(project.id));
        const time = Date.parse(project.updated || "") || 0;
        const previousTime = Date.parse(previous?.updated || "") || 0;
        if (!previous || time >= previousTime) merged.set(String(project.id), project);
      }
      const saved = [];
      for (const project of merged.values()) {
        const result = await request("/api/v1/projects", { method: "POST", body: JSON.stringify({ project }) });
        saved.push(result.project);
      }
      localStorage.setItem(STORE, JSON.stringify(saved));
      localStorage.setItem(DELETED, "[]");
      if (typeof window.renderProjects === "function") window.renderProjects();
      const identity = session.user?.email || "your account";
      say("Sync complete for " + identity + ". " + saved.length + " project(s) are stored in your account and on this device.");
    } catch (error) {
      say("Cloud sync unavailable: " + error.message + " Your browser-saved projects have not been removed.");
    } finally { button.disabled = false; }
  }
  button.addEventListener("click", sync);
})();
