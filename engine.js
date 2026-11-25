/* CINEMAFORGE Original Procedural Motion Engine — advanced scene pass
 * Local browser rendering only. No external video generator, pretrained weights, API or paid service.
 * This is procedural animation, not photorealistic learned text-to-video.
 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const canvas = $("cfRenderCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  const W = canvas.width, H = canvas.height, TAU = Math.PI * 2;
  const state = { running:false, chunks:[], recorder:null, lastUrl:null };
  const words = s => (s || "").toLowerCase();
  const pick = (p, list, fallback) => list.find(([re]) => re.test(p))?.[1] || fallback;
  function interpret(prompt) {
    const p = words(prompt);
    const palette = [["red", "#e34b4b"],["blue", "#438de0"],["green", "#43b879"],["gold|golden", "#e8b84e"],["purple", "#9865d5"],["white", "#f0eee7"],["black", "#242832"],["orange", "#ed8b3d"],["pink", "#e982ad"],["silver", "#c6d0dc"]];
    const color = palette.find(([k]) => new RegExp("\\b(?:"+k+")\\b").test(p))?.[1] || "#c6d0dc";
    const shape = pick(p, [[/rocket|spaceship|ship/, "rocket"],[/car|vehicle/, "car"],[/cube|box|square|robot/, "cube"],[/triangle|pyramid/, "triangle"],[/star/, "star"]], "orb");
    const motion = pick(p, [[/run|running|walk|walking/, "walk"],[/fly|flying|soar/, "fly"],[/fall|falling|drop/, "fall"],[/bounce|jump|leap/, "bounce"],[/spin|rotate|turn/, "spin"],[/rush|speed|fast/, "rush"]], "float");
    const scene = pick(p, [[/sunset|dusk|evening|twilight/, "sunset"],[/day|sunny|bright|morning/, "day"],[/space|galaxy|planet|stars|cosmos/, "space"],[/forest|woods|trees|jungle/, "forest"],[/ocean|sea|underwater|water|beach/, "ocean"],[/desert|sand|dunes/, "desert"],[/mountain|valley|cliff/, "mountain"],[/city|street|buildings|urban/, "city"]], "night");
    const colors = palette.filter(([k]) => new RegExp("\\b(?:"+k+")\\b").test(p)).map(x=>x[1]);
    const shapes = [...new Set([
      [/rocket|spaceship|ship/, "rocket"],[/car|vehicle/, "car"],[/cube|box|square|robot/, "cube"],[/triangle|pyramid/, "triangle"],[/star/, "star"],[/orb|sphere|ball|planet/, "orb"]
    ].filter(([re])=>re.test(p)).map(x=>x[1]))];
    const count = /\b(two|2|couple|pair)\b/.test(p) ? 2 : /\b(three|3|several|multiple|many|group)\b/.test(p) ? 3 : /\b(people|characters|objects|ships|cars|orbs)\b/.test(p) ? 2 : 1;
    const camera = pick(p, [[/shake|handheld/, "shake"],[/pan left|move left|camera left/, "left"],[/pan right|move right|camera right/, "right"],[/zoom out|pull back|wide shot/, "out"],[/zoom|close.?up|push in|dolly in/, "in"]], "steady");
    const weather = pick(p, [[/rain|rainy|storm|thunder/, "rain"],[/snow|snowy|blizzard/, "snow"],[/fog|mist|smoke|haze/, "fog"]], "clear");
    return { color, colors, shape, shapes, motion, scene, count, camera, weather, title: "" };
  }
  function gradient(top,bottom){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,top);g.addColorStop(1,bottom);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
  function hill(points, fill){ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(0,H);points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.lineTo(W,H);ctx.closePath();ctx.fill();}
  function background(t, scene) {
    const palettes = {
      night:["#07101f","#263b58"],day:["#4e9bc7","#dcebd9"],sunset:["#351d49","#ed895b"],
      space:["#03040e","#17113b"],forest:["#071b18","#28533a"],ocean:["#052b43","#087b91"],
      desert:["#6e3c2b","#e6a75e"], city:["#050817","#18264b"],mountain:["#101c31","#607b91"],city:["#10172b","#53647a"]
    };
    const [a,b]=palettes[scene]||palettes.night; gradient(a,b);
    if(scene==="space"||scene==="night"){for(let i=0;i<115;i++){let x=(i*97)%W,y=(i*53)%Math.floor(H*.72);ctx.globalAlpha=.3+.65*((i%7)/7);ctx.fillStyle="#fff";ctx.fillRect(x,y,((i%4)===0?2:1.3),((i%4)===0?2:1.3));}ctx.globalAlpha=1;}
    if(["day","sunset","desert","mountain"].includes(scene)){const sy=scene==="sunset"?H*.57:H*.27;const r=scene==="sunset"?38:29;const glow=ctx.createRadialGradient(W*.78,sy,4,W*.78,sy,100);glow.addColorStop(0,"#fff5c8aa");glow.addColorStop(1,"#fff5c800");ctx.fillStyle=glow;ctx.fillRect(W*.78-100,sy-100,200,200);ctx.fillStyle=scene==="sunset"?"#ffbd78":"#fff0b5";ctx.beginPath();ctx.arc(W*.78,sy,r,0,TAU);ctx.fill();}
    if(scene==="night"||scene==="forest"){ctx.fillStyle="#e7edff";ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(W*.78,H*.2,19,0,TAU);ctx.fill();ctx.globalAlpha=1;}
    if(scene==="mountain"||scene==="desert"){hill([[0,H*.68],[90,H*.35],[180,H*.62],[290,H*.28],[410,H*.65],[520,H*.32],[640,H*.63]],scene==="desert"?"#9d6545":"#34465f");hill([[0,H*.78],[130,H*.55],[240,H*.74],[390,H*.48],[510,H*.73],[640,H*.5]],scene==="desert"?"#d99a59":"#1c3049");}
    if(scene==="forest"){for(let i=0;i<13;i++){const x=i*57-8,h=90+(i*37)%100;ctx.fillStyle=i%2?"#102c24":"#0a211d";ctx.beginPath();ctx.moveTo(x,H*.82);ctx.lineTo(x-34,H*.82-h);ctx.lineTo(x+34,H*.82-h);ctx.closePath();ctx.fill();ctx.fillRect(x-4,H*.78,8,H*.22);}}
    if(scene==="ocean"){ctx.fillStyle="#9bd9df22";ctx.fillRect(0,H*.62,W,H*.38);for(let i=0;i<8;i++){let y=H*.68+i*17;ctx.strokeStyle="#a8e7ed44";ctx.lineWidth=2;ctx.beginPath();for(let x=0;x<=W;x+=16){let yy=y+Math.sin(x*.025+t*1.8+i)*4;x?ctx.lineTo(x,yy):ctx.moveTo(x,yy);}ctx.stroke();}}
    if(scene==="desert"){ctx.fillStyle="#f4c27a";ctx.beginPath();ctx.moveTo(0,H*.76);ctx.quadraticCurveTo(W*.4,H*.55,W,H*.77);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();}
    if(scene==="city"){for(let i=0;i<12;i++){let x=i*57,w=35+(i*13)%25,h=75+(i*29)%120;ctx.fillStyle=i%2?"#202b40":"#182438";ctx.fillRect(x,H*.78-h,w,h);for(let yy=H*.78-h+12;yy<H*.77;yy+=19)for(let xx=x+8;xx<x+w-4;xx+=14){ctx.fillStyle="#f5cf8055";ctx.fillRect(xx,yy,5,7);}}}
    if(scene==="forest"||scene==="mountain"||scene==="desert"){const haze=ctx.createLinearGradient(0,H*.48,0,H);haze.addColorStop(0,"#ffffff00");haze.addColorStop(1,"#ffffff12");ctx.fillStyle=haze;ctx.fillRect(0,H*.45,W,H*.55);}
  }
  function drawStar(x,y,r){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r:r*.42,px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.fill();}
  function drawShape(shape,s){
    if(shape==="cube"){ctx.fillRect(-s/2,-s/2,s,s);ctx.fillStyle="#ffffff35";ctx.fillRect(-s/2,-s/2,s,10);ctx.fillStyle="#00000022";ctx.fillRect(s*.25,-s/2,s*.25,s);}
    else if(shape==="triangle"){ctx.beginPath();ctx.moveTo(0,-s/1.3);ctx.lineTo(s/1.3,s/1.2);ctx.lineTo(-s/1.3,s/1.2);ctx.closePath();ctx.fill();}
    else if(shape==="star")drawStar(0,0,s/1.2);
    else if(shape==="rocket"){ctx.beginPath();ctx.moveTo(0,-s);ctx.quadraticCurveTo(s*.65,-s*.2,s*.35,s*.55);ctx.lineTo(-s*.35,s*.55);ctx.quadraticCurveTo(-s*.65,-s*.2,0,-s);ctx.fill();ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(0,-s*.1,10,0,TAU);ctx.fill();ctx.fillStyle="#ff9a42";ctx.beginPath();ctx.moveTo(-12,s*.5);ctx.lineTo(0,s*.95);ctx.lineTo(12,s*.5);ctx.fill();}
    else if(shape==="car"){ctx.fillRect(-s,-s*.25,s*2,s*.55);ctx.fillRect(-s*.45,-s*.65,s*.95,s*.45);ctx.fillStyle="#202532";ctx.beginPath();ctx.arc(-s*.55,s*.35,13,0,TAU);ctx.arc(s*.55,s*.35,13,0,TAU);ctx.fill();}
    else {ctx.beginPath();ctx.arc(0,0,s*.55,0,TAU);ctx.fill();ctx.fillStyle="#ffffff77";ctx.beginPath();ctx.arc(-s*.16,-s*.18,s*.13,0,TAU);ctx.fill();}
  }
  function subject(t,spec,index){
    const n=spec.count, spread=n===1?0:(index-(n-1)/2)*112;
    let x=W*.5+spread+Math.sin(t*1.25+index*.8)*W*.12;
    let y=H*.52+Math.sin(t*2+index)*H*.10;
    if(spec.motion==="fall")y=H*.12+((t*110+index*80)%(H*.7));
    if(spec.motion==="bounce")y=H*.56-Math.abs(Math.sin(t*2.8+index*.7))*H*.27;
    if(spec.motion==="walk")y=H*.62+Math.sin(t*8+index)*8;
    if(spec.motion==="fly"||spec.shape==="rocket")y=H*.34+Math.sin(t*2+index)*H*.12;
    if(spec.motion==="rush")x=((t*180+index*210)%(W+180))-90;
    const shape=spec.shapes[index%Math.max(1,spec.shapes.length)]||spec.shape;
    const color=spec.colors[index%Math.max(1,spec.colors.length)]||spec.color;
    const size=(shape==="car"?34:62)*(1+Math.sin(t*3+index)*.035);
    ctx.save();ctx.translate(x,y);if(spec.motion==="spin")ctx.rotate(t*2+index);if(spec.motion==="walk")ctx.rotate(Math.sin(t*8+index)*.08);
    ctx.shadowColor=color;ctx.shadowBlur=26;ctx.fillStyle=color;drawShape(shape,size);
    ctx.restore();
  }
  function particles(t, weather){
    if(weather==="clear")return;
    ctx.save();ctx.globalAlpha=.48;
    const count=weather==="rain"?100:weather==="snow"?55:32;
    for(let i=0;i<count;i++){let x=(i*83+t*(weather==="rain"?250:weather==="snow"?22:8))%W;let y=(i*47+t*(weather==="rain"?430:weather==="snow"?48:12))%H;
      if(weather==="rain"){ctx.strokeStyle="#b8d9ed";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-5,y+13);ctx.stroke();}
      else if(weather==="snow"){ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(x,y,1.8+(i%3),0,TAU);ctx.fill();}
      else{ctx.fillStyle="#b9c9d7";ctx.beginPath();ctx.arc(x,y,10+(i%5)*5,0,TAU);ctx.fill();}
    }ctx.restore();
  }
  function drawTitle(title){if(!title)return;ctx.save();ctx.fillStyle="#ffffff";ctx.font="600 24px system-ui";ctx.textAlign="center";ctx.shadowColor="#000";ctx.shadowBlur=9;ctx.fillText(title.slice(0,48),W/2,H-28);ctx.restore();}
  function renderFrame(seconds,spec,title){
    background(seconds,spec.scene);
    const t=seconds, zoom=spec.camera==="in"?1+Math.min(.16,t*.025):spec.camera==="out"?1.12-Math.min(.12,t*.02):1;
    const shake=spec.camera==="shake"?Math.sin(t*35)*3:0;
    const pan=spec.camera==="left"?-Math.min(48,t*7):spec.camera==="right"?Math.min(48,t*7):0;
    ctx.save();ctx.translate(W/2+pan+shake,H/2);ctx.scale(zoom,zoom);ctx.translate(-W/2,-H/2);
    for(let i=0;i<spec.count;i++)subject(t,spec,i);
    particles(t,spec.weather);ctx.restore();drawTitle(title);
    const vignette=ctx.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,H*.78);vignette.addColorStop(.55,"#00000000");vignette.addColorStop(1,"#00000055");ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
  }
  function setStatus(msg){$("cfEngineStatus").textContent=msg;}
  async function generate(){
    if(state.running)return;
    const prompt=$("mainPrompt")?.value.trim()||"";if(!prompt){setStatus("Enter a video description first.");return;}
    const duration=Number($("cfEngineDuration").value)||5,fps=24,total=Math.round(duration*fps),spec=interpret(prompt);
    state.running=true;$("cfGenerateBtn").disabled=true;$("cfDownloadBtn").style.pointerEvents="none";$("cfDownloadBtn").style.opacity=".55";
    setStatus("Building layered scene…");
    let stream;
    try{
      stream=canvas.captureStream(fps);let mime="video/webm;codecs=vp9";if(!MediaRecorder.isTypeSupported(mime))mime="video/webm";
      state.chunks=[];const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000});state.recorder=rec;
      rec.ondataavailable=e=>{if(e.data&&e.data.size)state.chunks.push(e.data);};
      const done=new Promise((resolve,reject)=>{rec.onstop=resolve;rec.onerror=()=>reject(new Error("Recorder error"));});
      rec.start(250);const start=performance.now();
      for(let frame=0;frame<total;frame++){
        renderFrame(frame/fps,spec,$("projectName")?.value||"CINEMAFORGE");
        if(frame%12===0){setStatus("Rendering advanced scene… "+Math.round(frame/total*100)+"%");await new Promise(r=>setTimeout(r,1));}
        const wait=start+(frame+1)*1000/fps-performance.now();if(wait>0)await new Promise(r=>setTimeout(r,wait));
      }
      rec.stop();await done;const blob=new Blob(state.chunks,{type:"video/webm"});
      if(state.lastUrl)URL.revokeObjectURL(state.lastUrl);state.lastUrl=URL.createObjectURL(blob);
      const a=$("cfDownloadBtn");a.href=state.lastUrl;a.download="cinemaforge-"+Date.now()+".webm";a.style.opacity="1";a.style.pointerEvents="auto";a.setAttribute("aria-disabled","false");
      setStatus("Advanced clip ready • "+duration+" sec • 24 fps • "+Math.round(blob.size/1024)+" KB. Download the WebM file.");
    }catch(err){setStatus("Rendering failed: "+err.message);if(state.recorder&&state.recorder.state!=="inactive")state.recorder.stop();}
    finally{if(stream)stream.getTracks().forEach(t=>t.stop());state.running=false;$("cfGenerateBtn").disabled=false;}
  }
  $("cfGenerateBtn").addEventListener("click",generate);
  const initial=interpret($("mainPrompt")?.value||"A silver orb floating in space");renderFrame(0,initial,$("projectName")?.value||"CINEMAFORGE");
  $("mainPrompt")?.addEventListener("input",()=>renderFrame(0,interpret($("mainPrompt").value),$("projectName").value||"CINEMAFORGE"));
})();