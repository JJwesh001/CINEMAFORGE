/* CINEMAFORGE Production Agent — original browser-side workflow orchestrator.
 * It plans with CINEMAFORGE's own Director/Production Core, then invokes the existing
 * native renderer and verifies that a downloadable render was produced. It does not
 * claim to inspect pixels or to be a trained autonomous foundation model.
 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const state = { running: false, tasks: [], lastPlan: null };
  const clean = value => String(value || "").trim();
  const checklist = () => [
    { id: "brief", label: "Understand the creative brief" },
    { id: "continuity", label: "Build the continuity bible" },
    { id: "shots", label: "Prepare the timed shot sequence" },
    { id: "renderer", label: "Select the available production renderer" },
    { id: "render", label: "Render the production" },
    { id: "verify", label: "Verify the downloadable video" }
  ];
  function setStatus(message) {
    const node = $("cfAgentStatus");
    if (node) node.textContent = message;
  }
  function paintTasks() {
    const root = $("cfAgentTasks");
    if (!root) return;
    root.replaceChildren();
    state.tasks.forEach(task => {
      const row = document.createElement("div");
      row.className = "cf-agent-task";
      const marker = document.createElement("span");
      marker.className = "cf-agent-marker " + (task.state || "pending");
      marker.textContent = task.state === "done" ? "✓" : task.state === "running" ? "…" : task.state === "error" ? "!" : "○";
      const body = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = task.label;
      const detail = document.createElement("small");
      detail.textContent = task.detail || (task.state === "done" ? "Completed" : "Waiting");
      body.append(title, detail);
      row.append(marker, body);
      root.append(row);
    });
  }
  function task(id, nextState, detail) {
    const item = state.tasks.find(entry => entry.id === id);
    if (!item) return;
    item.state = nextState;
    if (detail) item.detail = detail;
    paintTasks();
  }
  function resetTasks() {
    state.tasks = checklist().map(item => ({ ...item, state: "pending", detail: "Waiting" }));
    paintTasks();
  }
  function durationSeconds() {
    const value = clean($("cfEngineDuration")?.value || $("length")?.value || "10");
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
  }
  async function preparePlan(prompt) {
    const options = {
      duration: durationSeconds(),
      ratio: $("ratio")?.value || "16:9 Landscape"
    };
    const director = window.CFDirector?.compile(prompt, options) || null;
    let production;
    if (window.CFProduction?.prepare) production = await window.CFProduction.prepare(prompt, options);
    else if (window.CFProduction?.compile) production = window.CFProduction.compile(prompt, options);
    else throw new Error("The CINEMAFORGE Production Core is not available. Refresh the preview and try again.");
    if (director) {
      window.CFProductionPlan = director;
      window.CFDirector.render?.(director);
    } else if (window.CFDirector?.analyse) {
      window.CFDirector.analyse();
    }
    window.CFActiveProduction = production;
    state.lastPlan = { director, production };
    return { director, production };
  }
  function waitForRender(timeoutMs = 30 * 60 * 1000) {
    const statusNode = $("cfEngineStatus");
    const link = $("cfDownloadBtn");
    const started = Date.now();
    return new Promise((resolve, reject) => {
      const inspect = () => {
        const message = clean(statusNode?.textContent);
        const ready = link && link.getAttribute("aria-disabled") === "false" &&
          clean(link.getAttribute("href")) && link.getAttribute("href") !== "#";
        if (ready) return resolve({ message, url: link.href, filename: link.download || "video.webm" });
        if (/renderer error|rendering failed|production setup failed/i.test(message)) {
          return reject(new Error(message));
        }
        if (Date.now() - started > timeoutMs) return reject(new Error("The render did not finish before the 30-minute monitoring limit. Check the renderer status and try a shorter clip."));
        window.setTimeout(inspect, 1000);
      };
      inspect();
    });
  }
  async function run(options = {}) {
    if (state.running) return;
    const prompt = clean($("mainPrompt")?.value);
    if (!prompt) {
      setStatus("Add a description in New video project before starting the agent.");
      $("mainPrompt")?.focus();
      return;
    }
    state.running = true;
    const runButton = $("cfAgentRun");
    const planButton = $("cfAgentPlan");
    if (runButton) runButton.disabled = true;
    if (planButton) planButton.disabled = true;
    resetTasks();
    try {
      task("brief", "running", "Reading the full prompt and target settings.");
      setStatus("Director Agent is interpreting your brief…");
      const { director, production } = await preparePlan(prompt);
      task("brief", "done", (production.subjects?.length || 0) + " subject(s) identified.");
      task("continuity", "done", (director?.continuity?.subjects?.length || production.subjects?.length || 0) + " subject profile(s); " + (production.scene || "scene") + " setting.");
      task("shots", "done", (production.shots?.length || director?.shots?.length || 1) + " shot(s) prepared for " + production.duration + " seconds.");
      task("renderer", "running", "Using the built-in CINEMAFORGE 3D renderer.");
      const engineDuration = $("cfEngineDuration");
      if (engineDuration) {
        const allowed = [...engineDuration.options].map(option => option.value);
        const selected = String(Math.max(5, Math.min(120, Math.ceil(production.duration / 5) * 5)));
        engineDuration.value = allowed.includes(selected) ? selected : "5";
      }
      const rendererButton = $("cfGenerateBtn");
      if (!rendererButton) throw new Error("The native Generate video control was not found.");
      task("renderer", "done", window.CF3D ? "Native Three.js renderer is ready." : "Built-in browser renderer is ready.");
      if (!options.render) {
        setStatus("Production plan ready. Review the Director's desk, then choose Run complete production when ready.");
        return;
      }
      task("render", "running", "Starting the native renderer. Keep this tab open until it finishes.");
      setStatus("Production Agent is rendering. You can follow progress in Native Studio.");
      rendererButton.click();
      const output = await waitForRender();
      task("render", "done", output.filename + " created.");
      task("verify", "done", "A downloadable video file is available. Visual quality still needs human review.");
      const download = $("cfAgentDownload");
      if (download) {
        download.href = output.url;
        download.download = output.filename;
        download.hidden = false;
      }
      setStatus("Production complete. Your video is ready to download. Review the clip before treating it as final.");
    } catch (error) {
      const active = state.tasks.find(item => item.state === "running");
      if (active) task(active.id, "error", error.message);
      setStatus("Agent stopped: " + error.message);
    } finally {
      state.running = false;
      if (runButton) runButton.disabled = false;
      if (planButton) planButton.disabled = false;
    }
  }
  function init() {
    $("cfAgentRun")?.addEventListener("click", () => run({ render: true }));
    $("cfAgentPlan")?.addEventListener("click", () => run({ render: false }));
    $("cfAgentDownload")?.addEventListener("click", event => {
      const source = $("cfDownloadBtn");
      if (!source || source.getAttribute("aria-disabled") !== "false") {
        event.preventDefault();
        setStatus("No completed video is available yet. Run the production agent first.");
      }
    });
    resetTasks();
  }
  window.CFProductionAgent = {
    run,
    checklist,
    getState: () => ({ running: state.running, tasks: state.tasks.map(item => ({ ...item })) }),
    version: "1.0.0"
  };
  document.addEventListener("DOMContentLoaded", init);
})();
