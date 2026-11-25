/* CINEMAFORGE Local AI Studio
 * Browser-side workflow client for the loopback-only Local Forge Bridge.
 * No remote inference endpoint, account, token, credits or hosted GPU.
 */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const state={workflow:null,filename:"workflow.json",busy:false};
const bridge=()=>String($("cfLocalBridgeUrl")?.value||"http://127.0.0.1:8765").trim().replace(/\/$/,"");
const status=(message)=>{const el=$("cfLocalAiStatus");if(el)el.textContent=message};
const workflowStatus=(message)=>{const el=$("cfWorkflowStatus");if(el)el.textContent=message};
async function request(path,options={}){const response=await fetch(bridge()+path,{...options,headers:{...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});if(!response.ok){let detail="HTTP "+response.status;try{const data=await response.json();detail=data.detail||data.error||detail}catch{}throw new Error(detail)}return response}
async function connect(){status("Checking local ComfyUI connection…");try{const r=await request("/health");const data=await r.json();if(!data.ok)throw new Error(data.detail||"ComfyUI is offline");status("Connected to local ComfyUI • "+data.queue_running+" running • "+data.queue_pending+" queued. No cloud service is used.");return true}catch(e){status("Not connected: "+e.message+". Start ComfyUI, then run local-forge-bridge/server.py.");return false}}
function outputEntry(history){for(const item of Object.values(history||{})){const out=item?.outputs||{};for(const node of Object.values(out)){for(const key of ["videos","gifs","images"]){if(Array.isArray(node?.[key])&&node[key].length)return node[key][0]}}}return null}
async function waitForOutput(id){const started=Date.now();while(Date.now()-started<15*60*1000){const r=await request("/history/"+encodeURIComponent(id));const data=await r.json();const entry=outputEntry(data.history?.[id]||data.history);if(entry)return entry;await new Promise(resolve=>setTimeout(resolve,2000))}throw new Error("Local AI job exceeded the 15-minute browser wait window. Check the ComfyUI queue; the job may still be running.")}
async function generate(){if(!state.workflow||state.busy)return;state.busy=true;const btn=$("cfRunLocalAi");btn.disabled=true;const prompt=$("mainPrompt")?.value?.trim();if(!prompt){status("Enter a video prompt first.");state.busy=false;btn.disabled=false;return}
try{status("Checking local model runtime…");const health=await connect();if(!health)throw new Error("Local ComfyUI is not reachable.");const duration=Number($("cfEngineDuration")?.value||5);
const ratio=$("ratio")?.value||"16:9 Landscape";
const plan=window.CFProduction?await window.CFProduction.prepare(prompt,{duration,ratio}):null;
if(plan)window.CFActiveProduction=plan;
const directedPrompt=window.CFLocalWorkflow.productionPrompt(prompt,plan||{});
const compiled=window.CFLocalWorkflow.compile(state.workflow,directedPrompt);
status("Shared Director plan applied • prompt mapped into "+compiled.changed.length+" positive text input(s). Submitting to your local AI runtime…");
const r=await request("/prompt",{method:"POST",body:JSON.stringify({workflow:compiled.workflow})});const job=await r.json();if(!job.prompt_id)throw new Error("ComfyUI did not return a job ID.");status("Local AI is generating • job "+job.prompt_id+". Keep this page open.");const file=await waitForOutput(job.prompt_id);const params=new URLSearchParams({filename:file.filename||"",subfolder:file.subfolder||"",type:file.type||"output"});if(!file.filename)throw new Error("The workflow completed but returned no downloadable media. Check its output node.");status("Retrieving generated media from your own computer…");const media=await request("/output?"+params.toString());const blob=await media.blob();if(!blob.size)throw new Error("The local workflow returned an empty output file.");const url=URL.createObjectURL(blob);const link=$("cfDownloadBtn");if(window.CF3D?.lastUrl){}link.href=url;link.download=file.filename||"cinemaforge-local-ai-output";link.style.opacity="1";link.style.pointerEvents="auto";link.setAttribute("aria-disabled","false");status("Local AI output ready • "+Math.round(blob.size/1024)+" KB • "+(file.filename||"generated media")+". Download from the production panel.");}
catch(e){status("Local AI generation error: "+e.message)}
finally{state.busy=false;btn.disabled=!state.workflow}}
$("cfConnectLocalAi")?.addEventListener("click",connect);
$("cfWorkflowFile")?.addEventListener("change",async e=>{const file=e.target.files?.[0];if(!file)return;try{const parsed=JSON.parse(await file.text());if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||!Object.keys(parsed).length)throw new Error("Expected a non-empty ComfyUI API workflow object.");state.workflow=parsed;state.filename=file.name;workflowStatus("Loaded "+file.name+" • "+Object.keys(parsed).length+" workflow nodes. The local model workflow is ready to submit.");$("cfRunLocalAi").disabled=false}catch(err){state.workflow=null;$("cfRunLocalAi").disabled=true;workflowStatus("Could not load workflow: "+err.message)}e.target.value=""});
$("cfRunLocalAi")?.addEventListener("click",generate);
window.CFLocalAI={connect,generate,isWorkflowLoaded:()=>!!state.workflow,version:"1.0.0"};
})();