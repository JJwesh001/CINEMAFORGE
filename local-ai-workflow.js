/* CINEMAFORGE Local AI Workflow Compiler
 * Injects the user's actual prompt into positive text-conditioning nodes
 * in a ComfyUI API-format workflow. Never rewrites negative prompts.
 */
(()=>{"use strict";
const NEGATIVE=/(^|[_\s-])negative([_\s-]|$)/i;
const NODE_HINT=/(cliptextencode|textencode|prompt)/i;
const TEXT_KEYS=["text","prompt","positive_prompt","positive","caption","prompt_text"];
function compile(workflow,prompt){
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
window.CFLocalWorkflow={compile,version:"1.0.0"};
})();