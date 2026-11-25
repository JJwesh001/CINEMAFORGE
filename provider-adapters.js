/* CINEMAFORGE Provider Adapter Layer
 * One production brief; provider-specific request, polling and result normalization.
 * Keys stay in page memory and are never persisted by this module.
 */
(()=>{"use strict";
const json=async(res)=>{let body={};try{body=await res.json()}catch{}if(!res.ok){const msg=body.message||body.error?.message||body.detail||("HTTP "+res.status);const e=new Error(msg);e.status=res.status;e.body=body;e.code=body.code||body.error?.code||"";throw e;}return body;};
const auth=(key)=>({Authorization:"Bearer "+key,"Content-Type":"application/json"});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const idOf=x=>x?.video_id||x?.task_id||x?.id||x?.data?.video_id||x?.data?.id;
const statusOf=x=>String(x?.status||x?.data?.status||"").toLowerCase();
const urlOf=x=>x?.video_url||x?.url||x?.data?.video_url||x?.data?.url||x?.metadata?.url||null;
const providers={
 agnes:{
  id:"agnes",label:"Agnes AI · cinematic video",kind:"generative-video",base:"https://apihub.agnes-ai.com",model:"agnes-video-2.5-flash",
  async create({key,prompt,duration,ratio}) {
   try {
    const r=await fetch(this.base+"/v1/videos",{method:"POST",headers:auth(key),body:JSON.stringify({model:this.model,prompt,mode:"text",seconds:String(duration),size:"720P",aspect_ratio:ratio,n:1})});
    const data=await json(r);const id=idOf(data);if(!id)throw new Error("Agnes returned no task ID. No job can be tracked.");
    return {id,raw:data};
   } catch(e) {
    if(e.status===503||/queue.*full|video query is full/i.test(e.message)){e.code="QUEUE_FULL";e.message="Agnes' shared video queue is full. The provider rejected this submission; no job ID was created. Do not poll or repeatedly resubmit."; }
    throw e;
   }
  },
  async poll({key,id}){const u=this.base+"/agnesapi?"+new URLSearchParams({video_id:id,model_name:this.model});return json(await fetch(u,{headers:{Authorization:"Bearer "+key}}));}
 },
 vaideo:{
  id:"vaideo",label:"Vaideo · narrated video (5 trial credits)",kind:"assembled-video",base:"https://app2.vaideo.org",
  async create({key,prompt,duration,ratio}) {
   const secs=Math.max(30,Math.min(300,Number(duration)||45));
   const r=await fetch(this.base+"/api/v1/videos",{method:"POST",headers:auth(key),body:JSON.stringify({prompt,duration_sec:secs,aspect_ratio:ratio==="9:16"?"9:16":"16:9",language:"en"})});
   const data=await json(r);const id=idOf(data);if(!id)throw new Error("Vaideo returned no job ID.");return {id,raw:data};
  },
  async poll({key,id}){return json(await fetch(this.base+"/api/v1/videos/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key}}));}
 }
};
async function run({provider="agnes",key,prompt,duration=5,ratio="16:9",onStatus=()=>{},timeoutMs=15*60*1000}){
 const p=providers[provider];if(!p)throw new Error("Unknown video provider.");
 if(!key||!prompt)throw new Error("A provider key and production brief are required.");
 onStatus("Submitting to "+p.label+"…");
 const job=await p.create({key,prompt,duration,ratio});
 onStatus("Accepted by "+p.label+". Job ID: "+job.id+". Waiting for generation to finish.");
 const started=Date.now();let wait=8000;
 while(Date.now()-started<timeoutMs){
  await sleep(wait);
  const result=await p.poll({key,id:job.id});
  const status=statusOf(result);const url=urlOf(result);
  onStatus(p.label+" · "+(status||"processing")+" · "+Math.floor((Date.now()-started)/1000)+"s · job "+job.id);
  if(["completed","success","succeeded","done"].includes(status)){
   if(!url)throw new Error("Provider marked the job complete but returned no video URL.");
   return {provider:p.id,kind:p.kind,jobId:job.id,url,result};
  }
  if(["failed","error","cancelled","canceled"].includes(status))throw new Error(result.error||result.message||result.data?.error||"Provider reported that generation failed.");
  wait=Math.min(Math.round(wait*1.35),20000);
 }
 const e=new Error("Generation is still pending after 15 minutes. Keep this job ID and check its status later: "+job.id);e.code="JOB_TIMEOUT";throw e;
}
window.CFProviderAdapters={providers:Object.values(providers).map(({id,label,kind})=>({id,label,kind})),run};
})();