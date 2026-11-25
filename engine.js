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
  // Prompt understanding: normalize language, identify scene intent and combine independent details.
  function interpret(prompt) {
    const p = words(prompt).replace(/[’']/g, "").replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
    const has = re => re.test(p);
    const palette = [["red", "#e34b4b"],["blue|cyan|turquoise", "#438de0"],["green|emerald", "#43b879"],["gold|golden|yellow", "#e8b84e"],["purple|violet", "#9865d5"],["white", "#f0eee7"],["black", "#242832"],["orange", "#ed8b3d"],["pink", "#e982ad"],["silver|grey|gray", "#c6d0dc"]];
    const color = palette.find(([k]) => has(new RegExp("\\b(?:"+k+")\\b")))?.[1] || "#c6d0dc";
    const shapeRules = [[/person|people|man|woman|girl|boy|child|human|character|warrior|traveler|astronaut/, "person"],[/rocket|spaceship|space ship/, "rocket"],[/car|vehicle|sports car|taxi/, "car"],[/robot|android|cube|box|square/, "cube"],[/triangle|pyramid/, "triangle"],[/star/, "star"],[/orb|sphere|ball|planet/, "orb"]];
    const shapes = [...new Set(shapeRules.filter(([re])=>re.test(p)).map(x=>x[1]))];
    if(/batman|superhero|caped vigilante|masked hero/.test(p) && !shapes.includes("person"))shapes.unshift("person");
    const shape = shapes[0] || "orb";
    const motion = pick(p, [
      [/sprint|running|run|walk|walking|stroll|march/, "walk"],
      [/fly|flying|soar|glide|hover|take off/, "fly"],
      [/fall|falling|drop|plunge/, "fall"],
      [/bounce|jump|leap/, "bounce"],
      [/spin|rotate|turn around|twirl/, "spin"],
      [/rush|speed|fast|drive|race|chase/, "rush"],
      [/float|floating|drift|slowly move/, "float"]
    ], "float");
    const scene = pick(p, [
      [/cyberpunk|futuristic city|city skyline|skyscraper|city|downtown|urban|street|buildings|metropolis/, "city"],
      [/sunset|dusk|evening|twilight|golden hour/, "sunset"],
      [/sunrise|daytime|daylight|sunny|bright|morning/, "day"],
      [/space|galaxy|planet|stars|cosmos|outer space/, "space"],
      [/forest|woods|trees|jungle|woodland/, "forest"],[/park|garden|green space/, "park"],
      [/ocean|sea|underwater|water|beach|waves/, "ocean"],
      [/desert|sand|dunes|sahara/, "desert"],
      [/mountain|valley|cliff|canyon|cave/, "mountain"]
    ], "night");
    const styles=shapes.map(()=>/batman|superhero|caped vigilante|masked hero/.test(p)?"caped_masked_hero":"normal");
    const actions=shapes.map(()=>/eat|eating|eats|eaten/.test(p)?["eat"]:/hold|holding|carry|carrying/.test(p)?["hold"]:[]);
    const props=shapes.map(()=>/sandwich/.test(p)?["sandwich"]:/sword/.test(p)?["sword"]:/phone/.test(p)?["phone"]:[]);
    const colors = palette.filter(([k]) => has(new RegExp("\\b(?:"+k+")\\b"))).map(x=>x[1]);
    const requestedCount = /\b(two|2|couple|pair)\b/.test(p) ? 2 : /\b(three|3|several|multiple|many|group|crowd)\b/.test(p) ? 3 : /\b(people|characters|objects|ships|cars|orbs)\b/.test(p) ? 2 : 1;
    // Distinct detected subjects should become distinct visible actors, not be collapsed into one object.
    const count = Math.min(4, Math.max(requestedCount, shapes.length));
    const motions = shapes.map(shape => {
      if (shape === "person" && /walk|walking|stroll|march|run|running|sprint/.test(p)) return "walk";
      if (shape === "person" && /fly|flying|soar|glide|hover/.test(p)) return "fly";
      if (shape === "person" && /stand|standing|wait|waiting|look|looking/.test(p)) return "float";
      if (shape === "rocket" && /fly|flying|soar|glide|aircraft|plane|spaceship/.test(p)) return "fly";
      if (shape === "car" && /drive|driving|race|racing|chase|rush/.test(p)) return "rush";
      if (/fall|falling|drop|plunge/.test(p)) return "fall";
      if (/spin|rotate|twirl/.test(p)) return "spin";
      if (/jump|leap|bounce/.test(p)) return "bounce";
      return "float";
    });
    const camera = pick(p, [
      [/handheld|shaky camera|camera shake/, "shake"],
      [/pan left|move left|camera left|tracking left/, "left"],
      [/pan right|move right|camera right|tracking right/, "right"],
      [/zoom out|pull back|wide shot|establishing shot/, "out"],
      [/zoom in|close.?up|push in|dolly in|portrait shot/, "in"]
    ], "steady");
    const weather = pick(p, [[/rain|rainy|storm|thunder|downpour/, "rain"],[/snow|snowy|blizzard/, "snow"],[/fog|mist|smoke|haze/, "fog"]], "clear");
    const lighting = pick(p, [[/neon|cyberpunk|glowing lights/, "neon"],[/dramatic|moody|cinematic|dark lighting/, "dramatic"],[/bright|sunlit|daylight/, "bright"],[/moonlight|moonlit/, "moonlight"]], "natural");
    const atmosphere = pick(p, [[/scary|horror|eerie|haunting|sinister/, "eerie"],[/peaceful|calm|serene|dreamy/, "calm"],[/epic|heroic|grand/, "epic"]], "neutral");
    return { color, colors, shape, shapes, motion, motions, styles, actions, props, scene, count, camera, weather, lighting, atmosphere, title: "" };
  }
  function gradient(top,bottom){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,top);g.addColorStop(1,bottom);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
  function hill(points, fill){ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(0,H);points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.lineTo(W,H);ctx.closePath();ctx.fill();}
  function background(t, scene) {
    const palettes = {
      night:["#07101f","#263b58"],day:["#4e9bc7","#dcebd9"],park:["#78b8d5","#d7edc4"],sunset:["#351d49","#ed895b"],
      space:["#03040e","#17113b"],forest:["#071b18","#28533a"],ocean:["#052b43","#087b91"],
      desert:["#6e3c2b","#e6a75e"], city:["#050817","#18264b"],mountain:["#101c31","#607b91"],city:["#10172b","#53647a"]
    };
    const [a,b]=palettes[scene]||palettes.night; gradient(a,b);
    if(scene==="space"||scene==="night"){for(let i=0;i<115;i++){let x=(i*97)%W,y=(i*53)%Math.floor(H*.72);ctx.globalAlpha=.3+.65*((i%7)/7);ctx.fillStyle="#fff";ctx.fillRect(x,y,((i%4)===0?2:1.3),((i%4)===0?2:1.3));}ctx.globalAlpha=1;}
    if(["day","sunset","desert","mountain"].includes(scene)){const sy=scene==="sunset"?H*.57:H*.27;const r=scene==="sunset"?38:29;const glow=ctx.createRadialGradient(W*.78,sy,4,W*.78,sy,100);glow.addColorStop(0,"#fff5c8aa");glow.addColorStop(1,"#fff5c800");ctx.fillStyle=glow;ctx.fillRect(W*.78-100,sy-100,200,200);ctx.fillStyle=scene==="sunset"?"#ffbd78":"#fff0b5";ctx.beginPath();ctx.arc(W*.78,sy,r,0,TAU);ctx.fill();}
    if(scene==="night"||scene==="forest"){ctx.fillStyle="#e7edff";ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(W*.78,H*.2,19,0,TAU);ctx.fill();ctx.globalAlpha=1;}
    if(scene==="mountain"||scene==="desert"){hill([[0,H*.68],[90,H*.35],[180,H*.62],[290,H*.28],[410,H*.65],[520,H*.32],[640,H*.63]],scene==="desert"?"#9d6545":"#34465f");hill([[0,H*.78],[130,H*.55],[240,H*.74],[390,H*.48],[510,H*.73],[640,H*.5]],scene==="desert"?"#d99a59":"#1c3049");}
    if(scene==="park"){
      ctx.fillStyle="#6fae59";ctx.fillRect(0,H*.62,W,H*.38);
      ctx.fillStyle="#8acb6c";ctx.beginPath();ctx.moveTo(0,H*.72);ctx.quadraticCurveTo(W*.45,H*.58,W,H*.7);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
      for(let i=0;i<7;i++){const x=28+i*98,y=H*.57+(i%2)*12;ctx.fillStyle="#79543b";ctx.fillRect(x-5,y,10,74);ctx.fillStyle=i%2?"#34794a":"#438b50";ctx.beginPath();ctx.arc(x,y-12,28+(i%3)*4,0,TAU);ctx.fill();}
      ctx.fillStyle="#6a4936";ctx.fillRect(W*.62,H*.68,82,7);ctx.fillRect(W*.65,H*.65,5,28);ctx.fillRect(W*.76,H*.65,5,28);
    }
    if(scene==="forest"){for(let i=0;i<13;i++){const x=i*57-8,h=90+(i*37)%100;ctx.fillStyle=i%2?"#102c24":"#0a211d";ctx.beginPath();ctx.moveTo(x,H*.82);ctx.lineTo(x-34,H*.82-h);ctx.lineTo(x+34,H*.82-h);ctx.closePath();ctx.fill();ctx.fillRect(x-4,H*.78,8,H*.22);}}
    if(scene==="ocean"){ctx.fillStyle="#9bd9df22";ctx.fillRect(0,H*.62,W,H*.38);for(let i=0;i<8;i++){let y=H*.68+i*17;ctx.strokeStyle="#a8e7ed44";ctx.lineWidth=2;ctx.beginPath();for(let x=0;x<=W;x+=16){let yy=y+Math.sin(x*.025+t*1.8+i)*4;x?ctx.lineTo(x,yy):ctx.moveTo(x,yy);}ctx.stroke();}}
    if(scene==="desert"){ctx.fillStyle="#f4c27a";ctx.beginPath();ctx.moveTo(0,H*.76);ctx.quadraticCurveTo(W*.4,H*.55,W,H*.77);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();}
    if(scene==="city"){
      // Layered skyline, illuminated windows, neon accents and a receding avenue.
      for(let layer=0;layer<2;layer++)for(let i=0;i<15;i++){
        const x=i*49-8+(layer?18:0),w=28+(i*17)%31,h=(layer?62:100)+(i*37+layer*19)%(layer?85:125),base=H*(layer?.76:.82);
        ctx.fillStyle=layer?"#17243b":"#202d48";ctx.fillRect(x,base-h,w,h);
        ctx.fillStyle="#34415a";ctx.fillRect(x+4,base-h+5,w-8,3);
        for(let yy=base-h+14;yy<base-7;yy+=15)for(let xx=x+6;xx<x+w-4;xx+=11){
          ctx.fillStyle=((i+Math.floor(yy))%4===0)?"#55e6f0aa":"#ffd78a77";ctx.fillRect(xx,yy,4,6);
        }
        if(i%3===0){ctx.strokeStyle="#39d9f4aa";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+w/2,base-h);ctx.lineTo(x+w/2,base-h-19);ctx.stroke();}
      }
      ctx.fillStyle="#080d1b";ctx.beginPath();ctx.moveTo(W*.39,H);ctx.lineTo(W*.47,H*.76);ctx.lineTo(W*.54,H*.76);ctx.lineTo(W*.68,H);ctx.closePath();ctx.fill();
      ctx.strokeStyle="#35d9ed88";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(W*.5,H*.77);ctx.lineTo(W*.535,H);ctx.stroke();
      for(let i=0;i<5;i++){ctx.fillStyle="#40dff0";ctx.globalAlpha=.15+(i%2)*.12;ctx.fillRect(W*.12+i*W*.17,H*.84,25,3);}ctx.globalAlpha=1;
      if(/cyberpunk|neon|futuristic/.test(words($("mainPrompt")?.value))){ctx.globalAlpha=.5;ctx.fillStyle="#f02cce";ctx.fillRect(W*.08,H*.55,5,48);ctx.fillStyle="#20e8ff";ctx.fillRect(W*.86,H*.49,5,55);ctx.globalAlpha=1;}
    }
    if(scene==="forest"||scene==="mountain"||scene==="desert"){const haze=ctx.createLinearGradient(0,H*.48,0,H);haze.addColorStop(0,"#ffffff00");haze.addColorStop(1,"#ffffff12");ctx.fillStyle=haze;ctx.fillRect(0,H*.45,W,H*.55);}
  }
  function drawStar(x,y,r){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r:r*.42,px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.fill();}
  function drawShape(shape,s,motion="float"){
    if(shape==="person"){ctx.save();const stride=Math.sin(performance.now()/110)*s*.16;ctx.lineCap="round";ctx.lineJoin="round";
      ctx.strokeStyle="#171d2a";ctx.lineWidth=s*.16;ctx.beginPath();if(motion==="sit"){ctx.moveTo(-s*.07,s*.22);ctx.lineTo(-s*.34,s*.38);ctx.lineTo(-s*.52,s*.38);ctx.moveTo(s*.07,s*.22);ctx.lineTo(s*.28,s*.38);ctx.lineTo(s*.48,s*.38);}else{ctx.moveTo(-s*.07,s*.24);ctx.lineTo(-s*.17+stride,s*.58);ctx.moveTo(s*.07,s*.24);ctx.lineTo(s*.18-stride,s*.58);}ctx.stroke();
      ctx.fillStyle=ctx.fillStyle;ctx.beginPath();if(s.__dress){ctx.moveTo(-s*.13,-s*.29);ctx.quadraticCurveTo(0,-s*.39,s*.13,-s*.29);ctx.lineTo(s*.30,s*.25);ctx.lineTo(-s*.30,s*.25);}else{ctx.moveTo(-s*.16,-s*.29);ctx.quadraticCurveTo(0,-s*.39,s*.16,-s*.29);ctx.lineTo(s*.14,s*.22);ctx.quadraticCurveTo(0,s*.32,-s*.14,s*.22);}ctx.closePath();ctx.fill();
      ctx.strokeStyle="#d8a47e";ctx.lineWidth=s*.065;ctx.beginPath();if(motion==="sit"){ctx.moveTo(-s*.12,-s*.18);ctx.lineTo(-s*.25,s*.02);ctx.lineTo(-s*.12,s*.12);ctx.moveTo(s*.12,-s*.18);ctx.lineTo(s*.24,s*.02);ctx.lineTo(s*.12,s*.12);}else{ctx.moveTo(-s*.12,-s*.18);ctx.lineTo(-s*.28,s*.08);ctx.moveTo(s*.12,-s*.18);ctx.lineTo(s*.27,s*.02);}ctx.stroke();
      ctx.fillStyle="#8b5b43";ctx.beginPath();ctx.arc(0,-s*.48,s*.18,0,TAU);ctx.fill();
      ctx.fillStyle="#17131a";ctx.beginPath();ctx.arc(0,-s*.52,s*.185,Math.PI,TAU);ctx.lineTo(s*.17,-s*.45);ctx.lineTo(-s*.17,-s*.45);ctx.closePath();ctx.fill();
      ctx.fillStyle="#fff";ctx.fillRect(-s*.075,-s*.49,s*.045,s*.018);ctx.fillRect(s*.03,-s*.49,s*.045,s*.018);ctx.restore();}
    else if(shape==="animal"){ctx.beginPath();ctx.ellipse(0,0,s*.42,s*.25,0,0,TAU);ctx.fill();ctx.beginPath();ctx.arc(s*.34,-s*.13,s*.19,0,TAU);ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=s*.09;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(-s*.22,s*.14);ctx.lineTo(-s*.27,s*.48);ctx.moveTo(s*.12,s*.14);ctx.lineTo(s*.16,s*.48);ctx.moveTo(-s*.39,-s*.02);ctx.quadraticCurveTo(-s*.65,-s*.2,-s*.52,-s*.42);ctx.stroke();ctx.fillStyle="#17131a";ctx.beginPath();ctx.arc(s*.4,-s*.16,2.5,0,TAU);ctx.fill();}
    else if(shape==="cube"){ctx.fillRect(-s/2,-s/2,s,s);ctx.fillStyle="#ffffff35";ctx.fillRect(-s/2,-s/2,s,10);ctx.fillStyle="#00000022";ctx.fillRect(s*.25,-s/2,s*.25,s);}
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
    const shape=spec.shapes[index%Math.max(1,spec.shapes.length)]||spec.shape;
    let motion=spec.motions?.[index%Math.max(1,spec.motions.length)]||spec.motion;
    if(Array.isArray(spec.events)){
      const event=spec.events.filter(e=>e.subjectIndex===index&&e.time<=t).slice(-1)[0];
      if(event)motion=event.motion;
    }
    if(motion==="fall")y=H*.12+((t*110+index*80)%(H*.7));
    if(motion==="bounce")y=H*.56-Math.abs(Math.sin(t*2.8+index*.7))*H*.27;
    if(motion==="walk")y=H*.62+Math.sin(t*8+index)*8;
    // Seated characters stay planted instead of drifting like a floating sticker.
    if(motion==="sit"){x=W*.5+spread;y=H*.61;}
    if(motion==="fly"||shape==="rocket")y=H*.34+Math.sin(t*2+index)*H*.12;
    if(motion==="rush")x=((t*180+index*210)%(W+180))-90;
    const color=spec.colors[index%Math.max(1,spec.colors.length)]||spec.color;
    const size=shape==="person"&&motion==="sit"?88:shape==="person"?72:shape==="car"?34:62;
    ctx.save();ctx.translate(x,y);if(motion==="spin")ctx.rotate(t*2+index);if(motion==="walk")ctx.rotate(Math.sin(t*8+index)*.08);
    // Draw a distinctive original caped-hero archetype without logos or copied insignia.
    const style=spec.styles?.[index]||"normal";
    const actions=spec.actions?.[index]||[];
    const props=spec.props?.[index]||[];
    const outfit=spec.outfits?.[index]||null;
    if(shape==="person"&&style==="caped_masked_hero"){
      ctx.save();ctx.fillStyle="#101522";ctx.beginPath();ctx.moveTo(-size*.16,-size*.22);ctx.lineTo(-size*.52,size*.58);ctx.lineTo(size*.02,size*.39);ctx.lineTo(size*.52,size*.58);ctx.lineTo(size*.16,-size*.22);ctx.closePath();ctx.fill();ctx.restore();
    }
    ctx.shadowColor=color;ctx.shadowBlur=26;ctx.fillStyle=color;drawShape(shape,size,motion);
    if(shape==="person"&&outfit){ctx.save();ctx.shadowBlur=0;ctx.fillStyle=outfit==="yellow_dress"?"#f2cf35":"#d9b7a0";ctx.beginPath();ctx.moveTo(-size*.13,-size*.26);ctx.lineTo(size*.13,-size*.26);ctx.lineTo(size*.30,size*.25);ctx.lineTo(-size*.30,size*.25);ctx.closePath();ctx.fill();ctx.restore();}
    if(shape==="person"&&style==="caped_masked_hero"){
      ctx.fillStyle="#0b101b";ctx.beginPath();ctx.arc(0,-size*.48,size*.18,Math.PI,TAU);ctx.lineTo(size*.18,-size*.43);ctx.lineTo(size*.10,-size*.29);ctx.lineTo(-size*.10,-size*.29);ctx.lineTo(-size*.18,-size*.43);ctx.closePath();ctx.fill();
      ctx.fillStyle="#b9d8ed";ctx.fillRect(-size*.105,-size*.49,size*.075,3);ctx.fillRect(size*.03,-size*.49,size*.075,3);
    }
    if(shape==="person"&&props.includes("dress")){ctx.save();ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-size*.14,-size*.23);ctx.lineTo(size*.14,-size*.23);ctx.lineTo(size*.32,size*.34);ctx.lineTo(-size*.32,size*.34);ctx.closePath();ctx.fill();ctx.restore();}
    if(shape==="person"&&actions.includes("read")){
      // Bring both forearms inward to a book held in the lap, rather than dangling beside the body.
      ctx.strokeStyle="#8b5b43";ctx.lineWidth=size*.075;ctx.lineCap="round";ctx.beginPath();
      ctx.moveTo(-size*.12,-size*.12);ctx.quadraticCurveTo(-size*.10,size*.02,-size*.13,size*.17);
      ctx.moveTo(size*.12,-size*.12);ctx.quadraticCurveTo(size*.10,size*.02,size*.13,size*.17);ctx.stroke();
      ctx.save();ctx.translate(0,size*.18);ctx.rotate(-.04);
      ctx.fillStyle="#75412f";ctx.beginPath();ctx.moveTo(-size*.20,-size*.09);ctx.lineTo(0,-size*.12);ctx.lineTo(size*.20,-size*.09);ctx.lineTo(size*.20,size*.08);ctx.lineTo(0,size*.11);ctx.lineTo(-size*.20,size*.08);ctx.closePath();ctx.fill();
      ctx.fillStyle="#f4e8cc";ctx.beginPath();ctx.moveTo(-size*.18,-size*.075);ctx.lineTo(-size*.01,-size*.10);ctx.lineTo(-size*.01,size*.08);ctx.lineTo(-size*.18,size*.055);ctx.closePath();ctx.fill();
      ctx.beginPath();ctx.moveTo(size*.01,-size*.10);ctx.lineTo(size*.18,-size*.075);ctx.lineTo(size*.18,size*.055);ctx.lineTo(size*.01,size*.08);ctx.closePath();ctx.fill();
      ctx.strokeStyle="#b9a98b";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-size*.09);ctx.lineTo(0,size*.09);ctx.stroke();ctx.restore();
    }
    if(shape==="person"&&(actions.includes("eat")||props.includes("sandwich"))){
      const bob=Math.sin(t*8)*2, sx=size*.37, sy=-size*.19+bob;
      ctx.strokeStyle=color;ctx.lineWidth=5;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(size*.02,-size*.12);ctx.lineTo(sx,sy);ctx.stroke();
      ctx.fillStyle="#e7bd75";ctx.beginPath();ctx.moveTo(sx-size*.11,sy-size*.055);ctx.lineTo(sx+size*.11,sy-size*.055);ctx.lineTo(sx+size*.08,sy+size*.045);ctx.lineTo(sx-size*.08,sy+size*.045);ctx.closePath();ctx.fill();
      ctx.fillStyle="#5eaa62";ctx.fillRect(sx-size*.09,sy-size*.012,size*.18,size*.025);
      ctx.fillStyle="#a84b38";ctx.fillRect(sx-size*.085,sy+size*.012,size*.17,size*.018);
      ctx.strokeStyle="#f2d9a6";ctx.lineWidth=2;ctx.strokeRect(sx-size*.11,sy-size*.055,size*.22,size*.1);
    }
    for(const prop of props) if(!(prop==="book"&&actions.includes("read"))) drawProp(prop,t,size,color);
    ctx.restore();
  }
  function drawProp(prop,t,size,color){
    ctx.save();const x=size*.42,y=-size*.12, k=size/62;
    if(prop==="sandwich"||prop==="food"){ctx.translate(x,y);ctx.rotate(-.22);ctx.fillStyle="#e7bd75";ctx.beginPath();ctx.moveTo(-13*k,-7*k);ctx.lineTo(13*k,-7*k);ctx.lineTo(9*k,7*k);ctx.lineTo(-9*k,7*k);ctx.closePath();ctx.fill();ctx.fillStyle="#5eaa62";ctx.fillRect(-10*k,-1*k,20*k,3*k);ctx.fillStyle="#a84b38";ctx.fillRect(-9*k,2*k,18*k,3*k);ctx.strokeStyle="#fff0c9";ctx.lineWidth=1.5;ctx.stroke();}
    else if(prop==="sword"){ctx.translate(x,y);ctx.rotate(-.7);ctx.strokeStyle="#dce8f5";ctx.lineWidth=4*k;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-30*k);ctx.stroke();ctx.strokeStyle="#9b7046";ctx.lineWidth=5*k;ctx.beginPath();ctx.moveTo(-7*k,0);ctx.lineTo(7*k,0);ctx.moveTo(0,0);ctx.lineTo(0,10*k);ctx.stroke();}
    else if(prop==="bag"){ctx.translate(x,y);ctx.fillStyle="#8a5b3e";ctx.beginPath();ctx.roundRect(-10*k,-8*k,20*k,22*k,4*k);ctx.fill();ctx.strokeStyle="#d2a47b";ctx.lineWidth=2*k;ctx.beginPath();ctx.arc(0,-8*k,6*k,Math.PI,TAU);ctx.stroke();}
    else if(prop==="book"){ctx.translate(x,y+size*.12);ctx.rotate(-.12);ctx.fillStyle="#8b4a35";ctx.fillRect(-12*k,-9*k,24*k,18*k);ctx.fillStyle="#f5e7c9";ctx.fillRect(-9*k,-7*k,18*k,14*k);ctx.strokeStyle="#6d4535";ctx.lineWidth=1*k;ctx.beginPath();ctx.moveTo(0,-7*k);ctx.lineTo(0,7*k);ctx.stroke();}
    
    else if(prop==="phone"){ctx.translate(x,y);ctx.fillStyle="#171c28";ctx.beginPath();ctx.roundRect(-6*k,-13*k,12*k,23*k,2*k);ctx.fill();ctx.fillStyle="#8bd5ed";ctx.fillRect(-4*k,-10*k,8*k,16*k);}
    else if(prop==="bicycle"){ctx.translate(x,y+size*.35);ctx.strokeStyle="#d9e5ef";ctx.lineWidth=2.5*k;ctx.beginPath();ctx.arc(-18*k,0,13*k,0,TAU);ctx.arc(18*k,0,13*k,0,TAU);ctx.moveTo(-18*k,0);ctx.lineTo(-3*k,-14*k);ctx.lineTo(5*k,0);ctx.lineTo(-18*k,0);ctx.lineTo(5*k,0);ctx.lineTo(18*k,0);ctx.lineTo(12*k,-16*k);ctx.stroke();}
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
    particles(t,spec.weather);
    // Apply prompt-driven lighting and atmosphere as a final scene treatment.
    if(spec.lighting==="neon"){ctx.fillStyle="#183c72";ctx.globalAlpha=.10;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
    else if(spec.lighting==="dramatic"){ctx.fillStyle="#020611";ctx.globalAlpha=.22;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
    else if(spec.lighting==="bright"){ctx.fillStyle="#fff4d6";ctx.globalAlpha=.08;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
    else if(spec.lighting==="moonlight"){ctx.fillStyle="#627ebd";ctx.globalAlpha=.12;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
    if(spec.atmosphere==="eerie"){ctx.fillStyle="#26314d";ctx.globalAlpha=.12;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
    if(spec.atmosphere==="calm"){ctx.fillStyle="#8bc9cf";ctx.globalAlpha=.06;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
    ctx.restore();drawTitle(title);
    const vignette=ctx.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,H*.78);vignette.addColorStop(.55,"#00000000");vignette.addColorStop(1,"#00000055");ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
  }
  function setStatus(msg){$("cfEngineStatus").textContent=msg;}
  async function generate(){
    if(state.running)return;
    const prompt=$("mainPrompt")?.value.trim()||"";if(!prompt){setStatus("Enter a video description first.");return;}
    const duration=Number($("cfEngineDuration").value)||5;
    // Route only the currently authored high-detail park-reading shot to the 3D rig.
    // Other prompts use the broader procedural renderer rather than receiving a mismatched park scene.
    const parkReading3D = window.CF3D &&
      /\b(?:park|garden|playground)\b/i.test(prompt) &&
      /\b(?:read|reading|reads)\b/i.test(prompt) &&
      /\b(?:book|novel)\b/i.test(prompt) &&
      /\b(?:girl|woman|person|character)\b/i.test(prompt);
    if(parkReading3D){
      $("cf3dCanvas").style.display="block";canvas.style.display="none";
      state.running=true;$("cfGenerateBtn").disabled=true;
      try{await window.CF3D.generate(prompt,duration);}
      finally{state.running=false;$("cfGenerateBtn").disabled=false;}
      return;
    }
    $("cf3dCanvas").style.display="none";canvas.style.display="block";
    const fps=24,total=Math.round(duration*fps);let spec=interpret(prompt);if(window.CFKnowledge)spec=window.CFKnowledge.analyze(prompt,spec);
    state.running=true;$("cfGenerateBtn").disabled=true;$("cfDownloadBtn").style.pointerEvents="none";$("cfDownloadBtn").style.opacity=".55";
    setStatus("Building layered scene…");
    if(window.CFPromptBrain?.isReady()){
      try{
        const ai=await window.CFPromptBrain.analyze(prompt);
        spec={...spec,...ai};
        if(window.CFKnowledge)spec=window.CFKnowledge.analyze(prompt,spec);
        setStatus("Local AI + permanent knowledge plan ready • rendering…");
      }catch(err){
        const brainStatus=$("cfBrainStatus");if(brainStatus)brainStatus.textContent="Local AI interpretation failed: "+err.message+" Basic interpreter will be used.";
      }
    }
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
  $("cfLoadBrainBtn")?.addEventListener("click",async()=>{
    const btn=$("cfLoadBrainBtn");btn.disabled=true;
    try{await window.CFPromptBrain.load();btn.textContent="Local AI prompt brain ready";}
    catch(err){$("cfBrainStatus").textContent="Could not load local AI: "+err.message;btn.disabled=false;}
  });
  $("cfGenerateBtn").addEventListener("click",generate);
  // A generated clip is temporary: never restore the previous render after a page refresh.
  // Saved projects remain in the project library; only the last generated output is cleared.
  const downloadLink=$("cfDownloadBtn");
  if(downloadLink){downloadLink.removeAttribute("href");downloadLink.href="#";downloadLink.download="";downloadLink.style.opacity=".55";downloadLink.style.pointerEvents="none";downloadLink.setAttribute("aria-disabled","true");}
  state.chunks=[];state.lastUrl=null;
  ctx.fillStyle="#050914";ctx.fillRect(0,0,W,H);
  ctx.fillStyle="#9aa8bc";ctx.font="16px system-ui";ctx.textAlign="center";
  ctx.fillText("Your next creation will appear here",W/2,H/2);
  $("mainPrompt")?.addEventListener("input",()=>{
    const prompt=$("mainPrompt").value;
    const plan=interpret(prompt);
    $("cf3dCanvas").style.display="none";canvas.style.display="block";
    renderFrame(0,plan,$("projectName").value||"CINEMAFORGE");
  });
  $("mainPrompt")?.addEventListener("input",()=>renderFrame(0,interpret($("mainPrompt").value),$("projectName").value||"CINEMAFORGE"));
})();