export const MAX_PROJECT_BYTES = 1024 * 1024;
const MAX_NAME = 120;
const MAX_PROMPT = 30000;

export function normalizeProject(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Project must be a JSON object.");
  const name = String(input.name || "Untitled project").trim().slice(0, MAX_NAME);
  const prompt = String(input.prompt || "").trim();
  if (!prompt) throw new Error("A project prompt is required.");
  if (prompt.length > MAX_PROMPT) throw new Error("Project prompt is too long.");
  const project = {
    id: String(input.id || crypto.randomUUID()).slice(0, 80),
    name: name || "Untitled project",
    prompt,
    ratio: String(input.ratio || "16:9 Landscape").slice(0, 40),
    length: String(input.length || "5 seconds").slice(0, 40),
    direction: String(input.direction || "").slice(0, 5000),
    scenes: Array.isArray(input.scenes) ? input.scenes.slice(0, 100) : [],
    productionPlan: input.productionPlan && typeof input.productionPlan === "object" ? input.productionPlan : null,
    updated: new Date().toISOString()
  };
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(project.id)) throw new Error("Invalid project ID.");
  return project;
}

export function jsonError(message, status = 400) {
  return Response.json({ error: message }, { status });
}
