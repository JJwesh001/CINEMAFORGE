import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProject, MAX_PROJECT_BYTES } from "../functions/_lib/projects.js";

test("normalizes a project and supplies stable fields", () => {
  const project = normalizeProject({ id: "proj_1", name: "  Film  ", prompt: "A cinematic scene", scenes: [{ description: "Wide shot" }] });
  assert.equal(project.id, "proj_1");
  assert.equal(project.name, "Film");
  assert.equal(project.prompt, "A cinematic scene");
  assert.equal(project.scenes.length, 1);
  assert.ok(project.updated);
});

test("rejects missing prompts and unsafe identifiers", () => {
  assert.throws(() => normalizeProject({ name: "No prompt" }), /prompt is required/);
  assert.throws(() => normalizeProject({ id: "../other", prompt: "test" }), /Invalid project ID/);
});

test("caps prompts and defines a bounded payload size", () => {
  assert.throws(() => normalizeProject({ prompt: "x".repeat(30001) }), /too long/);
  assert.equal(MAX_PROJECT_BYTES, 1024 * 1024);
});
