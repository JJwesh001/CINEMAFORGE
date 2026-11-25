import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const source = readFileSync(new URL("../motion-studio.js", import.meta.url), "utf8");
const elements = new Map();
const get = id => {
  if (!elements.has(id)) elements.set(id, {
    value: id === "cfMotionDuration" ? "5" : id === "cfMotionStyle" ? "cinematic" : "",
    textContent: "", disabled: false, max: "5", onclick: null, oninput: null, onchange: null,
    addEventListener(type, fn) { this["on" + type] = fn; }
  });
  return elements.get(id);
};
let drawCalls = 0;
const gradient = { addColorStop() {} };
const ctx = new Proxy({}, { get(target, key) {
  if (key === "measureText") return () => ({ width: 12 });
  if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
  if (key === "fillRect" || key === "beginPath" || key === "arc" || key === "fill" || key === "stroke" || key === "moveTo" || key === "lineTo" || key === "bezierCurveTo" || key === "save" || key === "restore" || key === "roundRect") return () => { drawCalls++; };
  return target[key] ?? (() => { drawCalls++; });
}, set(target, key, value) { target[key] = value; return true; } });
const canvas = { width: 0, height: 0, getContext: () => ctx };
const callbacks = [];
const sandbox = {
  document: { getElementById: id => id === "cfMotionCanvas" ? canvas : get(id) },
  window: {}, localStorage: { getItem: () => null, setItem() {} },
  requestAnimationFrame: fn => { callbacks.push(fn); return callbacks.length; },
  console, Math, Number, String, JSON, Date, Blob, URL
};
vm.runInNewContext(source, sandbox, { filename: "motion-studio.js" });
assert.match(get("cfMotionStatus").textContent, /animated preview running/);
assert.ok(drawCalls > 0, "the initial preview must draw visible canvas content");
assert.equal(get("cfMotionSceneCount").textContent, "SCENE 1 / 1");
callbacks.shift()(1000);
callbacks.shift()(1200);
assert.match(get("cfMotionTime").textContent, /0\.[0-9]s \/ 5\.0s/);
get("cfMotionAdd").onclick();
assert.equal(get("cfMotionSceneCount").textContent, "SCENE 2 / 2");
console.log("Motion Studio smoke test passed: canvas draws, preview time advances, and scenes can be added.");
