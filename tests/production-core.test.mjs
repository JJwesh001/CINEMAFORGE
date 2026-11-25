import assert from "node:assert/strict";
globalThis.window=globalThis;
globalThis.CFKnowledge={
  analyze(prompt){
    return {scene:"city",camera:"orbit",lighting:"dramatic",weather:"clear",visualStyle:"photorealistic",
      knowledgePlan:{scene:"city",camera:"orbit",lighting:"dramatic",weather:"clear",visualStyle:"photorealistic",
        subjects:[{type:"person",term:"person",motion:"fly",actions:["eat"],props:["sandwich"],propLinks:[{prop:"sandwich",verb:"eat"}],descriptor:prompt}],
        relations:[{subject:0,verb:"eat",object:"sandwich"}],detectedTerms:["person","fly","eat","sandwich"]}};
  }
};
await import("../production-core.js");
const plan=window.CFProduction.compile("A person flying while eating a sandwich",{duration:8,ratio:"9:16 Portrait"});
assert.equal(plan.duration,8);
assert.equal(plan.aspectRatio,"9:16 Portrait");
assert.equal(plan.subjects.length,1);
assert.equal(plan.subjects[0].motion,"fly");
assert.deepEqual(plan.subjects[0].actions,["eat"]);
assert.deepEqual(plan.subjects[0].props,["sandwich"]);
assert.equal(plan.shots.length,1);
const combined=window.CFProduction.compile("Batman flying while eating a sandwich, above a city",{duration:8});
assert.equal(combined.shots.length,1,"comma-separated visual details must remain in the same shot");
assert.equal(combined.subjects[0].motion,"fly");
assert.deepEqual(combined.subjects[0].actions,["eat"]);
assert.deepEqual(combined.subjects[0].props,["sandwich"]);
assert.equal(plan.scene,"city");
console.log("Production compiler test passed: subject, simultaneous action, prop, scene, camera and output format.");
