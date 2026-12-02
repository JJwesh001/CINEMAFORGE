(() => {
"use strict";
const $ = id => document.getElementById(id);
const STORE = "cinemaforge_studio_projects_v1";
const ACTIVE = "cinemaforge_studio_active_v1";
const uid = prefix => prefix + "-" + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2));
const clone = value => JSON.parse(JSON.stringify(value));
const blankProject = () => ({
  schemaVersion:"1.0.0", id:uid("project"), name:"Untitled project", genre:"", brief:"",
  direction:{duration:60,ratio:"16:9",visualStyle:"Photorealistic live action",lighting:"Cinematic natural lighting",camera:"Intentional cinematic coverage",notes:"",sound:""},
  continuity:null, shots:[], characters:[], assets:[], jobs:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
});
let project = blankProject();
let toastTimer;
let remoteSaveTimer;
function notify(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600)}
function readProjects(){try{const v=JSON.parse(localStorage.getItem(STORE)||"[]");return Array.isArray(v)?v:[]}catch{return []}}
function writeProjects(list){localStorage.setItem(STORE,JSON.stringify(list))}
function saveProject(silent=false){
  project.name=$("projectName").value.trim()||project.name||"Untitled project";
  project.genre=$("projectGenre").value;project.brief=$("storyBrief").value.trim();
  project.direction={duration:Number($("targetDuration").value)||60,ratio:$("aspectRatio").value,visualStyle:$("visualStyle").value,lighting:$("lighting").value,camera:$("cameraStyle").value,notes:$("directorNotes").value,sound:$("soundDirection").value};
  project.updatedAt=new Date().toISOString();
  const all=readProjects(),i=all.findIndex(x=>x.id===project.id);
  if(i<0)all.push(clone(project));else all[i]=clone(project);
  writeProjects(all);localStorage.setItem(ACTIVE,project.id);
  $("saveState").textContent="Saved locally · syncing";
  clearTimeout(remoteSaveTimer);
  if(window.CFAPI) remoteSaveTimer=setTimeout(()=>window.CFAPI.saveProject(clone(project)).then(()=>$("saveState").textContent="Saved locally + server").catch(()=>$("saveState").textContent="Saved locally · server offline"),450);
  renderOverview();renderSavedProjects();
  if(!silent)notify("Project saved on this device.");
  return project;
}
function loadProject(p){
  project=clone(p);$("projectName").value=p.name||"";$("projectGenre").value=p.genre||"";
  $("storyBrief").value=p.brief||"";$("targetDuration").value=String(p.direction?.duration||60);
  $("aspectRatio").value=p.direction?.ratio||"16:9";$("visualStyle").value=p.direction?.visualStyle||"Photorealistic live action";
  $("lighting").value=p.direction?.lighting||"Cinematic natural lighting";$("cameraStyle").value=p.direction?.camera||"Intentional cinematic coverage";
  $("directorNotes").value=p.direction?.notes||"";$("soundDirection").value=p.direction?.sound||"";
  renderAll();localStorage.setItem(ACTIVE,p.id);notify("Opened "+project.name);
}
function download(name,data,type="application/json"){
  const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function safeText(tag,text,className){const e=document.createElement(tag);e.textContent=text;if(className)e.className=className;return e}
function field(labelText,control){const wrap=document.createElement("div");wrap.append(safeText("label",labelText));wrap.append(control);return wrap}
function input(value,kind="text"){const e=document.createElement("input");e.value=value??"";e.type=kind;return e}
function textarea(value){const e=document.createElement("textarea");e.value=value??"";return e}
function select(options,value){const e=document.createElement("select");options.forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v;e.append(o)});e.value=value||options[0];return e}
function renderOverview(){
  $("activeProjectLabel").textContent=project.name;$("overviewProjectName").textContent=project.name;
  $("overviewBrief").textContent=project.brief||"Add a story brief to begin planning your production.";
  $("statShots").textContent=project.shots.length;$("statCast").textContent=project.characters.length;$("statJobs").textContent=project.jobs.length;
  const parts=[!!project.brief,project.shots.length>0,project.characters.length>0,project.jobs.length>0];
  const pct=Math.round(parts.filter(Boolean).length/4*100);$("completionBar").style.width=pct+"%";$("completionText").textContent=pct+"% complete";
  const recent=readProjects().filter(x=>x.id!==project.id).slice(-4).reverse();const host=$("recentProjects");host.replaceChildren();
  if(!recent.length)host.append(safeText("div","This is your current project. Save other projects to see them here.","empty-state"));
  recent.forEach(p=>{const row=safeText("div","", "recent-item"),info=safeText("div",""),b=safeText("strong",p.name),sm=safeText("small",new Date(p.updatedAt||p.createdAt).toLocaleDateString());info.append(b,sm);const btn=safeText("button","Open","mini-btn");btn.addEventListener("click",()=>loadProject(p));row.append(info,btn);host.append(row)});
}
function renderContinuity(){
  const host=$("continuitySummary");host.replaceChildren();const c=project.continuity;
  if(!c){host.append(safeText("div","Analyse your story to build the first continuity bible and shot sequence.","empty-state"));return}
  const items=[["Subjects",(c.subjects||[]).map(x=>x.identity).join("; ")||"Not identified"],["Location",c.location],["Visual style",c.visualStyle],["Lighting",c.lighting],["Weather",c.weather],["Camera language",c.cameraLanguage],["Wardrobe",(c.wardrobe||[]).join(", ")||"Not specified"],["Props",(c.props||[]).join(", ")||"Not specified"]];
  items.forEach(([k,v])=>{const d=safeText("div","","continuity-item");d.append(safeText("small",k),safeText("strong",String(v||"Not specified")));host.append(d)});
}
function analyseStory(){
  saveProject(true);const brief=project.brief;
  if(!brief){$("directorFeedback").textContent="Add a story brief before analysis.";return}
  if(!window.CFDirector?.compile){$("directorFeedback").textContent="Director Core is unavailable. Check the knowledge-base and director script paths.";return}
  try{
    const plan=window.CFDirector.compile(brief,{duration:project.direction.duration,ratio:project.direction.ratio});
    project.continuity={...plan.continuity,visualStyle:project.direction.visualStyle,lighting:project.direction.lighting,cameraLanguage:project.direction.camera};
    project.shots=plan.shots.map((s,i)=>({...s,id:uid("shot"),number:i+1,scene:"Scene 1",status:"planned",prompt:buildShotPrompt(s,project)}));
    $("directorFeedback").textContent="Director analysis complete. "+project.shots.length+" editable shots created. Review before preparing production requests.";
    renderAll();saveProject(true);notify("Director plan created.");
  }catch(err){$("directorFeedback").textContent=err.message}
}
function buildShotPrompt(shot,p){
  const c=p.continuity||{};const subjects=(c.subjects||[]).map(x=>x.identity).join(", ");
  return [shot.beat,subjects?"Character identity: "+subjects:"", "Location: "+(c.location||"As described in the brief"),"Visual style: "+(c.visualStyle||p.direction.visualStyle),"Lighting: "+(c.lighting||p.direction.lighting),"Camera: "+shot.camera,"Continuity: "+shot.continuity,p.direction.notes].filter(Boolean).join("\n");
}
function renderShots(){
  const host=$("shotList");host.replaceChildren();$("shotCountLabel").textContent=project.shots.length+" planned shots · "+project.shots.reduce((n,s)=>n+(Number(s.duration)||0),0).toFixed(1)+" sec total";
  if(!project.shots.length){host.append(safeText("div","Analyse a story brief to create your shot sequence.","empty-state"));return}
  project.shots.forEach((shot,i)=>{
    const card=safeText("article","","shot-card"),num=safeText("div",String(i+1).padStart(2,"0"),"shot-number"),main=safeText("div","","shot-main");
    const top=safeText("div","","shot-top");top.append(safeText("strong","SHOT "+String(i+1).padStart(2,"0")+" · "+(shot.scene||"Scene 1")));
    const actions=safeText("div","","shot-actions");
    [["↑",()=>moveShot(i,-1)],["↓",()=>moveShot(i,1)],["Delete",()=>{project.shots.splice(i,1);renumberShots();renderAll();saveProject(true)}]].forEach(([label,fn])=>{const b=safeText("button",label,"mini-btn"+(label==="Delete"?" delete":""));b.type="button";b.disabled=(label==="↑"&&i===0)||(label==="↓"&&i===project.shots.length-1);b.addEventListener("click",fn);actions.append(b)});
    top.append(actions);main.append(top);
    const controls=safeText("div","","shot-controls");
    const beat=textarea(shot.beat);beat.setAttribute("aria-label","Shot description");beat.addEventListener("input",()=>{shot.beat=beat.value;shot.prompt=buildShotPrompt(shot,project);saveProject(true)});
    const duration=input(shot.duration,"number");duration.min="0.5";duration.step="0.5";duration.addEventListener("change",()=>{shot.duration=Math.max(.5,Number(duration.value)||.5);saveProject(true);renderShots()});
    const camera=select(["Establishing shot","Wide shot","Medium action shot","Close-up","Extreme close-up","Tracking shot","Aerial shot","Orbit shot","Over-the-shoulder","Point-of-view","Closing shot"],shot.camera);camera.addEventListener("change",()=>{shot.camera=camera.value;shot.prompt=buildShotPrompt(shot,project);saveProject(true)});
    controls.append(field("Action / story beat",beat),field("Duration (sec)",duration),field("Camera",camera));main.append(controls);
    const prompt=textarea(shot.prompt||buildShotPrompt(shot,project));prompt.style.marginTop="9px";prompt.style.minHeight="74px";prompt.setAttribute("aria-label","Generation prompt");prompt.addEventListener("input",()=>{shot.prompt=prompt.value;saveProject(true)});
    const promptLabel=safeText("label","SHOT PROMPT / GENERATION BRIEF");promptLabel.style.marginTop="10px";main.append(promptLabel,prompt);
    card.append(num,main);host.append(card);
  });
}
function moveShot(index,delta){const next=index+delta;if(next<0||next>=project.shots.length)return;[project.shots[index],project.shots[next]]=[project.shots[next],project.shots[index]];renumberShots();renderShots();saveProject(true)}
function renumberShots(){project.shots.forEach((s,i)=>s.number=i+1)}
function addShot(){project.shots.push({id:uid("shot"),number:project.shots.length+1,duration:3,beat:"Describe this story beat.",action:"As directed",camera:"Medium action shot",continuity:"Preserve established character and scene continuity.",scene:"Scene 1",status:"planned",prompt:""});renderShots();saveProject(true)}
function rebuildShots(){if(!project.brief){notify("Add a story brief first.");return}if(project.shots.length&&!confirm("Replace the current shot list with a fresh Director analysis?"))return;analyseStory();showView("shots")}
function renderCharacters(){
  const host=$("characterList");host.replaceChildren();$("characterCount").textContent=project.characters.length+" RECORDS";
  $("statCast").textContent=project.characters.length;
  if(!project.characters.length)host.append(safeText("div","No characters added. Define the cast to track appearance and continuity.","empty-state"));
  project.characters.forEach(c=>{const card=safeText("div","","asset-card"),head=safeText("div","","asset-card-head"),info=safeText("div","");info.append(safeText("strong",c.name),safeText("small",c.wardrobe||"Wardrobe not specified"));const controls=safeText("div","","shot-actions");const edit=safeText("button","Edit","mini-btn"),del=safeText("button","Delete","mini-btn delete");edit.addEventListener("click",()=>openCharacter(c));del.addEventListener("click",()=>{if(confirm("Delete "+c.name+"?")){project.characters=project.characters.filter(x=>x.id!==c.id);renderAll();saveProject(true)}});controls.append(edit,del);head.append(info,controls);card.append(head,safeText("p",c.appearance||"No appearance details."));if(c.voice)card.append(safeText("small","Performance: "+c.voice));host.append(card)});
}
function openCharacter(c){
  $("characterDialogTitle").textContent=c?"Edit character":"Add character";$("characterId").value=c?.id||"";
  $("characterName").value=c?.name||"";$("characterAppearance").value=c?.appearance||"";$("characterWardrobe").value=c?.wardrobe||"";$("characterVoice").value=c?.voice||"";
  $("characterDialog").showModal();
}
function saveCharacter(e){
  e.preventDefault();const name=$("characterName").value.trim();if(!name)return;
  const id=$("characterId").value||uid("character"),item={id,name,appearance:$("characterAppearance").value.trim(),wardrobe:$("characterWardrobe").value.trim(),voice:$("characterVoice").value.trim()};
  const i=project.characters.findIndex(x=>x.id===id);if(i<0)project.characters.push(item);else project.characters[i]=item;
  $("characterDialog").close();renderAll();saveProject(true);notify("Character record saved.");
}
function renderAssets(){
  const host=$("assetList");host.replaceChildren();
  if(!project.assets.length){host.append(safeText("div","No reference assets added yet.","empty-state"));return}
  project.assets.forEach(a=>{const d=safeText("div","","asset-card"),h=safeText("div","","asset-card-head"),info=safeText("div","");info.append(safeText("strong",a.name),safeText("small",a.type+" · "+formatBytes(a.size)));const del=safeText("button","Remove","mini-btn delete");del.addEventListener("click",()=>{project.assets=project.assets.filter(x=>x.id!==a.id);renderAssets();saveProject(true)});h.append(info,del);d.append(h,safeText("small","Added "+new Date(a.addedAt).toLocaleDateString()));host.append(d)});
}
function formatBytes(n){if(n<1024)return n+" B";if(n<1048576)return (n/1024).toFixed(1)+" KB";return (n/1048576).toFixed(1)+" MB"}
function addAssets(files){Array.from(files||[]).forEach(f=>project.assets.push({id:uid("asset"),name:f.name,type:f.type||"Unknown file",size:f.size,addedAt:new Date().toISOString()}));renderAssets();saveProject(true);notify("Reference file metadata added. Keep the original files backed up separately.");}
function prepareJobs(){
  if(!project.shots.length){notify("Create a shot list first.");return}
  const existing=new Set(project.jobs.map(j=>j.shotId));let count=0;
  project.shots.forEach(s=>{if(existing.has(s.id))return;project.jobs.push({id:uid("job"),shotId:s.id,shotNumber:s.number,prompt:s.prompt||buildShotPrompt(s,project),status:"blocked_provider_missing",createdAt:new Date().toISOString(),provider:null,output:null});count++});
  renderJobs();saveProject(true);notify(count?count+" production request(s) prepared. Provider connection is still required.":"All shots already have production requests.");
}
function renderJobs(){
  const host=$("jobList");host.replaceChildren();$("jobCount").textContent=project.jobs.length+" REQUESTS";$("statJobs").textContent=project.jobs.length;
  if(!project.jobs.length){host.append(safeText("div","Prepare shot requests after reviewing your shot list.","empty-state"));return}
  project.jobs.forEach(j=>{const row=safeText("div","","job-row"),left=safeText("div","");left.append(safeText("strong","Shot "+String(j.shotNumber).padStart(2,"0")+" · Production request"),safeText("p",j.prompt.slice(0,260)+(j.prompt.length>260?"…":"")));const state=safeText("div","BLOCKED · NO PROVIDER","job-state");row.append(left,state);host.append(row)});
}
function packageProject(){saveProject(true);return {format:"CINEMAFORGE_PROJECT",schemaVersion:"1.0.0",exportedAt:new Date().toISOString(),project:clone(project),notice:"Asset entries contain metadata only. Original asset files must be copied separately."}}
function exportPackage(){download((project.name||"cinemaforge-project").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".cinemaforge.json",JSON.stringify(packageProject(),null,2));notify("Project package exported.")}
async function importPackage(file){
  try{const data=JSON.parse(await file.text()),p=data.project||data;if(!p||!Array.isArray(p.shots)||!p.id)throw new Error("Not a CINEMAFORGE project package");p.id=uid("project");p.name=(p.name||"Imported project")+" (imported)";p.updatedAt=new Date().toISOString();writeProjects([...readProjects(),p]);loadProject(p);notify("Project imported successfully.");}
  catch(e){notify("Import failed: "+e.message)}
}
function renderSavedProjects(){
  const all=readProjects();$("savedProjectCount").textContent=all.length+" PROJECTS";const host=$("savedProjectList");host.replaceChildren();
  if(!all.length){host.append(safeText("div","No saved projects on this device.","empty-state"));return}
  all.slice().reverse().forEach(p=>{const row=safeText("div","","recent-item"),info=safeText("div","");info.append(safeText("strong",p.name),safeText("small",(p.shots?.length||0)+" shots · Updated "+new Date(p.updatedAt||p.createdAt).toLocaleString()));const actions=safeText("div","","shot-actions"),open=safeText("button","Open","mini-btn"),del=safeText("button","Delete","mini-btn delete");open.addEventListener("click",()=>loadProject(p));del.addEventListener("click",()=>{if(!confirm("Delete saved project "+p.name+"?"))return;writeProjects(readProjects().filter(x=>x.id!==p.id));window.CFAPI?.deleteProject(p.id).catch(()=>{});if(project.id===p.id)loadProject(blankProject());renderSavedProjects();renderOverview()});actions.append(open,del);row.append(info,actions);host.append(row)});
}
function renderAll(){renderOverview();renderContinuity();renderShots();renderCharacters();renderAssets();renderJobs();renderSavedProjects()}
function showView(name){
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  const titles={overview:"Production overview",story:"Story & creative direction",shots:"Shot list & coverage",assets:"Cast & reference assets",production:"Production queue",delivery:"Delivery & backup"};
  $("viewTitle").textContent=titles[name]||"Production studio";
  if(name==="delivery")renderSavedProjects();
}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
$("analyseBtn").addEventListener("click",analyseStory);$("saveProjectBtn").addEventListener("click",()=>saveProject());$("newProjectBtn").addEventListener("click",()=>{if(!confirm("Start a new project? Save current changes first if needed."))return;project=blankProject();loadProject(project);showView("story")});
$("addShotBtn").addEventListener("click",addShot);$("rebuildShotsBtn").addEventListener("click",rebuildShots);$("addCharacterBtn").addEventListener("click",()=>openCharacter(null));$("characterForm").addEventListener("submit",saveCharacter);
$("assetFiles").addEventListener("change",e=>{addAssets(e.target.files);e.target.value=""});$("prepareJobsBtn").addEventListener("click",prepareJobs);
$("exportProjectBtn").addEventListener("click",exportPackage);$("downloadPackageBtn").addEventListener("click",exportPackage);
$("importProjectFile").addEventListener("change",async e=>{if(e.target.files[0])await importPackage(e.target.files[0]);e.target.value=""});
["projectName","projectGenre","storyBrief","targetDuration","aspectRatio","visualStyle","lighting","cameraStyle","directorNotes","soundDirection"].forEach(id=>$(id).addEventListener("change",()=>{saveProject(true);renderOverview()}));
$("storyBrief").addEventListener("input",()=>{$("directorFeedback").textContent="Brief changed. Re-run Director analysis to refresh the shot plan."});
async function boot(){
  let all=readProjects();
  if(window.CFAPI){try{const remote=await window.CFAPI.listProjects();const map=new Map(all.map(p=>[p.id,p]));remote.forEach(p=>{const local=map.get(p.id);if(!local||Date.parse(p.updatedAt||0)>=Date.parse(local.updatedAt||0))map.set(p.id,p);else window.CFAPI.saveProject(local).catch(()=>{});});all=[...map.values()];writeProjects(all);$("saveState").textContent="Local + server storage connected";}catch{$("saveState").textContent="Local storage · server offline";}}
  const active=localStorage.getItem(ACTIVE),saved=all.find(p=>p.id===active);
  if(saved)loadProject(saved);else{project=blankProject();$("projectName").value=project.name;renderAll()}
  $("statStatus").textContent="In development";
}
boot();
})();