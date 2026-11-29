(() => {
"use strict";
const request=async(path,options={})=>{
  const response=await fetch(path,{...options,headers:{"content-type":"application/json",...(options.headers||{})}});
  if(!response.ok)throw new Error("CINEMAFORGE API returned "+response.status);
  return response.json();
};
window.CFAPI={
  async health(){return request("/api/v1/health")},
  async listProjects(){return (await request("/api/v1/projects")).projects||[]},
  async saveProject(project){return (await request("/api/v1/projects",{method:"PUT",body:JSON.stringify({project})})).project},
  async deleteProject(id){return request("/api/v1/projects/"+encodeURIComponent(id),{method:"DELETE"})},
  async listModels(){return request("/api/v1/models")}
};
})();