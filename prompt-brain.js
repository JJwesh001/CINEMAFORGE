/* CINEMAFORGE Local Prompt Brain
 * Optional on-device prompt interpretation using WebLLM + Qwen2 0.5B.
 * No OpenAI API, no server inference, no user API key. Model weights are downloaded
 * from the public MLC model host on first use and cached by the browser.
 */
(() => {
  "use strict";
  const MODEL = "Qwen2-0.5B-Instruct-q4f16_1-MLC";
  let enginePromise = null;
  let engine = null;
  const status = (message) => {
    const node = document.getElementById("cfBrainStatus");
    if (node) node.textContent = message;
  };
  async function load() {
    if (engine) return engine;
    if (!("gpu" in navigator)) throw new Error("This browser does not expose WebGPU. Use a supported desktop Chrome or Edge browser with WebGPU enabled.");
    if (!enginePromise) {
      enginePromise = (async () => {
        status("Loading local AI runtime…");
        const webllm = await import("https://esm.run/@mlc-ai/web-llm");
        const instance = await webllm.CreateMLCEngine(MODEL, {
          initProgressCallback: (p) => status(p.text || "Downloading local language model…")
        });
        engine = instance;
        status("Local prompt brain ready. Model runs on this device.");
        return instance;
      })().catch(err => { enginePromise = null; throw err; });
    }
    return enginePromise;
  }
  async function analyze(prompt) {
    const model = await load();
    status("AI is interpreting subjects, actions, scene and camera…");
    const schema = {
      type: "object",
      properties: {
        scene: {type:"string",enum:["night","day","sunset","space","forest","ocean","desert","mountain","city"]},
        subjects: {type:"array",items:{type:"object",properties:{
          type:{type:"string",enum:["person","car","rocket","cube","triangle","star","orb"]},
          motion:{type:"string",enum:["walk","fly","fall","bounce","spin","rush","float"]},
          color:{type:"string"},
          style:{type:"string",enum:["normal","caped_masked_hero"]},
          actions:{type:"array",items:{type:"string",enum:["eat","hold","carry","look","talk","wave"]}},
          props:{type:"array",items:{type:"string",enum:["sandwich","sword","bag","phone","camera"]}}
        },required:["type","motion","color","style","actions","props"]}},
        weather:{type:"string",enum:["clear","rain","snow","fog"]},
        camera:{type:"string",enum:["steady","shake","left","right","in","out"]},
        lighting:{type:"string",enum:["natural","neon","dramatic","bright","moonlight"]},
        atmosphere:{type:"string",enum:["neutral","eerie","calm","epic"]},
        events:{type:"array",items:{type:"object",properties:{
          time:{type:"number",minimum:0,maximum:60},
          description:{type:"string"},
          subjectIndex:{type:"integer",minimum:0,maximum:5},
          motion:{type:"string",enum:["walk","fly","fall","bounce","spin","rush","float"]}
        },required:["time","description","subjectIndex","motion"]}}
      },
      required:["scene","subjects","weather","camera","lighting","atmosphere","events"]
    };
    const response = await model.chat.completions.create({
      messages:[
        {role:"system",content:"You are CINEMAFORGE scene understanding. Convert the complete prompt into a compact visual scene plan, preserve event order, and do not invent major story events. Recognize simultaneous actions: for example, a flying person eating a sandwich must be one person with motion fly, action eat, and prop sandwich. For named fictional heroes, map to a safe visual archetype (for example, a caped masked hero) rather than logos or exact trademarked insignia. Return JSON matching this schema exactly: "+JSON.stringify(schema)},
        {role:"user",content:"Analyze this video prompt and return the required scene plan. Prompt: "+prompt}
      ],
      response_format:{type:"json_object"},
      temperature:0.15,
      max_tokens:650
    });
    const raw=response.choices?.[0]?.message?.content||"";
    let result;
    try { result=JSON.parse(raw); } catch { throw new Error("The local model returned an unreadable scene plan. Try a shorter prompt."); }
    const allowedScene=["night","day","sunset","space","forest","ocean","desert","mountain","city"];
    const allowedMotion=["walk","fly","fall","bounce","spin","rush","float"];
    const allowedShape=["person","car","rocket","cube","triangle","star","orb"];
    const allowedColor=["#e34b4b","#438de0","#43b879","#e8b84e","#9865d5","#f0eee7","#242832","#ed8b3d","#e982ad","#c6d0dc"];
    const subjects=Array.isArray(result.subjects)?result.subjects.slice(0,4).filter(x=>allowedShape.includes(x.type)).map(x=>({
      type:x.type, motion:allowedMotion.includes(x.motion)?x.motion:"float",
      style:x.style==="caped_masked_hero"?"caped_masked_hero":"normal",
      actions:Array.isArray(x.actions)?x.actions.filter(a=>["eat","hold","carry","look","talk","wave"].includes(a)).slice(0,3):[],
      props:Array.isArray(x.props)?x.props.filter(a=>["sandwich","sword","bag","phone","camera"].includes(a)).slice(0,3):[],
      color:({red:"#e34b4b",blue:"#438de0",green:"#43b879",gold:"#e8b84e",purple:"#9865d5",white:"#f0eee7",black:"#242832",orange:"#ed8b3d",pink:"#e982ad",silver:"#c6d0dc"})[(String(x.color||"silver").toLowerCase().match(/red|blue|green|gold|purple|white|black|orange|pink|silver/)||["silver"])[0]]
    })):[];
    const promptLower=String(prompt||"").toLowerCase();
    // Deterministic safeguards for common compound phrases, even if a small model misses a detail.
    if(/batman|superhero|caped vigilante|masked hero/.test(promptLower)){
      if(!subjects.length)subjects.push({type:"person",motion:/fly|flying|soar/.test(promptLower)?"fly":"float",style:"caped_masked_hero",actions:[],props:[],color:"#242832"});
      subjects[0].style="caped_masked_hero";
    }
    if(/eat|eating|eats|eaten/.test(promptLower)){
      if(!subjects.length)subjects.push({type:"person",motion:/fly|flying|soar/.test(promptLower)?"fly":"float",style:"normal",actions:[],props:[],color:"#c6d0dc"});
      subjects[0].actions=[...new Set([...(subjects[0].actions||[]),"eat"])];
      if(/sandwich/.test(promptLower))subjects[0].props=[...new Set([...(subjects[0].props||[]),"sandwich"])];
    }
    if(subjects.length && /fly|flying|soar|glide/.test(promptLower) && /batman|superhero|caped vigilante|masked hero/.test(promptLower))subjects[0].motion="fly";
    const events=Array.isArray(result.events)?result.events.slice(0,8).map(e=>({
      time:Math.max(0,Math.min(60,Number(e.time)||0)),
      description:String(e.description||"").slice(0,120),
      subjectIndex:Math.max(0,Math.min(3,Number(e.subjectIndex)||0)),
      motion:allowedMotion.includes(e.motion)?e.motion:"float"
    })).sort((a,b)=>a.time-b.time):[];
    const safe={
      scene:allowedScene.includes(result.scene)?result.scene:"night",
      shapes:subjects.map(x=>x.type),
      motions:subjects.map(x=>x.motion),
      colors:subjects.map(x=>x.color),
      styles:subjects.map(x=>x.style),
      actions:subjects.map(x=>x.actions),
      props:subjects.map(x=>x.props),
      count:Math.max(1,subjects.length),
      weather:["clear","rain","snow","fog"].includes(result.weather)?result.weather:"clear",
      camera:["steady","shake","left","right","in","out"].includes(result.camera)?result.camera:"steady",
      lighting:["natural","neon","dramatic","bright","moonlight"].includes(result.lighting)?result.lighting:"natural",
      atmosphere:["neutral","eerie","calm","epic"].includes(result.atmosphere)?result.atmosphere:"neutral",
      events
    };
    status("Prompt understood locally • "+safe.count+" subjects • "+events.length+" timed events.");
    return safe;
  }
  window.CFPromptBrain={load,analyze,isReady:()=>!!engine};
})();