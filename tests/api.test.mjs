import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet as listProjects, onRequestPost as saveProject } from "../functions/api/v1/projects.js";
import { onRequest as projectItem } from "../functions/api/v1/projects/[id].js";
import { onRequestGet as listCharacters, onRequestPost as saveCharacter } from "../functions/api/v1/characters.js";

function fakeDb({ rows = [], deleted = [], first = null } = {}) {
  const calls = [];
  const db = {
    calls,
    prepare(sql) {
      return {
        sql,
        bind(...args) {
          return {
            sql, args,
            all: async () => ({ results: sql.includes("project_tombstones") ? deleted : sql.includes("character_tombstones") ? deleted : rows }),
            first: async () => first,
            run: async () => ({ meta: { changes: 1 } })
          };
        }
      };
    },
    batch: async statements => { calls.push(...statements); return []; }
  };
  return db;
}
const data = { user: { id: "access-subject-123", email: "owner@example.test" } };

test("project list scopes reads to the verified account and returns tombstones", async () => {
  const db = fakeDb({ rows: [{ payload: JSON.stringify({ id: "p1", name: "Film" }) }], deleted: [{ project_id: "p2" }] });
  const response = await listProjects({ env: { DB: db }, data });
  const payload = await response.json();
  assert.equal(payload.projects.length, 1);
  assert.deepEqual(payload.deleted_ids, ["p2"]);
  assert.deepEqual(db.calls, []);
});

test("project save validates content and writes with the authenticated owner", async () => {
  const db = fakeDb();
  const request = new Request("https://example.test/api/v1/projects", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ project: { id: "p1", name: "Film", prompt: "A cinematic scene" } })
  });
  const response = await saveProject({ request, env: { DB: db }, data });
  assert.equal(response.status, 201);
  assert.equal(db.calls.length, 2);
  assert.ok(db.calls.every(call => call.args[0] === data.user.id));
});

test("project delete is owner-scoped and records a cross-device tombstone", async () => {
  const db = fakeDb();
  const response = await projectItem({ request: new Request("https://example.test/api/v1/projects/p1", { method: "DELETE" }), env: { DB: db }, data, params: { id: "p1" } });
  assert.equal(response.status, 200);
  assert.equal(db.calls.length, 2);
  assert.ok(db.calls.every(call => call.args[0] === data.user.id));
  assert.ok(db.calls[1].sql.includes("project_tombstones"));
});

test("character save and list use the authenticated account", async () => {
  const db = fakeDb({ rows: [{ payload: JSON.stringify({ id: "c1", name: "Mara" }) }] });
  const request = new Request("https://example.test/api/v1/characters", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ character: { id: "c1", name: "Mara", appearance: "Dark curly hair" } })
  });
  const saved = await saveCharacter({ request, env: { DB: db }, data });
  assert.equal(saved.status, 201);
  assert.equal(db.calls.length, 2);
  const listed = await listCharacters({ env: { DB: db }, data });
  assert.equal((await listed.json()).characters.length, 1);
});
