import http from "node:http";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(ROOT, "data", "projects");
const HOST = process.env.CF_HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 8787);
const MAX_BODY = 2 * 1024 * 1024;
const MIME = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon",".md":"text/markdown; charset=utf-8"};

const json = (res, status, value) => {
  const body = JSON.stringify(value);
  res.writeHead(status, {"content-type":"application/json; charset=utf-8","content-length":Buffer.byteLength(body),"cache-control":"no-store","x-content-type-options":"nosniff"});
  res.end(body);
};
async function readBody(req) {
  let size=0, chunks=[];
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>MAX_BODY) throw Object.assign(new Error("Request body exceeds 2 MB."),{status:413});
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Request body must be valid JSON."),{status:400}); }
}
const validId = value => typeof value==="string" && /^[a-zA-Z0-9_-]{3,100}$/.test(value);
async function listProjects() {
  await fs.mkdir(DATA_DIR,{recursive:true});
  const names=await fs.readdir(DATA_DIR);
  const rows=await Promise.all(names.filter(n=>n.endsWith(".json")).map(async n=>{
    try{return JSON.parse(await fs.readFile(path.join(DATA_DIR,n),"utf8"));}catch{return null;}
  }));
  return rows.filter(Boolean).sort((a,b)=>String(b.updatedAt||"").localeCompare(String(a.updatedAt||"")));
}
async function handleApi(req,res,url) {
  if(req.method==="GET" && url.pathname==="/api/v1/health") {
    return json(res,200,{service:"cinemaforge-local-api",status:"ok",apiVersion:"v1",storage:"local-json",generationProvider:"not-configured"});
  }
  if(req.method==="GET" && url.pathname==="/api/v1/models") {
    return json(res,200,{models:[],message:"No generation model providers are configured. Connect and validate a licensed provider before enabling generation."});
  }
  if(req.method==="GET" && url.pathname==="/api/v1/projects") return json(res,200,{projects:await listProjects()});
  if(req.method==="PUT" && url.pathname==="/api/v1/projects") {
    const payload=await readBody(req), project=payload?.project;
    if(!project || !validId(project.id) || typeof project.name!=="string" || !Array.isArray(project.shots)) return json(res,422,{error:"Project must include a valid id, name and shots array."});
    const safe={...project,updatedAt:new Date().toISOString()};
    await fs.mkdir(DATA_DIR,{recursive:true});
    await fs.writeFile(path.join(DATA_DIR,project.id+".json"),JSON.stringify(safe,null,2),"utf8");
    return json(res,200,{project:safe,saved:true});
  }
  const match=url.pathname.match(/^\/api\/v1\/projects\/([a-zA-Z0-9_-]{3,100})$/);
  if(match && req.method==="GET") {
    try{return json(res,200,{project:JSON.parse(await fs.readFile(path.join(DATA_DIR,match[1]+".json"),"utf8"))});}
    catch{return json(res,404,{error:"Project not found."});}
  }
  if(match && req.method==="DELETE") {
    try{await fs.unlink(path.join(DATA_DIR,match[1]+".json"));return json(res,200,{deleted:true});}
    catch{return json(res,404,{error:"Project not found."});}
  }
  return json(res,404,{error:"API route not found."});
}
async function serveStatic(req,res,url) {
  let pathname=decodeURIComponent(url.pathname);
  if(pathname==="/")pathname="/index.html";
  const resolved=path.resolve(ROOT,"."+pathname);
  if(resolved!==ROOT && !resolved.startsWith(ROOT+path.sep))return json(res,403,{error:"Forbidden"});
  try{
    const stat=await fs.stat(resolved);
    if(!stat.isFile())return json(res,404,{error:"Not found"});
    const ext=path.extname(resolved).toLowerCase();
    res.writeHead(200,{"content-type":MIME[ext]||"application/octet-stream","content-length":stat.size,"x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin"});
    const data=await fs.readFile(resolved);res.end(data);
  }catch{return json(res,404,{error:"File not found"});}
}
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url||"/","http://localhost");
  try{
    if(url.pathname.startsWith("/api/"))await handleApi(req,res,url);
    else if(req.method==="GET"||req.method==="HEAD")await serveStatic(req,res,url);
    else json(res,405,{error:"Method not allowed"});
  }catch(error){json(res,error.status||500,{error:error.status?error.message:"Internal server error"});if(!error.status)process.stderr.write(String(error.stack||error)+"\n");}
});
server.listen(PORT,HOST,()=>process.stdout.write("CINEMAFORGE local server: http://"+HOST+":"+PORT+"\n"));
