/* CINEMAFORGE Original Procedural Motion Engine
 * Runs locally in the browser. No external generator, model weights, API or paid service.
 * This first engine release renders prompt-guided procedural animation, not photorealistic AI video.
 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const canvas = $("cfRenderCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  const W = canvas.width, H = canvas.height;
  const state = { running:false, recording:false, chunks:[], recorder:null, lastUrl:null };
  const words = s => (s || "").toLowerCase();
  function interpret(prompt) {
    const p = words(prompt);
    const colors = [
      ["red", "#e34b4b"], ["blue", "#438de0"], ["green", "#43b879"],
      ["gold", "#e8b84e"], ["purple", "#9865d5"], ["white", "#f0eee7"],
      ["black", "#242832"], ["orange", "#ed8b3d"], ["pink", "#e982ad"]
    ];
    const color = (colors.find(([k]) => p.includes(k)) || ["silver", "#c6d0dc"])[1];
    let shape = "orb";
    if (/cube|box|square/.test(p)) shape = "cube";
    else if (/triangle|pyramid/.test(p)) shape = "triangle";
    else if (/star/.test(p)) shape = "star";
    else if (/ship|rocket/.test(p)) shape = "rocket";
    else if (/car|vehicle/.test(p)) shape = "car";
    let motion = "float";
    if (/run|running|walk|walking/.test(p)) motion = "walk";
    else if (/fly|flying|soar/.test(p)) motion = "fly";
    else if (/fall|falling|drop/.test(p)) motion = "fall";
    else if (/bounce|bouncing|jump/.test(p)) motion = "bounce";
    else if (/spin|rotate|turn/.test(p)) motion = "spin";
    let scene = "night";
    if (/sunset|dusk|evening/.test(p)) scene = "sunset";
    else if (/day|sunny|bright|morning/.test(p)) scene = "day";
    else if (/space|galaxy|planet|stars/.test(p)) scene = "space";
    else if (/forest|woods|trees/.test(p)) scene = "forest";
    else if (/ocean|sea|underwater|water/.test(p)) scene = "ocean";
    else if (/desert|sand/.test(p)) scene = "desert";
    return { color, shape, motion, scene };
  }
  function background(t, scene) {
    const gradients = {
      night:["#07101f","#182945"], day:["#4e9bc7","#d8e8d7"],
      sunset:["#351d49","#ed895b"], space:["#03040e","#17113b"],
      forest:["#071b18","#28533a"], ocean:["#052b43","#087b91"],
      desert:["#6e3c2b","#e6a75e"]
    };
    const [a,b] = gradients[scene] || gradients.night;
    const g = ctx.createLinearGradient(0,0,0,H); g.addColorStop(0,a); g.addColorStop(1,b);
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    if (scene === "space" || scene === "night") {
      for(let i=0;i<90;i++){const x=(i*97)%W,y=(i*53)%Math.floor(H*.72);ctx.globalAlpha=.35+.55*((i%7)/7);ctx.fillStyle="#fff";ctx.fillRect(x,y,2,2);}
      ctx.globalAlpha=1;
    }
    if(scene==="sunset"){}
    if(scene==="ocean"){ctx.fillStyle="#9bd9df22";ctx.fillRect(0,H*.68,W,H*.32);}
    if(scene==="forest"){for(let i=0;i<11;i++){let x=i*100+20;ctx.fillStyle="#06130f";ctx.beginPath();ctx.moveTo(x,H*.72);ctx.lineTo(x-48,H*.28);ctx.lineTo(x+48,H*.28);ctx.closePath();ctx.fill();ctx.fillRect(x-7,H*.68,14,H*.32);}}
    if(scene==="desert"){ctx.fillStyle="#f4c27a";ctx.beginPath();ctx.moveTo(0,H*.75);ctx.quadraticCurveTo(W*.4,H*.55,W,H*.77);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();}
  }
  function star(x,y,r,points=5){ctx.beginPath();for(let i=0;i<points*2;i++){let a=-Math.PI/2+i*Math.PI/points,rr=i%2?r:r*.42;let px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.fill();}
  function drawSubject(t, spec) {
    const x=W*.5+Math.sin(t*1.25)*W*.24;
    let y=H*.52+Math.sin(t*2)*H*.12;
    if(spec.motion==="fall") y=H*.12+((t*110)%(H*.7));
    if(spec.motion==="bounce") y=H*.56-Math.abs(Math.sin(t*2.8))*H*.27;
    if(spec.motion==="walk") y=H*.62+Math.sin(t*8)*8;
    if(spec.motion==="fly") y=H*.35+Math.sin(t*2)*H*.12;
    const s=68, pulse=1+Math.sin(t*3)*.05;
    ctx.save();ctx.translate(x,y);if(spec.motion==="spin")ctx.rotate(t*2);ctx.scale(pulse,pulse);
    ctx.shadowColor=spec.color;ctx.shadowBlur=28;ctx.fillStyle=spec.color;
    if(spec.shape==="cube"){ctx.fillRect(-s/2,-s/2,s,s);ctx.fillStyle="#ffffff33";ctx.fillRect(-s/2,-s/2,s,12);}
    else if(spec.shape==="triangle"){ctx.beginPath();ctx.moveTo(0,-s/1.3);ctx.lineTo(s/1.3,s/1.2);ctx.lineTo(-s/1.3,s/1.2);ctx.closePath();ctx.fill();}
    else if(spec.shape==="star"){star(0,0,s/1.2);}
    else if(spec.shape==="rocket"){ctx.beginPath();ctx.moveTo(0,-s);ctx.quadraticCurveTo(s*.65,-s*.2,s*.35,s*.55);ctx.lineTo(-s*.35,s*.55);ctx.quadraticCurveTo(-s*.65,-s*.2,0,-s);ctx.fill();ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(0,-s*.1,12,0,Math.PI*2);ctx.fill();ctx.fillStyle="#ff9a42";ctx.beginPath();ctx.moveTo(-12,s*.5);ctx.lineTo(0,s*.95);ctx.lineTo(12,s*.5);ctx.fill();}
    else if(spec.shape==="car"){ctx.fillRect(-s,-s*.25,s*2,s*.55);ctx.fillRect(-s*.45,-s*.65,s*.95,s*.45);ctx.fillStyle="#202532";ctx.beginPath();ctx.arc(-s*.55,s*.35,15,0,Math.PI*2);ctx.arc(s*.55,s*.35,15,0,Math.PI*2);ctx.fill();}
    else {ctx.beginPath();ctx.arc(0,0,s*.55,0,Math.PI*2);ctx.fill();ctx.fillStyle="#ffffff66";ctx.beginPath();ctx.arc(-s*.16,-s*.18,s*.13,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  function drawTitle(title) {
    if(!title)return;
    ctx.fillStyle="#ffffff";ctx.font="600 27px system-ui";ctx.textAlign="center";
    ctx.shadowColor="#000";ctx.shadowBlur=8;ctx.fillText(title.slice(0,48),W/2,H-42);ctx.shadowBlur=0;
  }
  function renderFrame(seconds, spec, title) {background(seconds,spec.scene);drawSubject(seconds,spec);drawTitle(title);}
  function setStatus(msg){$("cfEngineStatus").textContent=msg;}
  async function generate() {
    if(state.running)return;
    const prompt=$("mainPrompt")?.value.trim() || "";
    if(!prompt){setStatus("Enter a video description first.");return;}
    const duration=Number($("cfEngineDuration").value)||5;
    const fps=24, total=Math.round(duration*fps), spec=interpret(prompt);
    state.running=true;$("cfGenerateBtn").disabled=true;$("cfDownloadBtn").disabled=true;
    $("cfEngineStatus").textContent="Rendering your clip locally…";
    const stream=canvas.captureStream(fps);
    let mime="video/webm;codecs=vp9";
    if(!MediaRecorder.isTypeSupported(mime))mime="video/webm";
    try {
      state.chunks=[];
      const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000});
      state.recorder=rec;
      rec.ondataavailable=e=>{if(e.data&&e.data.size)state.chunks.push(e.data);};
      const done=new Promise(resolve=>rec.onstop=resolve);
      rec.start(250);
      const start=performance.now();
      for(let frame=0;frame<total;frame++){
        const elapsed=frame/fps;renderFrame(elapsed,spec,$("projectName")?.value || "CINEMAFORGE");
        if(frame%12===0){$("cfEngineStatus").textContent="Rendering… "+Math.round(frame/total*100)+"%";await new Promise(r=>setTimeout(r,1));}
        const target=start+(frame+1)*1000/fps,wait=target-performance.now();if(wait>0)await new Promise(r=>setTimeout(r,wait));
      }
      rec.stop();await done;stream.getTracks().forEach(t=>t.stop());
      const blob=new Blob(state.chunks,{type:"video/webm"});
      if(state.lastUrl)URL.revokeObjectURL(state.lastUrl);
      state.lastUrl=URL.createObjectURL(blob);
      const a=$("cfDownloadBtn");a.href=state.lastUrl;a.download="cinemaforge-"+Date.now()+".webm";a.style.opacity="1";a.style.pointerEvents="auto";a.setAttribute("aria-disabled","false");
      setStatus("Clip rendered. "+duration+" seconds • 24 fps • "+Math.round(blob.size/1024)+" KB. Download the WebM file.");
    } catch(err){setStatus("Rendering failed: "+err.message);}
    finally{state.running=false;$("cfGenerateBtn").disabled=false;}
  }
  $("cfGenerateBtn").addEventListener("click",generate);
  const spec=interpret($("mainPrompt")?.value||"A silver orb floating in space");
  renderFrame(0,spec,$("projectName")?.value||"CINEMAFORGE");
  $("mainPrompt")?.addEventListener("input",()=>renderFrame(0,interpret($("mainPrompt").value),$("projectName").value||"CINEMAFORGE"));
})();