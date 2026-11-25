/* CINEMAFORGE Director Core — continuity-first prompt-to-production compiler.
 * Deterministic planning only; it does not claim to generate visuals.
 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const clean = value => String(value || "").replace(/\\s+/g, " ").trim();
  const splitBeats = prompt => {
    const parts = clean(prompt)
      .split(/(?<=[.!?])\\s+|\\b(?:then|after that|next|meanwhile|finally)\\b/ig)
      .map(clean).filter(Boolean);
    return parts.length ? parts : [clean(prompt)];
  };
  const titleCase = value => String(value || "").replace(/[_-]/g, " ").replace(/\\b\\w/g, c => c.toUpperCase());
  const describeSubject = subject => {
    const parts = [titleCase(subject.term || subject.type)];
    if (subject.outfit) parts.push(titleCase(subject.outfit));
    if (subject.style && subject.style !== "normal") parts.push(titleCase(subject.style));
    return parts.join(" • ");
  };
  const contains = (text, pattern) => pattern.test(text);
  function inferContinuity(source, parsed, subjects) {
    const p = source.toLowerCase();
    const identities = subjects.map(s => s.identity);
    if (contains(p, /\\b(i|me|my|you|your|man|person|human)\\b/) && !identities.some(x => /person|human/i.test(x))) identities.unshift("You — the same human subject throughout");
    if (contains(p, /\\b(angel|angelic being)\\b/)) identities.push("Bright angelic being — face obscured by overwhelming light");
    if (contains(p, /\\b(cloud|smoke|mist)\\b/)) identities.push("Thick dark cloud / smoke layer");
    const places = [];
    if (contains(p, /\\b(bedsitter|bedroom|mattress|sink|washroom)\\b/)) places.push("Small bedsitter room with the bed or floor mattress, sink and washroom in the same space");
    if (contains(p, /\\b(cave|valley|mountain)\\b/)) places.push("Dark cave or valley deep inside a mountain, with no visible entrance or exit");
    const props = [];
    [["mattress|bed","Mattress / bed"],["sink","Sink"],["washroom","Washroom"]].forEach(([re,label]) => { if (new RegExp("\\b(?:"+re+")\\b","i").test(p)) props.push(label); });
    const light = [];
    if (contains(p, /\\b(dark|night|blackness)\\b/)) light.push("Near-total darkness");
    if (contains(p, /\\b(bright|light|glow|illuminat)\\b/)) light.push("Overwhelming bright white light piercing the darkness");
    return {
      subjects: identities.length ? identities : ["As described in the original brief"],
      location: places.length ? places.join(" → ") : titleCase(parsed.knowledgePlan?.scene || parsed.scene || "Unspecified"),
      visualStyle: titleCase(parsed.knowledgePlan?.visualStyle || parsed.visualStyle || (contains(p,/photoreal|realistic|live action/i) ? "Photorealistic live action" : "Unspecified")),
      lighting: light.length ? light.join(" → ") : titleCase(parsed.knowledgePlan?.lighting || parsed.lighting || "As described"),
      cameraLanguage: titleCase(parsed.knowledgePlan?.camera || parsed.camera || "Steady cinematic coverage"),
      wardrobe: subjects.map(s => s.outfit).filter(Boolean),
      props: [...new Set([...subjects.flatMap(s => s.props || []), ...props])]
    };
  }
  function compile(prompt, options = {}) {
    const source = clean([prompt, options.direction].filter(Boolean).join(". "));
    if (!source) throw new Error("Describe a scene before asking the Director to analyse it.");
    const parsed = window.CFKnowledge?.analyze(source, {}) || {};
    const knowledgePlan = parsed.knowledgePlan || {};
    const subjects = (knowledgePlan.subjects || []).map((s, index) => ({
      id: "subject-" + (index + 1), identity: describeSubject(s), type: s.type,
      motion: s.motion || "unspecified", actions: [...(s.actions || [])],
      props: [...(s.props || [])], outfit: s.outfit || null, style: s.style || "normal",
      descriptor: s.descriptor || ""
    }));
    const beats = splitBeats(source);
    const targetSeconds = Math.max(1, Number(options.duration || 10));
    // Avoid one-shot-per-sentence explosions. Keep enough screen time for each beat.
    const shotCount = Math.min(beats.length, Math.max(1, Math.min(8, Math.max(3, Math.round(targetSeconds / 2.5)))));
    const groupedBeats = Array.from({length:shotCount}, (_, i) => {
      const start = Math.floor(i * beats.length / shotCount);
      const end = Math.floor((i + 1) * beats.length / shotCount);
      return beats.slice(start, Math.max(start + 1, end)).join(" ");
    });
    const baseShotSeconds = targetSeconds / shotCount;
    const continuity = inferContinuity(source, parsed, subjects);
    const shots = groupedBeats.map((beat, index) => {
      const beatPlan = window.CFKnowledge?.analyze(beat, {})?.knowledgePlan || {};
      const beatSubjects = beatPlan.subjects || [];
      const action = beatSubjects.map(s => [s.motion, ...(s.actions || [])].filter(Boolean).join(" + ")).filter(Boolean).join(" / ");
      return {
        id: "shot-" + (index + 1), number: index + 1,
        duration: Number((index === shotCount - 1 ? targetSeconds - baseShotSeconds * (shotCount - 1) : baseShotSeconds).toFixed(2)),
        beat, action: action || beat,
        camera: index === 0 ? "Establishing shot" : index === shotCount - 1 ? "Closing shot" : (knowledgePlan.camera === "follow" ? "Tracking shot" : "Medium action shot"),
        continuity: "Preserve the same subject identity and the exact event order. Maintain only the locations, props, lighting and actions stated in the brief. Do not add events."
      };
    });
    const detected = knowledgePlan.detectedTerms || [];
    const warnings = [];
    if (!subjects.length && !continuity.subjects.length) warnings.push("No clear subject was identified. Keep the original brief explicit about who or what is visible.");
    if (!knowledgePlan.scene && !parsed.scene && !continuity.location) warnings.push("No location was identified. Add a setting to guide scene construction.");
    if (!/photoreal|realistic|live action|cinematic|animation|anime|documentary|fantasy|sci-fi/i.test(source)) warnings.push("Visual treatment is unspecified. Add a style such as photorealistic live action.");
    if (beats.length > shotCount) warnings.push("The Director grouped related sentences into longer shots so the story has enough screen time.");
    return {
      version:"1.1.0", prompt:source, createdAt:new Date().toISOString(), continuity, shots, detected, warnings,
      production:{targetSeconds,shotCount:shots.length,aspectRatio:options.ratio||"16:9",output:"Browser preview renderer (procedural 3D prototype)",modelStatus:"ForgeVideo architecture prototype; not yet trained"}
    };
  }
  function render(plan) {
    const root = $("cfDirectorOutput");
    if (!root) return;
    root.replaceChildren();
    const add = (tag, text, cls) => { const el=document.createElement(tag); if(text!==undefined)el.textContent=text; if(cls)el.className=cls; root.append(el); return el; };
    const grid=add("div",undefined,"cf-director-grid");
    const continuity=document.createElement("div"); continuity.className="cf-director-card";
    const heading=document.createElement("h3"); heading.textContent="Continuity bible"; continuity.append(heading);
    const facts=[
      ["Subjects",plan.continuity.subjects.join("; ")||"Not identified"],
      ["Location",plan.continuity.location],["Visual style",plan.continuity.visualStyle],
      ["Lighting",plan.continuity.lighting],["Camera",plan.continuity.cameraLanguage],
      ["Wardrobe",plan.continuity.wardrobe.join(", ")||"Not specified"],["Props",plan.continuity.props.join(", ")||"Not specified"]
    ];
    facts.forEach(([label,value])=>{const p=document.createElement("p");const b=document.createElement("b");b.textContent=label+": ";p.append(b,document.createTextNode(value));continuity.append(p);});
    grid.append(continuity);
    const shots=document.createElement("div");shots.className="cf-director-card";
    const sh=document.createElement("h3");sh.textContent="Shot sequence";shots.append(sh);
    plan.shots.forEach(shot=>{
      const item=document.createElement("div");item.className="cf-shot";
      const title=document.createElement("strong");title.textContent="Shot "+shot.number+" • "+shot.duration+" sec";
      const beat=document.createElement("textarea");beat.value=shot.beat;beat.setAttribute("aria-label","Shot "+shot.number+" description");beat.style.minHeight="90px";
      beat.addEventListener("input",()=>{shot.beat=beat.value;window.CFProductionPlan=plan;});
      const controls=document.createElement("div");controls.className="grid2";
      const duration=document.createElement("input");duration.type="number";duration.min="0.5";duration.step="0.5";duration.value=shot.duration;duration.setAttribute("aria-label","Shot duration in seconds");
      duration.addEventListener("change",()=>{shot.duration=Math.max(0.5,Number(duration.value)||0.5);window.CFProductionPlan=plan;});
      const camera=document.createElement("select");
      ["Establishing shot","Wide shot","Medium action shot","Close-up","Tracking shot","Aerial shot","Orbit shot","Over-the-shoulder","Closing shot"].forEach(option=>{const entry=document.createElement("option");entry.value=option;entry.textContent=option;camera.append(entry);});
      camera.value=shot.camera;camera.addEventListener("change",()=>{shot.camera=camera.value;window.CFProductionPlan=plan;});
      controls.append(duration,camera);item.append(title,beat,controls);shots.append(item);
    });
    grid.append(shots);
    const actions=add("div",undefined,"actions");
    const copyPrompt=document.createElement("button");copyPrompt.type="button";copyPrompt.textContent="Copy AI-ready prompt";
    copyPrompt.addEventListener("click",async()=>{
      const promptText=[
        "ORIGINAL CREATIVE BRIEF:",plan.prompt,"","CONTINUITY BIBLE:",
        "Subjects: "+plan.continuity.subjects.join("; "),"Location: "+plan.continuity.location,
        "Visual style: "+plan.continuity.visualStyle,"Lighting: "+plan.continuity.lighting,
        "Camera language: "+plan.continuity.cameraLanguage,
        "Wardrobe: "+(plan.continuity.wardrobe.join(", ")||"As described in the brief"),
        "Props: "+(plan.continuity.props.join(", ")||"Only those specified in the brief"),"",
        "SHOT SEQUENCE:",...plan.shots.map(s=>"Shot "+s.number+" ("+s.duration+" sec): "+s.beat+" Camera: "+s.camera+". Continuity: "+s.continuity),
        "","Preserve the exact original event order. Do not invent additional characters, props, dialogue, locations or events."
      ].join("\\n");
      try{await navigator.clipboard.writeText(promptText);add("p","AI-ready prompt copied to clipboard.","cf-director-ok");}
      catch{add("p",promptText,"note");}
    });
    const addShot=document.createElement("button");addShot.type="button";addShot.textContent="Add shot";
    addShot.addEventListener("click",()=>{const next=plan.shots.length+1;plan.shots.push({id:"shot-"+next,number:next,duration:3,beat:"Describe the next story beat.",action:"As directed",camera:"Medium action shot",continuity:"Preserve established character and scene continuity."});plan.production.shotCount=plan.shots.length;window.CFProductionPlan=plan;render(plan);});
    const exportPlan=document.createElement("button");exportPlan.type="button";exportPlan.textContent="Export production plan";
    exportPlan.addEventListener("click",()=>{const blob=new Blob([JSON.stringify(plan,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="cinemaforge-production-plan.json";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
    actions.append(copyPrompt,addShot,exportPlan);
    if(plan.warnings.length){const warnings=add("div",undefined,"cf-director-warnings");const wh=document.createElement("strong");wh.textContent="Director's notes";warnings.append(wh);plan.warnings.forEach(message=>{const p=document.createElement("p");p.textContent="• "+message;warnings.append(p);});}
    else add("p","The brief contains a subject, scene and visual treatment.","cf-director-ok");
    add("p","Production plan • "+plan.production.shotCount+" shots • "+plan.production.targetSeconds+" sec target • "+plan.production.aspectRatio+" • "+plan.production.modelStatus,"note");
  }
  function analyse(){
    const prompt=$("mainPrompt")?.value||"";
    try{
      const rawDuration=$("length")?.value||"10";
      const duration=parseFloat(rawDuration)||10;
      const plan=compile(prompt,{duration,ratio:($("ratio")?.value||"16:9").split(" ")[0],direction:$("direction")?.value||""});
      window.CFProductionPlan=plan;render(plan);
      const status=$("cfDirectorStatus");if(status)status.textContent="Director plan ready. Review the continuity bible and editable shot descriptions before rendering.";
      return plan;
    }catch(error){const status=$("cfDirectorStatus");if(status)status.textContent=error.message;return null;}
  }
  window.CFDirector={compile,analyse,render,version:"1.1.0"};
  document.addEventListener("DOMContentLoaded",()=>{
    $("cfAnalyseBtn")?.addEventListener("click",analyse);
    ["mainPrompt","direction"].forEach(id=>{$(id)?.addEventListener("change",()=>{if(clean($("mainPrompt")?.value))analyse();});$(id)?.addEventListener("blur",()=>{if(clean($("mainPrompt")?.value))analyse();});});
    ["length","ratio"].forEach(id=>$(id)?.addEventListener("change",()=>{if(clean($("mainPrompt")?.value))analyse();}));
  });
})();