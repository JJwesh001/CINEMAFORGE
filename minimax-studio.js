(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const button = $("cfMiniMaxGenerate"), status = $("cfMiniMaxStatus"), download = $("cfMiniMaxDownload");
  const quality = $("cfMiniMaxQuality"), audio = $("cfMiniMaxAudio");
  if (!button || !status || !download) return;
  const say = message => { status.textContent = message; };
  const setGenerationAccess = allowed => {
    button.disabled = !allowed;
    button.textContent = allowed ? "Generate AI video" : "Generation locked";
    button.setAttribute("aria-disabled", String(!allowed));
  };
  setGenerationAccess(false);
  async function checkConfiguration() {
    try {
      const response = await fetch("/api/status", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Status check failed.");
      if (!data.configured) {
        setGenerationAccess(false);
        say("Setup needed: the MiniMax API secret is not available to this deployment. No generation request has been made.");
      } else if (!data.enabled) {
        setGenerationAccess(false);
        say("Connected to MiniMax H3. Generation is locked by the owner; this studio will not send a paid request or use credits.");
      } else {
        setGenerationAccess(true);
        say("MiniMax H3 is enabled. Generating a video will use your paid API balance.");
      }
    } catch {
      setGenerationAccess(false);
      say("The MiniMax connection could not be verified. Generation remains locked and no request has been sent.");
    }
  }
  async function generate() {
    const brief = [$("mainPrompt")?.value?.trim(), $("direction")?.value?.trim()]
      .filter(Boolean).join("\n\nAdditional direction: ");
    if (!brief) { say("Enter your scene description in the main prompt box first."); $("mainPrompt")?.focus(); return; }
    const plan = window.CFProductionPlan;
    const prompt = plan ? [
      "ORIGINAL CREATIVE BRIEF:",
      brief,
      "",
      "DIRECTOR'S CONTINUITY BIBLE:",
      "Subjects: " + (plan.continuity?.subjects?.map(s => s.identity).join("; ") || "As described in the brief"),
      "Location: " + (plan.continuity?.location || "As described in the brief"),
      "Visual style: " + (plan.continuity?.visualStyle || "As described in the brief"),
      "Lighting: " + (plan.continuity?.lighting || "As described in the brief"),
      "Camera language: " + (plan.continuity?.cameraLanguage || "As described in the brief"),
      "Wardrobe: " + (plan.continuity?.wardrobe?.join(", ") || "As described in the brief"),
      "Props: " + (plan.continuity?.props?.join(", ") || "Only those specified in the brief"),
      "",
      "DIRECTOR'S SHOT ORDER:",
      ...(plan.shots || []).map(s => "Shot " + s.number + " (" + s.duration + " sec): " + s.beat + " Camera: " + s.camera + "."),
      "",
      "Preserve the original brief, character identity and event order. Do not invent additional characters, props, dialogue or story events."
    ].join("\n") : brief;
    if (button.disabled) {
      say("Generation is locked. No paid request has been sent.");
      return;
    }
    const duration = Math.max(4, Math.min(15, parseInt($("cfMiniMaxDuration")?.value || "5", 10) || 5));
    const ratioText = $("ratio")?.value || "16:9 Landscape";
    const ratio = ratioText.startsWith("9:16") ? "9:16" : ratioText.startsWith("1:1") ? "1:1" :
      ratioText.startsWith("4:3") ? "4:3" : ratioText.startsWith("3:4") ? "3:4" :
      ratioText.startsWith("21:9") ? "21:9" : "16:9";
    button.disabled = true; download.hidden = true;
    say("Checking whether paid generation has been enabled…");
    try {
      const response = await fetch("/api/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, duration, ratio, resolution: quality.value, generateAudio: audio.checked })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The generation request was not accepted.");
      say("Task submitted. MiniMax is creating your video…");
      for (let attempt = 0; attempt < 90; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        const poll = await fetch("/api/generate?task_id=" + encodeURIComponent(data.taskId), { cache: "no-store" });
        const result = await poll.json();
        if (!poll.ok) throw new Error(result.error || "Could not check generation progress.");
        if (result.status === "succeeded" && result.videoUrl) {
          download.href = result.videoUrl; download.hidden = false;
          say("Your video is ready. Use Download video to save the MP4."); return;
        }
        if (result.status === "failed" || result.status === "cancelled") throw new Error(result.error || "MiniMax could not complete this video.");
        say("MiniMax status: " + result.status + ". Checking again in 10 seconds…");
      }
      say("This task is taking longer than expected. Task ID: " + data.taskId + ". You can check again later.");
    } catch (error) { say(error.message || "Something went wrong."); }
    finally { button.disabled = false; }
  }
  button.addEventListener("click", generate);
  checkConfiguration();
})();
