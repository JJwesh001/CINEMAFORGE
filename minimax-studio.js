(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const button = $("cfMiniMaxGenerate"), status = $("cfMiniMaxStatus"), download = $("cfMiniMaxDownload");
  const quality = $("cfMiniMaxQuality"), audio = $("cfMiniMaxAudio");
  if (!button || !status || !download) return;
  const say = message => { status.textContent = message; };
  async function checkConfiguration() {
    try {
      const response = await fetch("/api/status", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Status check failed.");
      if (!data.configured) say("Setup needed: Cloudflare has not supplied the MiniMax API secret to this deployment yet.");
      else if (!data.enabled) say("MiniMax key detected. Paid generation is deliberately locked until you approve enabling it.");
      else say("MiniMax H3 is configured and ready. Generation uses paid API credits.");
    } catch { say("The MiniMax connection status could not be checked on this preview deployment."); }
  }
  async function generate() {
    const prompt = $("mainPrompt")?.value?.trim() || "";
    if (!prompt) { say("Enter your scene description in the main prompt box first."); $("mainPrompt")?.focus(); return; }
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
