import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../production-agent.js", import.meta.url), "utf8");
const listeners = {};
const sandbox = {
  window: {},
  document: { addEventListener: (name, fn) => { listeners[name] = fn; }, getElementById: () => null },
  console, Date, Math, Number, String, Promise
};
vm.runInNewContext(source, sandbox, { filename: "production-agent.js" });
const agent = sandbox.window.CFProductionAgent;
assert.equal(agent.version, "1.0.0");
assert.deepEqual(
  agent.checklist().map(item => item.id),
  ["brief", "continuity", "shots", "renderer", "render", "verify"]
);
assert.equal(agent.getState().running, false);
assert.equal(agent.getState().tasks.length, 0);
console.log("Production Agent tests passed: workflow stages, public API and idle state.");
