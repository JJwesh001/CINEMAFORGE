/* CINEMAFORGE Local AI Workflow Compiler
 * Injects the user's actual prompt into positive text-conditioning nodes
 * in a ComfyUI API-format workflow. Never rewrites negative prompts.
 */
(()=>{"use strict";
const NEGATIVE=/(^|[_\s-])negative([_\s-]|$)/i;
const NODE_HINT=/(cliptextencode|textencode|prompt)/i;
const TEXT_KEYS=["text","prompt","positive_prompt","positive","caption","prompt_text"];
function productionPrompt(prompt,plan={}){\n const lines=[String(prompt||"").trim()];\n if(plan.scene)lines.push("Setting: "+plan.scene+".");\n if(plan.visualStyle)lines.push("Visual style: "+plan.visualStyle+".");\n if(plan.lighting)lines.push("Lighting: "+plan.lighting+".");\n if(plan.weather)lines.push("Weather: "+plan.weather+".");\n if(plan.camera)lines.push("Camera language: "+plan.camera+".");\n const subjects=(plan.subjects||[]).map(s=>[s.identity||s.term||s.type,s.outfit?"wearing "+s.outfit:"",s.motion?"motion: "+s.motion:"",s.actions?.length?"actions: "+s.actions.join(", "):"",s.props?.length?"props: "+s.props.join(", "):""].filter(Boolean).join("; "));\n if(subjects.length)lines.push("Subjects and continuity: "+subjects.join(" | ")+".");\n const shots=(plan.shots||[]).map((s,i)=>"Shot "+(i+1)+" ("+(s.duration||"")+" seconds): "+(s.beat||"Continue the action")+".");\n if(shots.length)lines.push("Shot sequence: "+shots.join(" "));\n lines.push("Preserve character identity, wardrobe, props, spatial relationships and visual continuity across all shots. Do not introduce unrelated characters or events.");\n return lines.filter(Boolean).join("\\n");\n}\nfunction compile(workflow,prompt){
 if(!workflow||typeof workflow!=="object"||Array.isArray(workflow))throw new Error("Load a ComfyUI API-format workflow first.");
 const source=String(prompt||"").trim();if(!source)throw new Error("Enter a prompt before generating.");
 const copy=JSON.parse(JSON.stringify(workflow));let changed=[];
 for(const [id,node] of Object.entries(copy)){
  if(!node||typeof node!=="object"||!node.inputs)continue;
  const type=String(node.class_type||node.type||"");
  const title=String(node._meta?.title||node.title||"");
  if(NEGATIVE.test(type)||NEGATIVE.test(title))continue;
  const hinted=NODE_HINT.test(type)||NODE_HINT.test(title);
  if(!hinted)continue;
  for(const key of TEXT_KEYS){
   if(Object.prototype.hasOwnProperty.call(node.inputs,key)&&typeof node.inputs[key]==="string"){
    if(NEGATIVE.test(key))continue;
    node.inputs[key]=source;changed.push({nodeId:id,nodeType:type,input:key});
    break;
   }
  }
 }
 if(!changed.length)throw new Error("No positive text encoder was found. Load an API workflow containing a CLIPTextEncode, WanVideoTextEncode or compatible prompt node.");
 return {workflow:copy,changed};
}
window.CFLocalWorkflow={compile,productionPrompt,version:"1.1.0"};
})();