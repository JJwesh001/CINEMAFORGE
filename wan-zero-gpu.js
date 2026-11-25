/* CINEMAFORGE optional Hugging Face ZeroGPU / Wan 2.2 client.
 * Calls a public Gradio Space. No API key is stored or requested.
 */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const state={busy:false,base:""};
const say=(s)=>{const el=$("cfWanStatus");if(el)el.textContent=s};
function normalize(raw){
  const value=String(raw||"").trim();
  if(!value)throw new Error("Paste the public Hugging Face Space URL first.");
  let u;try{u=new URL(value)}catch{throw new Error("That does not look like a valid Space URL.")};
  if(u.protocol!=="https:"||!(u.hostname==="hf.space"||u.hostname.endsWith(".hf.space")||u.hostname==="huggingface.co"))throw new Error("Use an HTTPS Hugging Face Space URL.");
  if(u.hostname==="huggingface.co"){
    const parts=u.pathname.split("/").filter(Boolean);
    if(parts[0]!=="spaces"||parts.length<3)throw new Error("Use the Space page URL, in the form huggingface.co/spaces/owner/name.");
    u=new URL("https://"+parts[1]+"-"+parts[2].toLowerCase().replace(/_/g,"-")+".hf.space");
  }
  return u.origin;
}
async function connect(){
  try{
    state.base=normalize($("cfWanSpaceUrl")?.value);
    say("Checking the public Wan 2.2 Space…");
    const r=await fetch(state.base+"/config",{method:"GET"});
    if(!r.ok)throw new Error("Space responded with HTTP "+r.status+". It may still be building or sleeping.");
    const config=await r.json();
    const hasApi=(config.dependencies||[]).some(d=>d.api_name==="generate_video");
    if(!hasApi)throw new Error("Space is reachable, but its generate_video API is not available. Check that the supplied Space contains the CINEMAFORGE app.");
    say("Connected to the public Wan 2.2 Space. Free GPU quota and queue availability still apply.");
    return true;
  }catch(e){say("Not connected: "+e.message);return false}
}
function extractVideo(eventText){
  const lines=eventText.split(/\r?\n/);
  for(const line of lines){
    if(!line.startsWith("data:"))continue;
    try{
      const payload=JSON.parse(line.slice(5).trim());
      if(payload.msg==="error")throw new Error(payload.error||"Space generation failed.");
      if(payload.msg!=="process_completed")continue;
      const item=payload.output?.data?.[0];
      if(typeof item==="string")return item;
      if(item&&typeof item==="object")return item.url||item.path||item.video?.url||item.video?.path||null;
    }catch(e){if(e.message!=="Unexpected end of JSON input")throw e}
  }
  return null;
}
async function generate(){
  if(state.busy)return;
  const prompt=$("mainPrompt")?.value?.trim();
  if(!prompt){say("Enter a video prompt in the main project box first.");return}
  state.busy=true;const btn=$("cfWanGenerate");if(btn)btn.disabled=true;
  try{
    if(!state.base&&!await connect())throw new Error("Connect to your public Space first.");
    const orientation=$("ratio")?.value?.includes("Portrait")?"Portrait":"Landscape";
    say("Submitting a short 720p-class request to Wan 2.2. The free GPU queue may take time…");
    const started=await fetch(state.base+"/call/generate_video",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({data:[prompt,orientation]})});
    if(!started.ok)throw new Error("Space submission failed (HTTP "+started.status+"). Check its queue and logs.");
    const job=await started.json();if(!job.event_id)throw new Error("Space did not return a generation job ID.");
    say("Wan 2.2 is processing job "+job.event_id+". Keep this page open.");
    const result=await fetch(state.base+"/call/generate_video/"+encodeURIComponent(job.event_id));
    if(!result.ok)throw new Error("Could not retrieve the completed job (HTTP "+result.status+").");
    const stream=await result.text();
    const file=extractVideo(stream);if(!file)throw new Error("No video file was returned. The Space may have timed out or exhausted its free GPU allowance.");
    const mediaUrl=/^https?:\/\//i.test(file)?file:state.base+(file.startsWith("/")?file:"/gradio_api/file="+encodeURIComponent(file));
    const link=$("cfWanDownload");link.href=mediaUrl;link.download="cinemaforge-wan-720p.mp4";link.style.opacity="1";link.style.pointerEvents="auto";link.setAttribute("aria-disabled","false");
    const preview=$("cfWanPreview");preview.src=mediaUrl;preview.hidden=false;
    say("Wan 2.2 returned a video. Target: 720p-class, 24 fps. Download it below.");
  }catch(e){say("Wan 2.2: "+e.message)}
  finally{state.busy=false;if(btn)btn.disabled=false}
}
$("cfWanConnect")?.addEventListener("click",connect);
$("cfWanGenerate")?.addEventListener("click",generate);
window.CFWan={connect,generate,version:"0.1.0"};
})();