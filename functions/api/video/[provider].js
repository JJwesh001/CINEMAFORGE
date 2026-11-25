/* CINEMAFORGE Pages Function — provider relay
 * Forwards only allow-listed video API routes. No key persistence or logging.
 */
const JSON_HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
function reply(status,body){return new Response(JSON.stringify(body),{status,headers:JSON_HEADERS});}
export async function onRequest({request,params}){
 const provider=String(params.provider||"");
 if(!["agnes","vaideo"].includes(provider))return reply(404,{error:"Unknown provider route."});
 if(request.method!=="POST"&&request.method!=="GET")return reply(405,{error:"Method not allowed."});
 const key=request.headers.get("authorization")||"";
 if(!/^Bearer\s+\S+/i.test(key))return reply(401,{error:"A provider API key is required."});
 const incoming=new URL(request.url);let target;
 if(provider==="agnes"){
  if(request.method==="POST"){
   target="https://apihub.agnes-ai.com/v1/videos";
  }else{
   const id=incoming.searchParams.get("video_id"),model=incoming.searchParams.get("model_name");
   if(!id||!model||id.length>200||model!=="agnes-video-2.5-flash")return reply(400,{error:"Invalid Agnes polling parameters."});
   target="https://apihub.agnes-ai.com/agnesapi?"+new URLSearchParams({video_id:id,model_name:model});
  }
 }else{
  if(request.method==="POST"){
   target="https://app2.vaideo.org/api/v1/videos";
  }else{
   const id=incoming.searchParams.get("video_id");
   if(!id||!/^[A-Za-z0-9_-]{1,160}$/.test(id))return reply(400,{error:"Invalid Vaideo job ID."});
   target="https://app2.vaideo.org/api/v1/videos/"+encodeURIComponent(id);
  }
 }
 const headers={Authorization:key,Accept:"application/json"};
 let body;
 if(request.method==="POST"){
  const length=Number(request.headers.get("content-length")||0);
  if(length>32768)return reply(413,{error:"Request body is too large."});
  body=await request.text();
  if(body.length>32768)return reply(413,{error:"Request body is too large."});
  try{JSON.parse(body);}catch{return reply(400,{error:"Request body must be valid JSON."});}
  headers["Content-Type"]="application/json";
 }
 try{
  const upstream=await fetch(target,{method:request.method,headers,body});
  const text=await upstream.text();
  return new Response(text,{status:upstream.status,headers:{
   "content-type":upstream.headers.get("content-type")||"application/json; charset=utf-8",
   "cache-control":"no-store","x-content-type-options":"nosniff"
  }});
 }catch{
  return reply(502,{error:"The video provider could not be reached. No successful generation was confirmed."});
 }
}