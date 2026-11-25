/* CINEMAFORGE Permanent Knowledge Library
 * Deterministic, offline-first vocabulary and scene semantics.
 * This is authored software knowledge, not a trained model or external data feed.
 */
(() => {
  "use strict";
  const vocab = {
    subjects: {
      person:["person","people","man","woman","boy","girl","child","human","character","warrior","traveler","astronaut","pilot","doctor","soldier","dancer","chef","athlete","superhero","batman"],
      car:["car","vehicle","taxi","truck","van","bus","motorcycle","motorbike"],
      rocket:["rocket","spaceship","space ship","aircraft","plane","airplane"],
      cube:["robot","android","cube","box","square"],
      orb:["orb","sphere","ball","planet"],
      star:["star"], triangle:["triangle","pyramid"]
    },
    motions: {
      walk:["walk","walking","run","running","sprint","stroll","march","jog"],
      fly:["fly","flying","soar","soaring","glide","gliding","hover","hovering","take off","takeoff"],
      fall:["fall","falling","drop","dropping","plunge"],
      bounce:["bounce","bouncing","jump","jumping","leap","leaping"],
      spin:["spin","spinning","rotate","rotating","twirl"],
      rush:["rush","rushing","drive","driving","race","racing","chase","chasing","speed"],
      float:["float","floating","drift","drifting"]
    },
    actions: {
      eat:["eat","eating","eats","bite","biting","drink","drinking"],
      hold:["hold","holding","grip","gripping"],
      carry:["carry","carrying","wear","wearing","bring"],
      look:["look","looking","watch","watching","stare"],
      talk:["talk","talking","speak","speaking","whisper"],
      wave:["wave","waving","gesture"],
      ride:["ride","riding","cycle","cycling"],
      fight:["fight","fighting","battle","battling"],
      dance:["dance","dancing"],
      write:["write","writing","draw","drawing"],
      use:["use","using","operate","operating"]
    },
    props: {
      sandwich:["sandwich"], sword:["sword","blade"], bag:["bag","backpack","briefcase"],
      phone:["phone","mobile","smartphone"], camera:["camera"], bicycle:["bicycle","bike"],
      book:["book"], cup:["cup","mug","glass"], umbrella:["umbrella"], ball:["ball"]
    },
    scenes: {
      city:["city","downtown","urban","street","skyscraper","metropolis","tokyo","new york","london"],
      forest:["forest","woods","jungle","woodland","trees"],
      ocean:["ocean","sea","underwater","beach","waves"],
      desert:["desert","sand dunes","sahara"],
      mountain:["mountain","valley","cliff","canyon","cave"],
      space:["space","galaxy","cosmos","outer space"],
      sunset:["sunset","dusk","evening","twilight","golden hour"],
      day:["sunrise","daytime","daylight","sunny","morning"],
      night:["night","midnight","dark"]
    },
    cameras: {
      shake:["handheld","shaky camera","camera shake"],
      left:["pan left","tracking left","camera moves left"],
      right:["pan right","tracking right","camera moves right"],
      in:["zoom in","close up","close-up","push in","dolly in"],
      out:["zoom out","pull back","wide shot","establishing shot"]
    }
  };
  const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const has = (p, phrase) => new RegExp("(^|\\b)"+escapeRe(phrase.toLowerCase())+"(\\b|$)").test(p);
  const find = (p, group) => Object.entries(group).filter(([,terms])=>terms.some(term=>has(p,term))).map(([key])=>key);
  function analyze(prompt, base={}) {
    const p=String(prompt||"").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9\s-]/g," ").replace(/\s+/g," ").trim();
    const detectedSubjects=find(p,vocab.subjects);
    const motions=find(p,vocab.motions), actions=find(p,vocab.actions), props=find(p,vocab.props), scenes=find(p,vocab.scenes), cameras=find(p,vocab.cameras);
    const primary=detectedSubjects.length?detectedSubjects:(base.shapes||[]).length?base.shapes:["orb"];
    const count=Math.max(1,Math.min(4,primary.length));
    const subjectPlans=primary.slice(0,4).map((type,i)=>({
      type,
      motion: motions.find(m=>m==="fly"||m==="walk"||m==="rush"||m==="fall"||m==="bounce"||m==="spin"||m==="float") || base.motions?.[i] || base.motion || "float",
      actions: actions.slice(),
      props: props.slice(),
      style:/batman|superhero|caped vigilante|masked hero/.test(p)&&type==="person"?"caped_masked_hero":"normal"
    }));
    const shapeMap={person:"person",car:"car",rocket:"rocket",cube:"cube",orb:"orb",star:"star",triangle:"triangle"};
    const supported=subjectPlans.filter(s=>shapeMap[s.type]);
    const out={
      ...base,
      shapes:supported.length?supported.map(s=>shapeMap[s.type]):(base.shapes||["orb"]),
      motions:supported.length?supported.map(s=>s.motion):(base.motions||[base.motion||"float"]),
      styles:supported.map(s=>s.style),
      actions:supported.map(s=>s.actions),
      props:supported.map(s=>s.props),
      count:Math.max(base.count||1,Math.min(4,supported.length||1)),
      scene:scenes[0]||base.scene||"night",
      camera:cameras[0]||base.camera||"steady",
      knowledgePlan:{subjects:subjectPlans,actions,props,scene:scenes[0]||null,camera:cameras[0]||null,detectedTerms:[...detectedSubjects,...motions,...actions,...props,...scenes,...cameras]}
    };
    out.shape=out.shapes[0]||"orb";
    out.motion=out.motions[0]||"float";
    return out;
  }
  window.CFKnowledge={analyze, vocabulary:vocab, version:"1.0.0"};
})();