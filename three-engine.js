/* CINEMAFORGE general procedural 3D scene engine. Not a trained video model. */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";
(()=>{
const canvas=document.getElementById("cf3dCanvas"),status=document.getElementById("cfEngineStatus"),button=document.getElementById("cfGenerateBtn");if(!canvas||!button)return;
let renderer,scene,camera,actors=[],objects=[],chunks=[],url=null,recorder;
const say=s=>{if(status)status.textContent=s},M=(c,r=.8,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
function mesh(p,g,m,pos){const o=new THREE.Mesh(g,m);o.position.set(...pos);o.castShadow=true;o.receiveShadow=true;p.add(o);return o}
function ball(p,s,m,pos){const o=mesh(p,new THREE.SphereGeometry(1,24,16),m,pos);o.scale.set(...s);return o}
function box(p,s,m,pos){return mesh(p,new THREE.BoxGeometry(...s),m,pos)}
function limb(p,a,b,r,m){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A);const o=mesh(p,new THREE.CapsuleGeometry(r,Math.max(.01,d.length()-2*r),4,10),m,A.clone().add(B).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o}
function group(p,pos=[0,0,0]){const g=new THREE.Group();g.position.set(...pos);p.add(g);return g}
function clear(){for(const o of objects)scene.remove(o);objects=[];actors=[]}
function keep(o){objects.push(o);return o}
function makeWorld(prompt){
 clear();const p=prompt.toLowerCase();let env="city",sky="#91b6ce",ground="#67735b";
 if(/space|galaxy|planet|mars|moon/.test(p)){env="space";sky="#050817";ground="#29283a"}
 else if(/ocean|sea|underwater|beach|waves/.test(p)){env="ocean";sky="#75b4cf";ground="#277d91"}
 else if(/desert|sahara|dune/.test(p)){env="desert";sky="#e6a66d";ground="#c99a58"}
 else if(/forest|jungle|woods/.test(p)){env="forest";sky="#789a8c";ground="#365b3d"}
 else if(/mountain|valley|cave|cliff/.test(p)){env="mountain";sky="#8999ad";ground="#62636a"}
 else if(/bedroom|room|kitchen|office|house|apartment/.test(p)){env="room";sky="#8794a8";ground="#806d5d"}
 else if(/park|garden|playground/.test(p)){env="park";sky="#a8c9dc";ground="#6f9958"}
 scene.background=new THREE.Color(sky);scene.fog=new THREE.Fog(sky,24,env==="space"?100:65);
 const floor=mesh(scene,new THREE.PlaneGeometry(180,180),M(ground),[0,-.06,0]);floor.rotation.x=-Math.PI/2;keep(floor);
 if(env==="city"){for(let i=0;i<18;i++){let h=4+Math.random()*13;keep(box(scene,[2.3,h,2.4],M(["#586b82","#7d8794","#4c596d"][i%3]),[(i-9)*3,h/2,-13-Math.random()*12]))}}
 if(env==="room"){for(let x of [-9,9])keep(box(scene,[.18,6,18],M("#b9a58d"),[x,3,0]));keep(box(scene,[18,6,.18],M("#b9a58d"),[0,3,-9]))}
 if(["park","forest"].includes(env)){for(let i=0;i<20;i++){let x=(Math.random()-.5)*34,z=-4-Math.random()*28;keep(mesh(scene,new THREE.CylinderGeometry(.13,.2,2.2,8),M("#604832"),[x,1,z]));keep(ball(scene,[1.1,1.35,1.05],M("#43804a"),[x,2.5,z]))}}
 if(env==="mountain"){for(let i=0;i<9;i++)keep(mesh(scene,new THREE.ConeGeometry(4,12+Math.random()*7,5),M("#68717d"),[(i-4)*5,5,-18-Math.random()*18]))}
 if(env==="desert"){for(let i=0;i<8;i++)keep(ball(scene,[7,1.2,3],M("#d4a45e"),[(i-4)*7,.1,-10-i*3]))}
 if(env==="space"){for(let i=0;i<90;i++)keep(ball(scene,[.025,.025,.025],M("#fff",.3),[(Math.random()-.5)*75,Math.random()*30-2,-15-Math.random()*45]));keep(ball(scene,[5,5,5],M("#9d725e"),[10,1,-28]))}
 if(env==="ocean"){const water=mesh(scene,new THREE.PlaneGeometry(180,180),new THREE.MeshStandardMaterial({color:"#258ba4",roughness:.25,transparent:true,opacity:.86}),[0,.02,0]);water.rotation.x=-Math.PI/2;keep(water)}
 const light=new THREE.HemisphereLight("#e7f1ff","#4d463b",2.1);keep(light);const sun=new THREE.DirectionalLight("#fff0d5",3);sun.position.set(-5,10,7);sun.castShadow=true;keep(sun);
 const isHuman=/batman|superhero|person|people|man|woman|girl|boy|character|soldier|warrior|astronaut|pilot|dancer|chef|doctor/.test(p);
 if(isHuman){
  const root=group(scene),skin=M("#986b52"),cloth=M(/yellow|gold/.test(p)?"#e5bd35":/red/.test(p)?"#a83232":"#344f79"),dark=M("#25232a");
  ball(root,[.32,.48,.2],cloth,[0,1.48,0]);ball(root,[.22,.25,.18],cloth,[0,1.03,0]);const head=ball(root,[.24,.29,.23],skin,[0,2.12,0]);ball(root,[.25,.12,.24],dark,[0,2.34,-.015]);
  const joints=[];for(const side of [-1,1]){const arm=group(root,[side*.34,1.78,0]);limb(arm,[0,0,0],[side*.1,-.43,.04],.075,skin);limb(arm,[side*.1,-.43,.04],[side*.05,-.78,.18],.06,skin);joints.push({g:arm,side,type:"arm"});const leg=group(root,[side*.15,.96,0]);limb(leg,[0,0,0],[0,-.48,.02],.09,cloth);limb(leg,[0,-.48,.02],[0,-.91,.12],.065,dark);joints.push({g:leg,side,type:"leg"})}
  actors.push({root,kind:"human",joints,head});
 }else if(/car|truck|bus|motorcycle|vehicle|taxi/.test(p)){
  const root=group(scene),body=M(/red/.test(p)?"#b52f32":"#3b7fae",.3,.35);box(root,[2.5,.65,1.2],body,[0,.72,0]);box(root,[1.15,.55,1.05],M("#91b6c9",.2),[.1,1.25,0]);for(let x of [-.8,.8])for(let z of [-.65,.65]){let w=mesh(root,new THREE.CylinderGeometry(.27,.27,.16,20),M("#17191e"),[x,.35,z]);w.rotation.x=Math.PI/2}actors.push({root,kind:"vehicle"});
 }else if(/dog|cat|horse|lion|tiger|elephant|bird|eagle|wolf|bear|dragon|dinosaur/.test(p)){
  const root=group(scene),fur=M("#9a704b");ball(root,[.68,.42,.32],fur,[0,.9,0]);ball(root,[.28,.28,.26],fur,[.55,1.12,0]);for(let x of [-.4,.4])for(let z of [-.2,.2])limb(root,[x,.75,z],[x,.12,z],.09,fur);actors.push({root,kind:"animal"});
 }else{const root=ball(scene,[.65,.65,.65],M("#d7a93e"),[0,1,0]);actors.push({root,kind:"object"})}
 if(/sandwich/.test(p)){const g=group(scene,[.42,1.4,.55]);box(g,[.62,.12,.34],M("#d6a45c"),[0,0,0]);box(g,[.56,.07,.3],M("#47713a"),[0,.08,0]);box(g,[.62,.12,.34],M("#d6a45c"),[0,.16,0]);keep(g)}
 if(/book/.test(p)){const g=group(scene);box(g,[.48,.07,.58],M("#743f32"),[0,1.1,0]);box(g,[.44,.02,.54],M("#f1e5c8"),[0,1.15,0]);keep(g)}
 if(/fly|flying|soar|hover/.test(p))for(const a of actors)a.root.position.y=2.4;
 say("3D scene built • "+env+" environment • "+actors.length+" subject(s).");
}
function init(){scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(38,16/9,.1,150);renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(960,540,false);renderer.shadowMap.enabled=true;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;window.addEventListener("resize",()=>{if(renderer){let w=canvas.clientWidth||960;renderer.setSize(w,w*9/16,false);camera.aspect=16/9;camera.updateProjectionMatrix()}})}
function frame(t,p){for(const a of actors){if(a.kind==="human"){for(const j of a.joints){let amp=/run|walk|flying|fly/.test(p.toLowerCase())?.65:.1;j.g.rotation.x=Math.sin(t*5+(j.side>0?Math.PI:0))*amp*(j.type==="arm"?.7:1)}a.head.rotation.y=Math.sin(t)*.06;if(/fly|flying|hover/.test(p.toLowerCase()))a.root.position.y=2.4+Math.sin(t*2)*.2;else if(/walk|run/.test(p.toLowerCase()))a.root.position.x=Math.sin(t*1.6)*.9}else if(a.kind==="vehicle"){a.root.position.x=Math.sin(t*1.2)*1.5;a.root.rotation.y=Math.sin(t)*.1}else if(a.kind==="animal"){a.root.position.x=Math.sin(t*1.5)*.55;a.root.position.y=Math.abs(Math.sin(t*4))*.08}else a.root.rotation.y=t*.7}camera.position.set(Math.sin(t*.22)*.8,4.1+Math.sin(t*.45)*.12,12);camera.lookAt(0,1.2,0);renderer.render(scene,camera)}
async function generate(prompt,duration){let capture;try{if(!renderer)init();say("Interpreting prompt and building 3D world…");makeWorld(prompt);let seconds=Math.max(1,Number(duration)||5),fps=24,total=Math.ceil(seconds*fps);frame(0,prompt);capture=renderer.domElement.captureStream(fps);chunks=[];let mime=MediaRecorder.isTypeSupported("video/webm;codecs=vp9")?"video/webm;codecs=vp9":"video/webm";recorder=new MediaRecorder(capture,{mimeType:mime,videoBitsPerSecond:6500000});let stopped=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(new Error("Recording failed"))});recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};recorder.start(250);let start=performance.now();for(let i=0;i<total;i++){frame(i/fps,prompt);if(i%24===0){say("Rendering animated 3D scene • "+Math.round(i/total*100)+"%");await new Promise(r=>setTimeout(r,0))}let wait=start+(i+1)*1000/fps-performance.now();if(wait>0)await new Promise(r=>setTimeout(r,wait))}recorder.stop();await stopped;capture.getTracks().forEach(t=>t.stop());let blob=new Blob(chunks,{type:"video/webm"});if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);let link=document.getElementById("cfDownloadBtn");link.href=url;link.download="cinemaforge-3d-"+Date.now()+".webm";link.style.opacity="1";link.style.pointerEvents="auto";link.setAttribute("aria-disabled","false");say("3D animated clip ready • "+seconds+" sec • 24 fps • "+Math.round(blob.size/1024)+" KB")}catch(err){if(capture)capture.getTracks().forEach(t=>t.stop());say("3D renderer error: "+err.message)}}
window.CF3D={generate};
})();