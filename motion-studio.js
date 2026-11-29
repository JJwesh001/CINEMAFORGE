/* CINEMAFORGE Motion Studio
 * Browser-native 2D motion-graphics editor. No API key, external model, or CDN.
 * This creates genuine animated motion-graphics video; it is not learned photorealistic AI video.
 */
(()=>{
"use strict";
const $=id=>document.getElementById(id);
const canvas=$("cfMotionCanvas"),ctx=canvas?.getContext("2d");
if(!canvas||!ctx)return;
const W=1280,H=720;canvas.width=W;canvas.height=H;
const presets={cinematic:{bg1:"#081426",bg2:"#263d59",accent:"#e6bd78",label:"CINEMATIC"},travel:{bg1:"#183d55",bg2:"#7eb2bd",accent:"#f5d28b",label:"TRAVEL"},promo:{bg1:"#171426",bg2:"#49305c",accent:"#f1bb73",label:"PROMO"},explainer:{bg1:"#0e2730",bg2:"#225c60",accent:"#8de0c0",label:"EXPLAINER"},logo:{bg1:"#090d19",bg2:"#25324b",accent:"#eac477",label:"LOGO REVEAL"}};
const fresh=()=>({title:"A story worth telling",body:"Bring your idea to life.",duration:5,style:"cinematic",image:null,imageObj:null});
let scenes=[fresh()],active=0,playing=true,playhead=0,last=0,recording=false,downloadUrl=null;
const audioTracks={voiceover:null,music:null,sfx:null};
const status=$("cfMotionStatus");function say(s){if(status)status.textContent=s}
function current(){return scenes[active]}
function save(){try{localStorage.setItem("cf_motion_scenes_v1",JSON.stringify(scenes.map(({imageObj,...s})=>s)))}catch{say("Scene text saved, but browser storage is full. Remove an image or export your video before continuing.")}}
function setControls(){const s=current();$("cfMotionTitle").value=s.title;$("cfMotionBody").value=s.body;$("cfMotionDuration").value=String(s.duration);$("cfMotionStyle").value=s.style;$("cfMotionSceneCount").textContent="SCENE "+(active+1)+" / "+scenes.length;$("cfMotionPrev").disabled=active===0;$("cfMotionNext").disabled=active===scenes.length-1;const scrub=$("cfMotionScrub");if(scrub){scrub.max=String(s.duration);scrub.value=String(Math.min(playhead,s.duration))}}
function updateFromControls(){const s=current();s.title=$("cfMotionTitle").value;s.body=$("cfMotionBody").value;s.duration=Number($("cfMotionDuration").value)||5;s.style=$("cfMotionStyle").value;save();drawScene(s,playhead)}
function roundRect(x,y,w,h,r,fill){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill)ctx.fill()}
function textFit(text,x,y,max,font,color){ctx.font=font;ctx.fillStyle=color;ctx.textAlign="left";let str=String(text||"");while(ctx.measureText(str).width>max&&str.length>3)str=str.slice(0,-4)+"…";ctx.fillText(str,x,y)}
function cover(img,t){const z=1.04+Math.min(.13,t*.018),iw=img.width,ih=img.height,scale=Math.max(W/iw,H/ih)*z,w=iw*scale,h=ih*scale,drift=Math.sin(t*.35)*22;ctx.drawImage(img,(W-w)/2+drift,(H-h)/2,w,h)}
function person(x,y,s,t,color="#10131c"){
 const limb=(x1,y1,x2,y2,width)=>{ctx.lineWidth=width*s;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(x1*s+x,y1*s+y);ctx.lineTo(x2*s+x,y2*s+y);ctx.stroke()};
 ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y-92*s,17*s,0,Math.PI*2);ctx.fill();roundRect(x-13*s,y-74*s,26*s,54*s,9*s,true);
 limb(-7,-65,-23+Math.sin(t*7)*8,-33,7);limb(7,-65,23-Math.sin(t*7)*8,-33,7);limb(-7,-20,-11+Math.sin(t*7)*17,20,9);limb(7,-20,11-Math.sin(t*7)*17,20,9);ctx.restore()
}
function drawBackdrop(s,t){
 const p=presets[s.style]||presets.cinematic,g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,p.bg1);g.addColorStop(1,p.bg2);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 if(s.style==="travel"||s.style==="cinematic"){
  const sunX=s.style==="travel"?W*.78:W*.76,sunY=190+Math.sin(t*.4)*9,glow=ctx.createRadialGradient(sunX,sunY,10,sunX,sunY,180);glow.addColorStop(0,p.accent+"cc");glow.addColorStop(1,p.accent+"00");ctx.fillStyle=glow;ctx.fillRect(sunX-190,sunY-190,380,380);ctx.fillStyle=p.accent;ctx.beginPath();ctx.arc(sunX,sunY,48,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#142c3b";ctx.beginPath();ctx.moveTo(0,510);for(let x=0;x<=W;x+=80)ctx.lineTo(x,420+Math.sin(x*.008+t*.2)*55);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();ctx.fillStyle="#0a1926";ctx.beginPath();ctx.moveTo(0,590);for(let x=0;x<=W;x+=70)ctx.lineTo(x,520+Math.sin(x*.011+t*.15+1)*45);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
 }else if(s.style==="promo"){
  for(let i=0;i<8;i++){const a=t*.35+i*Math.PI/4,x=W*.73+Math.cos(a)*150,y=350+Math.sin(a)*120;ctx.fillStyle=p.accent+"33";ctx.beginPath();ctx.arc(x,y,10+(i%3)*6,0,Math.PI*2);ctx.fill()}
  ctx.save();ctx.translate(W*.73,350);ctx.rotate(t*.24);ctx.fillStyle=p.accent;roundRect(-100,-100,200,200,30,true);ctx.fillStyle="#fff";roundRect(-73,-73,146,146,20,true);ctx.restore();
 }else if(s.style==="explainer"){
  for(let i=0;i<7;i++){const x=100+i*180,y=400+Math.sin(t*1.4+i)*65;ctx.fillStyle=i%2?"#ffffff18":p.accent+"55";ctx.beginPath();ctx.arc(x,y,26+(i%3)*8,0,Math.PI*2);ctx.fill()}
  ctx.strokeStyle=p.accent+"88";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,560);ctx.bezierCurveTo(320,420,700,690,1280,470);ctx.stroke();
 }else if(s.style==="logo"){
  const r=90+Math.sin(t*1.8)*12;ctx.strokeStyle=p.accent+"88";ctx.lineWidth=3;ctx.beginPath();ctx.arc(W/2,H/2,r,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(W/2,H/2,r+28,0,Math.PI*2);ctx.stroke();
 }
 if(s.style==="cinematic")person(W*.73,615,.95,t);
 for(let i=0;i<42;i++){const x=(i*173+t*(12+i%5)*3)%(W+30)-15,y=(i*97+Math.sin(t*.7+i)*28)%(H-80);ctx.fillStyle=p.accent+(i%3?"28":"65");ctx.beginPath();ctx.arc(x,y,1.5+(i%3),0,Math.PI*2);ctx.fill()}
}
function drawScene(s,t){
 const p=presets[s.style]||presets.cinematic;
 if(s.imageObj&&s.imageObj.complete&&s.imageObj.naturalWidth){cover(s.imageObj,t);ctx.fillStyle="rgba(4,10,22,.48)";ctx.fillRect(0,0,W,H);const shade=ctx.createLinearGradient(0,H*.35,0,H);shade.addColorStop(0,"rgba(0,0,0,0)");shade.addColorStop(1,"rgba(0,0,0,.72)");ctx.fillStyle=shade;ctx.fillRect(0,0,W,H)}else drawBackdrop(s,t);
 const intro=Math.min(1,Math.max(0,t/.9)),outro=Math.min(1,Math.max(0,(s.duration-t)/.65)),alpha=Math.min(intro,outro);ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=p.accent;ctx.fillRect(82,478,58,5);ctx.textAlign="left";ctx.shadowColor="#0009";ctx.shadowBlur=18;textFit(s.title,82,555,1050,"700 58px system-ui, sans-serif","#fff");textFit(s.body,84,612,1030,"400 27px system-ui, sans-serif","#e5eaf2");ctx.shadowBlur=0;ctx.font="700 14px system-ui";ctx.fillStyle=p.accent;ctx.fillText(p.label,84,440);ctx.restore();
 ctx.fillStyle="#ffffff55";ctx.fillRect(82,670,1116,2);ctx.fillStyle=p.accent;ctx.fillRect(82,670,1116*Math.min(1,t/s.duration),3);
}
function drawSceneNow(){drawScene(current(),playhead);$("cfMotionTime").textContent=playhead.toFixed(1)+"s / "+Number(current().duration).toFixed(1)+"s";const scrub=$("cfMotionScrub");if(scrub)scrub.value=String(playhead)}
function frame(now){if(!last)last=now;const dt=Math.min(.05,(now-last)/1000);last=now;if(playing&&!recording){playhead+=dt;if(playhead>=current().duration){if(active<scenes.length-1){active++;playhead=0;setControls()}else{active=0;playhead=0;setControls()}}drawSceneNow()}requestAnimationFrame(frame)}
function seek(v){playhead=Math.max(0,Math.min(current().duration,Number(v)||0));drawSceneNow()}
$("cfMotionPrev").onclick=()=>{if(active>0){active--;playhead=0;setControls();drawSceneNow()}};
$("cfMotionNext").onclick=()=>{if(active<scenes.length-1){active++;playhead=0;setControls();drawSceneNow()}};
$("cfMotionAdd").onclick=()=>{scenes.push({...fresh(),title:"A new moment",style:current().style});active=scenes.length-1;playhead=0;setControls();save();drawSceneNow();say("New scene added to your storyboard.")};
$("cfMotionRemove").onclick=()=>{if(scenes.length>1){scenes.splice(active,1);active=Math.max(0,active-1);playhead=0;setControls();save();drawSceneNow();say("Scene removed.")}};
["cfMotionTitle","cfMotionBody","cfMotionDuration","cfMotionStyle"].forEach(id=>$(id).addEventListener("input",updateFromControls));
$("cfMotionPlay").onclick=()=>{playing=!playing;$("cfMotionPlay").textContent=playing?"Pause preview":"Play preview";last=0};
$("cfMotionScrub").oninput=e=>{playing=false;$("cfMotionPlay").textContent="Play preview";seek(e.target.value)};
$("cfMotionImage").onchange=e=>{const f=e.target.files?.[0];if(!f)return;if(!f.type.startsWith("image/")){say("Choose an image file.");return}const reader=new FileReader();if(f.size>2*1024*1024){say("Please choose an image smaller than 2 MB so the storyboard can be saved locally.");return}reader.onload=()=>{const img=new Image();img.onload=()=>{current().imageObj=img;current().image=reader.result;save();drawSceneNow();say("Image added and saved. It will receive cinematic pan-and-zoom motion in the rendered scene.")};img.src=reader.result};reader.readAsDataURL(f)};
$("cfMotionTemplate").onchange=e=>{const v=e.target.value;scenes=[{...fresh(),style:v,title:v==="travel"?"Explore somewhere extraordinary":v==="promo"?"Made to stand out":v==="explainer"?"A simple idea, clearly told":v==="logo"?"Your brand. Your moment.":"A story worth telling"}];active=0;playhead=0;setControls();save();drawSceneNow();say("Template loaded. Edit the title and description to make it yours.")};
function attachAudioInput(inputId,trackName,loop=false){
  const input=$(inputId);if(!input)return;
  input.addEventListener("change",event=>{
    const file=event.target.files?.[0];if(!file)return;
    if(!file.type.startsWith("audio/")){say("Choose a supported audio file.");return}
    if(file.size>20*1024*1024){say("Choose an audio file smaller than 20 MB.");return}
    if(audioTracks[trackName]?.url)URL.revokeObjectURL(audioTracks[trackName].url);
    audioTracks[trackName]={url:URL.createObjectURL(file),loop,name:file.name};
    const active=Object.entries(audioTracks).filter(([,track])=>track).map(([name,track])=>name+": "+track.name);
    const audioStatus=$("cfMotionAudioStatus");if(audioStatus)audioStatus.textContent="Selected: "+active.join(" • ");
    say(trackName+" audio added. It will be mixed into the next export.");
  });
}
attachAudioInput("cfMotionVoiceover","voiceover");
attachAudioInput("cfMotionMusic","music",true);
attachAudioInput("cfMotionSfx","sfx");
$("cfMotionExport").onclick=async()=>{
 if(recording)return;if(!canvas.captureStream||!window.MediaRecorder){say("Video export is not supported in this browser. Try Chrome on desktop.");return}
 recording=true;playing=true;active=0;playhead=0;setControls();last=0;
 const total=scenes.reduce((n,s)=>n+Math.max(1,Number(s.duration)||5),0),stream=canvas.captureStream(30),chunks=[];let rec,audioContext=null,audioElements=[];
 try{
  const selected=Object.entries(audioTracks).filter(([,track])=>track);
  if(selected.length){
   const AudioContextClass=window.AudioContext||window.webkitAudioContext;
   if(!AudioContextClass)throw new Error("This browser does not support audio mixing.");
   audioContext=new AudioContextClass();
   const destination=audioContext.createMediaStreamDestination();
   for(const [name,track] of selected){
    const element=new Audio(track.url);element.loop=track.loop;element.preload="auto";
    const source=audioContext.createMediaElementSource(element),gain=audioContext.createGain();
    const volumeId=name==="voiceover"?"cfMotionVoiceVolume":name==="music"?"cfMotionMusicVolume":"cfMotionSfxVolume";
    gain.gain.value=Number($(volumeId)?.value??1);
    source.connect(gain).connect(destination);audioElements.push(element);
   }
   destination.stream.getAudioTracks().forEach(track=>stream.addTrack(track));
   await audioContext.resume();
  }
  const mime=MediaRecorder.isTypeSupported("video/webm;codecs=vp9")?"video/webm;codecs=vp9":"video/webm";
  rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8000000});
  const stopped=new Promise((resolve,reject)=>{rec.onstop=resolve;rec.onerror=()=>reject(new Error("Browser recorder failed."))});
  rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
  rec.start(500);
  await Promise.all(audioElements.map(element=>element.play()));
  const startTime=performance.now();let elapsed=0;
  while(elapsed<total){elapsed=(performance.now()-startTime)/1000;let remain=elapsed,idx=0;while(idx<scenes.length-1&&remain>=scenes[idx].duration){remain-=scenes[idx].duration;idx++}active=idx;playhead=Math.min(scenes[idx].duration,remain);drawSceneNow();$("cfMotionSceneCount").textContent="RENDERING "+(idx+1)+"/"+scenes.length;say("Rendering video and audio • "+Math.min(100,Math.round(elapsed/total*100))+"%");await new Promise(r=>setTimeout(r,33))}
  rec.stop();await stopped;const blob=new Blob(chunks,{type:"video/webm"});if(!blob.size)throw new Error("The browser returned an empty video.");if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=URL.createObjectURL(blob);const a=document.createElement("a");a.href=downloadUrl;a.download="cinemaforge-motion-"+Date.now()+".webm";a.click();say("Video exported successfully • "+total.toFixed(1)+" seconds • "+Math.round(blob.size/1024)+" KB, including selected audio tracks.");
 }catch(e){if(rec&&rec.state!=="inactive"){try{rec.stop()}catch{}}say("Export failed: "+e.message)}
 finally{recording=false;audioElements.forEach(element=>{element.pause();element.currentTime=0});if(audioContext)await audioContext.close().catch(()=>{});stream.getTracks().forEach(t=>t.stop());active=0;playhead=0;setControls();drawSceneNow()}
};
try{const v=JSON.parse(localStorage.getItem("cf_motion_scenes_v1")||"null");if(Array.isArray(v)&&v.length){scenes=v.map(s=>({...fresh(),...s,imageObj:null}));scenes.forEach(s=>{if(s.image){const img=new Image();img.onload=()=>drawSceneNow();img.src=s.image;s.imageObj=img}})}}catch{}
setControls();drawSceneNow();requestAnimationFrame(frame);say("Motion Studio ready • animated preview running • add your own images, scenes and text.");
})();