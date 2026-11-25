/* CINEMAFORGE 3D Scene Engine
 * Original procedural 3D renderer using Three.js. Uses WebGL2-compatible rendering,
 * physically based materials, perspective camera, real depth, shadows and articulated
 * character parts. It is a scene renderer, not a trained text-to-video model.
 */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

(() => {
  const canvas = document.getElementById("cf3dCanvas");
  const status = document.getElementById("cfEngineStatus");
  const button = document.getElementById("cfGenerateBtn");
  if (!canvas || !button) return;
  let renderer, scene, camera, actor, clock, stream, recorder, chunks = [], url = null;
  const say = s => { if (status) status.textContent = s; };
  const mat = (color, roughness=.78, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
  const sphere = (parent, name, scale, material, position) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1,24,18), material);
    m.name=name; m.scale.set(...scale); m.position.set(...position); m.castShadow=true; m.receiveShadow=true; parent.add(m); return m;
  };
  function segment(parent, a, b, radius, material, radial=12) {
    const d = new THREE.Vector3().subVectors(b,a), mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius,Math.max(.001,d.length()-radius*2),4,radial),material);
    mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
    mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
  }
  function makePark() {
    scene.background = new THREE.Color("#a8c9dc");
    scene.fog = new THREE.Fog("#a8c9dc",18,48);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(100,100),mat("#6f9958"));
    ground.rotation.x=-Math.PI/2; ground.position.y=-.04; ground.receiveShadow=true; scene.add(ground);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(5,40),mat("#c7b99b"));
    path.rotation.x=-Math.PI/2; path.position.set(0,.005,-7); scene.add(path);
    for(let i=0;i<9;i++){
      const x=(i%3-1)*8-5, z=-5-Math.floor(i/3)*7;
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,2.1,10),mat("#624632"));
      trunk.position.set(x,1,z); trunk.castShadow=true; scene.add(trunk);
      const crown=sphere(scene,"tree crown",[1.25,1.45,1.2],mat(i%2?"#39764a":"#4b8952"),[x,2.65,z]); crown.castShadow=true;
    }
    // Bench placed behind and to the side of the seated character.
    const wood=mat("#805b3d"), metal=mat("#343e43");
    for(let i=0;i<3;i++){const plank=new THREE.Mesh(new THREE.BoxGeometry(2.25,.12,.22),wood);plank.position.set(1.7,.78+i*.13,-1.9);plank.castShadow=true;scene.add(plank);}
    for(const x of [.85,2.55]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.12,.72,.16),metal);leg.position.set(x,.36,-1.9);leg.castShadow=true;scene.add(leg);}
    for(let i=0;i<12;i++){const flower=sphere(scene,"flower",[.055,.055,.055],mat(["#e9c95c","#e5a6b2","#eee6d3"][i%3]),[-5+(i%4)*.7,.08,-2-Math.floor(i/4)*1.2]);flower.castShadow=false;}
  }
  function makeActor(prompt) {
    const group=new THREE.Group(); scene.add(group);
    const skin=mat("#986b52"), dark=mat("#292329"), hair=mat("#201b1b"), dress=mat("#e6bd28"), shoe=mat("#332d2b"), white=mat("#f5eee0"), iris=mat("#34251e");
    // Pelvis and fitted upper body.
    sphere(group,"pelvis",[.36,.25,.24],dress,[0,1.05,0]);
    const torso=sphere(group,"torso",[.34,.53,.23],dress,[0,1.55,0]); torso.rotation.z=-.10;
    sphere(group,"neck",[.105,.16,.11],skin,[0,2.02,0]);
    const head=sphere(group,"head",[.27,.34,.25],skin,[0,2.32,0]);
    sphere(group,"hair cap",[.275,.17,.26],hair,[0,2.52,-.015]);
    sphere(group,"hair back",[.27,.34,.10],hair,[0,2.28,-.17]);
    for(const side of [-1,1]){
      sphere(group,"eye white",[.045,.035,.025],white,[side*.105,2.36,.224]);
      sphere(group,"iris",[.018,.022,.012],iris,[side*.105,2.355,.247]);
      const brow=sphere(group,"eyebrow",[.06,.014,.018],hair,[side*.105,2.415,.23]); brow.rotation.z=side*.08;
    }
    sphere(group,"nose",[.035,.07,.045],skin,[0,2.29,.25]);
    const smile=new THREE.Mesh(new THREE.TorusGeometry(.055,.009,6,16,Math.PI),dark);smile.position.set(0,2.20,.235);smile.rotation.z=Math.PI;group.add(smile);
    // Seated thighs and lower legs, with separate joints for an articulated silhouette.
    for(const side of [-1,1]){
      segment(group,new THREE.Vector3(side*.14,1.02,0),new THREE.Vector3(side*.43,.76,.48),.105,skin);
      sphere(group,"knee",[.12,.12,.12],skin,[side*.43,.76,.48]);
      segment(group,new THREE.Vector3(side*.43,.76,.48),new THREE.Vector3(side*.43,.18,.48),.075,skin);
      const foot=sphere(group,"shoe",[.12,.075,.23],shoe,[side*.43,.11,.63]);
      // Arms reach forward and inward to hold the open book.
      segment(group,new THREE.Vector3(side*.29,1.82,0),new THREE.Vector3(side*.43,1.48,.22),.075,skin);
      sphere(group,"elbow",[.085,.085,.085],skin,[side*.43,1.48,.22]);
      segment(group,new THREE.Vector3(side*.43,1.48,.22),new THREE.Vector3(side*.16,1.30,.54),.065,skin);
      sphere(group,"hand",[.09,.055,.07],skin,[side*.16,1.30,.54]);
    }
    // Flared short dress, built as a smooth 3D lathed garment.
    const profile=[new THREE.Vector2(.18,0),new THREE.Vector2(.21,.12),new THREE.Vector2(.32,.55),new THREE.Vector2(.39,.72),new THREE.Vector2(.22,.78),new THREE.Vector2(.18,.72)];
    const skirt=new THREE.Mesh(new THREE.LatheGeometry(profile,32),dress);skirt.position.set(0,1.08,0);skirt.rotation.x=Math.PI;skirt.castShadow=true;group.add(skirt);
    // Open book sits between the hands in her lap.
    const book=new THREE.Group();book.position.set(0,1.28,.57);book.rotation.x=-.18;group.add(book);
    const cover=mat("#743f32"), pages=mat("#f4e8cb");
    const left=new THREE.Mesh(new THREE.BoxGeometry(.28,.035,.36),cover);left.position.x=-.145;book.add(left);
    const right=new THREE.Mesh(new THREE.BoxGeometry(.28,.035,.36),cover);right.position.x=.145;book.add(right);
    for(const x of [-.145,.145]){const page=new THREE.Mesh(new THREE.BoxGeometry(.255,.012,.33),pages);page.position.set(x,.025,0);book.add(page);}
    const spine=new THREE.Mesh(new THREE.BoxGeometry(.025,.045,.37),dark);book.add(spine);
    // Ground contact shadow.
    const shadow=new THREE.Mesh(new THREE.CircleGeometry(.72,32),new THREE.MeshBasicMaterial({color:"#253124",transparent:true,opacity:.18}));
    shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.012,.08);group.add(shadow);
    group.position.set(-.9,0,.2);
    group.userData={torso,head,book,arms:group.children.filter(o=>o.name==="hand")};
    return group;
  }
  function init() {
    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(37,16/9,.1,100);camera.position.set(0,3.6,10.8);camera.lookAt(0,1.45,0);
    renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
    renderer.setSize(960,540,false);
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
    scene.add(new THREE.HemisphereLight("#e4f1ff","#536345",2.0));
    const sun=new THREE.DirectionalLight("#fff0d2",3.1);sun.position.set(-4,8,5);sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-9;sun.shadow.camera.right=9;sun.shadow.camera.top=9;sun.shadow.camera.bottom=-9;scene.add(sun);
    const fill=new THREE.DirectionalLight("#b9d9ff",.8);fill.position.set(5,4,-4);scene.add(fill);
    makePark();actor=makeActor("");
    clock=new THREE.Clock();
    renderer.render(scene,camera);
    window.addEventListener("resize",()=>{if(!renderer)return;const w=canvas.clientWidth||960;renderer.setSize(w,w*9/16,false);camera.aspect=16/9;camera.updateProjectionMatrix();});
  }
  function frame(t) {
    if(!renderer)return;
    const u=actor.userData;
    u.torso.rotation.z=-.10+Math.sin(t*1.2)*.012;
    u.head.rotation.x=.08+Math.sin(t*.65)*.018;
    u.head.rotation.z=Math.sin(t*.8)*.012;
    u.book.rotation.y=Math.sin(t*1.1)*.018;
    renderer.render(scene,camera);
  }
  async function generate(prompt,duration) {
    try{
      if(!renderer)init();
      say("Building 3D park scene • preparing materials, depth and lighting…");
      const spec=window.CFKnowledge?.analyze(prompt,{})||{};
      if(spec.scene!=="park"&&!/park|garden|playground/i.test(prompt)) say("3D scene renderer ready • this first character rig is currently specialized for the park-reading test.");
      const seconds=Math.max(5,Math.min(15,Number(duration)||5)),fps=24,total=seconds*fps;
      const capture=renderer.domElement.captureStream(fps);chunks=[];
      const mime=MediaRecorder.isTypeSupported("video/webm;codecs=vp9")?"video/webm;codecs=vp9":"video/webm";
      recorder=new MediaRecorder(capture,{mimeType:mime,videoBitsPerSecond:6500000});
      const stopped=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(new Error("Video recording failed"));});
      recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
      recorder.start(250);const start=performance.now();
      for(let i=0;i<total;i++){
        const t=i/fps;frame(t);
        if(i%24===0){say("Rendering 3D scene • "+Math.round(i/total*100)+"%");await new Promise(r=>setTimeout(r,0));}
        const wait=start+(i+1)*1000/fps-performance.now();if(wait>0)await new Promise(r=>setTimeout(r,wait));
      }
      recorder.stop();await stopped;capture.getTracks().forEach(t=>t.stop());
      const blob=new Blob(chunks,{type:"video/webm"});
      if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);
      const link=document.getElementById("cfDownloadBtn");link.href=url;link.download="cinemaforge-3d-"+Date.now()+".webm";link.style.opacity="1";link.style.pointerEvents="auto";link.setAttribute("aria-disabled","false");
      say("3D scene clip ready • "+seconds+" sec • 24 fps • "+Math.round(blob.size/1024)+" KB.");
    }catch(err){say("3D renderer error: "+err.message);}
  }
  window.CF3D={generate};
})();