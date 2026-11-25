/* CINEMAFORGE Production Core
 * Original orchestration layer: prompt -> semantic scene plan -> timed shot list.
 * It coordinates authored rules and optional on-device language interpretation.
 */
(()=>{"use strict";
const clean=s=>String(s||"").replace(/\s+/g," ").trim();
const split=s=>clean(s).split(/(?<=[.!?])\s+|\bthen\b|\bnext\b|\bafter that\b|[,;]+/i).map(clean).filter(Boolean);
function compile(prompt,options={}){
 const source=clean(prompt);if(!source)throw new Error("Describe the film before compiling a production.");
 const base=window.CFKnowledge?.analyze(source,{})||{};
 const plan=base.knowledgePlan||{};
 const duration=Math.max(1,Number(options.duration)||10);
 const beats=split(source);const per=duration/Math.max(1,beats.length);
 const subjects=(plan.subjects||[]).map((s,i)=>({id:"subject-"+(i+1),type:s.type,term:s.term||s.type,motion:s.motion||"idle",actions:s.actions||[],props:s.props||[],propLinks:s.propLinks||[],style:s.style||"normal",outfit:s.outfit||null,descriptor:s.descriptor||""}));
 const shots=beats.map((beat,i)=>({id:"shot-"+(i+1),index:i,start:Number((i*per).toFixed(3)),duration:Number(per.toFixed(3)),beat,camera:i===0?"establishing":i===beats.length-1?"closing":"action",continuity:"Maintain the same subject identity, wardrobe, props, location and lighting."}));
 const relations=plan.relations||[];
 return {version:"1.0.0",source,duration,aspectRatio:options.ratio||"16:9 Landscape",scene:plan.scene||base.scene||"city",camera:plan.camera||base.camera||"steady",lighting:plan.lighting||base.lighting||"natural",weather:plan.weather||base.weather||"clear",visualStyle:plan.visualStyle||base.visualStyle||"unspecified",subjects,relations,shots,detectedTerms:plan.detectedTerms||[],createdAt:new Date().toISOString(),warnings:subjects.length?[]:["No clear subject was identified; renderer will create a placeholder subject."]};
}
async function prepare(prompt,options={}){
 let spec=compile(prompt,options);
 if(window.CFPromptBrain?.isReady()){
  try{const ai=await window.CFPromptBrain.analyze(prompt);const aiSubjects=Array.isArray(ai.shapes)?ai.shapes.map((type,i)=>({id:"subject-"+(i+1),type:type==="cube"?"robot":type,motion:ai.motions?.[i]||"float",actions:ai.actions?.[i]||[],props:ai.props?.[i]||[],style:ai.styles?.[i]||"normal",descriptor:source})):spec.subjects;
  spec={...spec,subjects:aiSubjects?.length?aiSubjects:spec.subjects,aiInterpretation:ai,scene:ai.scene||spec.scene,camera:ai.camera||spec.camera,lighting:ai.lighting||spec.lighting,weather:ai.weather||spec.weather};}
  catch(e){spec.warnings.push("Local AI interpretation unavailable; deterministic prompt analysis was used.");}
 }
 return spec;
}
window.CFProduction={compile,prepare,version:"1.0.0"};
})();