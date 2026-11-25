/* CINEMAFORGE Permanent Knowledge Library v1.1
 * Offline-first scene vocabulary, semantic roles and relationship extraction.
 * Authored rules; not a trained model or an unlimited external knowledge feed.
 */
(() => {
  "use strict";
  const vocab = {
    subjects: {
      person:["person","people","man","woman","boy","girl","child","human","character","warrior","traveler","astronaut","pilot","doctor","soldier","dancer","chef","athlete","superhero","batman","ninja","king","queen","teacher","worker"],
      car:["car","vehicle","taxi","truck","van","bus","motorcycle","motorbike"],
      rocket:["rocket","spaceship","space ship","aircraft","plane","airplane","helicopter"],
      robot:["robot","android","machine","mech"],
      animal:["animal","dog","cat","horse","lion","tiger","elephant","bird","eagle","wolf","bear","snake","dinosaur","dragon","fish","shark","whale"],
      orb:["orb","sphere","ball","planet"],
      star:["star"], triangle:["triangle","pyramid"]
    },
    motions: {
      walk:["walk","walking","run","running","sprint","stroll","march","jog","crawl","climb","climbing"],
      fly:["fly","flying","soar","soaring","glide","gliding","hover","hovering","take off","takeoff","swoop"],
      fall:["fall","falling","drop","dropping","plunge","tumble"],
      bounce:["bounce","bouncing","jump","jumping","leap","leaping"],
      spin:["spin","spinning","rotate","rotating","twirl","turn around"],
      rush:["rush","rushing","drive","driving","race","racing","chase","chasing","speed","accelerate"],
      float:["float","floating","drift","drifting","hover"],
      swim:["swim","swimming","dive","diving","sail","sailing"],
      sit:["sit","sitting","seated","rest"],
      stand:["stand","standing","wait","waiting"]
    },
    actions: {
      eat:["eat","eating","eats","bite","biting","chew","chewing"],
      drink:["drink","drinking","sip","sipping"],
      hold:["hold","holding","grip","gripping","clutch"],
      carry:["carry","carrying","bring","bringing"],
      wear:["wear","wearing","dress","dressed in"],
      look:["look","looking","watch","watching","stare","staring","glance"],
      talk:["talk","talking","speak","speaking","whisper","shout","shouting"],
      wave:["wave","waving","gesture","gesturing"],
      ride:["ride","riding","cycle","cycling","drive","driving"],
      fight:["fight","fighting","battle","battling","punch","punching","kick","kicking"],
      dance:["dance","dancing"],
      write:["write","writing","draw","drawing","paint","painting"],
      use:["use","using","operate","operating"],
      open:["open","opening"], close:["close","closing"],
      throw:["throw","throwing","toss"], catch:["catch","catching"],
      kiss:["kiss","kissing"], hug:["hug","hugging","embrace"],
      build:["build","building","construct"], repair:["repair","fix","fixing"],
      point:["point","pointing"], listen:["listen","listening"], read:["read","reading"]
    },
    props: {
      sandwich:["sandwich"], food:["food","meal","pizza","burger","apple","bread","fruit"],
      sword:["sword","blade"], bag:["bag","backpack","briefcase","purse"],
      phone:["phone","mobile","smartphone"], camera:["camera"], bicycle:["bicycle","bike"],
      book:["book","notebook"], dress:["dress","short dress","gown"], cup:["cup","mug","glass","bottle"], umbrella:["umbrella"],
      ball:["ball"], keys:["keys"], laptop:["laptop","computer"], suitcase:["suitcase"],
      hat:["hat","helmet","cap"], shield:["shield"], rope:["rope"], tool:["tool","hammer"],
      flower:["flower","rose"], gift:["gift","present"], vehicle:["car","truck","motorcycle"]
    },
    scenes: {
      city:["city","downtown","urban","street","skyscraper","metropolis","tokyo","new york","london","paris","dubai","sharjah","nairobi"], park:["park","garden","public garden","green space"],
      forest:["forest","woods","jungle","woodland","trees"], park:["park","garden","playground"], ocean:["ocean","sea","underwater","beach","waves"],
      desert:["desert","sand dunes","sahara"], mountain:["mountain","valley","cliff","canyon","cave"],
      space:["space","galaxy","cosmos","outer space","moon","mars"],
      sunset:["sunset","dusk","evening","twilight","golden hour"], day:["sunrise","daytime","daylight","sunny","morning"],
      night:["night","midnight","dark"], village:["village","countryside","farm","rural"],
      room:["room","bedroom","kitchen","office","hallway","apartment"], castle:["castle","palace","fortress"],
      underwater:["underwater","ocean floor","coral reef"]
    },
    cameras: {
      shake:["handheld","shaky camera","camera shake"], left:["pan left","tracking left","camera moves left"],
      right:["pan right","tracking right","camera moves right"], in:["zoom in","close up","close-up","push in","dolly in"],
      out:["zoom out","pull back","wide shot","establishing shot"], follow:["tracking shot","camera follows","follow shot","tracking behind"],
      aerial:["aerial shot","bird's eye","overhead shot","drone shot"], orbit:["orbiting camera","camera circles","orbit shot"]
    },
    styles: {
      photorealistic:["photorealistic","photoreal","realistic","live action","lifelike"],
      animation:["animated","animation","cartoon","3d animation"],
      anime:["anime","manga"], fantasy:["fantasy","magical"], sci_fi:["sci-fi","science fiction","futuristic"],
      documentary:["documentary","news footage"], noir:["noir","black and white"]
    },
    lighting: {
      neon:["neon","cyberpunk","glowing lights"], dramatic:["dramatic","moody","cinematic lighting","low key"],
      bright:["bright","sunlit","daylight"], moonlight:["moonlight","moonlit"], soft:["soft light","diffused light"],
      backlit:["backlit","silhouette"], golden_hour:["golden hour","warm sunset"]
    },
    weather: {rain:["rain","rainy","storm","thunder","downpour"],snow:["snow","snowy","blizzard"],fog:["fog","mist","haze"],wind:["wind","windy","breeze"]},
    colors: {
      red:["red","crimson","scarlet"],blue:["blue","cyan","turquoise"],green:["green","emerald"],
      yellow:["yellow","gold","golden"],purple:["purple","violet"],white:["white"],black:["black"],
      orange:["orange"],pink:["pink"],silver:["silver","grey","gray"],brown:["brown"]
    }
  };
  const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const has = (p, phrase) => new RegExp("(^|\\b)"+escapeRe(phrase.toLowerCase())+"(\\b|$)").test(p);
  const find = (p, group) => Object.entries(group).filter(([,terms])=>terms.some(term=>has(p,term))).map(([key])=>key);
  const clean = s => String(s||"").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9\s-]/g," ").replace(/\s+/g," ").trim();
  const firstMention = (p, terms) => terms.filter(t=>has(p,t)).sort((a,b)=>p.indexOf(a)-p.indexOf(b))[0] || null;
  const subjectTerms = Object.entries(vocab.subjects).flatMap(([type,terms])=>terms.map(term=>({type,term}))).sort((a,b)=>b.term.length-a.term.length);
  function analyze(prompt, base={}) {
    const p=clean(prompt);
    const subjectHits=subjectTerms.filter(x=>has(p,x.term)).sort((a,b)=>p.indexOf(a.term)-p.indexOf(b.term));
    const uniqueSubjects=[];
    for(const hit of subjectHits) if(!uniqueSubjects.some(x=>x.type===hit.type)) uniqueSubjects.push({...hit,index:p.indexOf(hit.term)});
    const primary=uniqueSubjects.length?uniqueSubjects:(base.shapes||[]).map((type,i)=>({type,term:type,index:i}));
    const globalMotions=find(p,vocab.motions), globalActions=find(p,vocab.actions), globalProps=find(p,vocab.props);
    const clauses=p.split(/\\b(?:while|then|as|and|but|before|after|when)\\b|[,;.!?]+/).map(x=>x.trim()).filter(Boolean);
    const subjectPlans=primary.slice(0,6).map((s,i)=>{
      const start=s.index, next=primary[i+1]?.index??p.length;
      const local=p.slice(Math.max(0,start),Math.min(p.length,next));
      const localMotions=find(local,vocab.motions), localActions=find(local,vocab.actions);
      const localProps=find(local,vocab.props).filter(prop=>{
        if(prop==="camera" && !/(hold|holding|carry|carrying|use|using|with)\s+(a|the)?\s*camera/.test(local)) return false;
        if(prop==="vehicle" && s.type==="car") return false;
        return true;
      });
      const associatedActions=localActions.length?localActions:(!i?globalActions:[]);
      const propLinks=localProps.map(prop=>{
        const terms=vocab.props[prop]||[prop];
        const term=firstMention(local,terms);
        const at=term?local.indexOf(term):-1;
        const prior=Object.entries(vocab.actions).map(([verb,aliases])=>({verb,at:Math.max(...aliases.map(a=>local.lastIndexOf(a,at)).filter(n=>n>=0))})).filter(x=>x.at>=0).sort((a,b)=>b.at-a.at)[0];
        let verb=prior?.verb||"associated_with";
        if(prop==="bicycle"&&associatedActions.includes("ride"))verb="ride";
        return {prop,verb};
      });
      const associatedProps=propLinks.map(x=>x.prop);
      const style=/batman|superhero|caped vigilante|masked hero/.test(local)&&s.type==="person"?"caped_masked_hero":"normal";
      const outfit=/yellow\s+(?:short\s+)?dress|(?:short\s+)?yellow\s+dress/.test(local)?"yellow_dress":/dress|gown/.test(local)?"dress":null;
      return {type:s.type,term:s.term,motion:localMotions[0]||(!i?globalMotions[0]:null)||base.motions?.[i]||base.motion||"float",
        actions:associatedActions,props:associatedProps,propLinks,style,outfit,descriptor:local.slice(0,120)};
    });
    const shapeMap={person:"person",car:"car",rocket:"rocket",robot:"cube",animal:"animal",orb:"orb",star:"star",triangle:"triangle"};
    const renderable=subjectPlans.filter(s=>shapeMap[s.type]);
    const scenes=find(p,vocab.scenes), cameras=find(p,vocab.cameras), styles=find(p,vocab.styles), lights=find(p,vocab.lighting), weather=find(p,vocab.weather), colors=find(p,vocab.colors);
    const relations=[];
    subjectPlans.forEach((s,index)=>{
      s.actions.forEach(action=>relations.push({subject:index,verb:action,object:null}));
      (s.propLinks||s.props.map(prop=>({prop,verb:s.actions[0]||"associated_with"}))).forEach(link=>relations.push({subject:index,verb:link.verb,object:link.prop}));
      if(s.motion)relations.push({subject:index,verb:"moves_as",object:s.motion});
      const next=subjectPlans[index+1];
      if(next && s.actions.includes("look") && /look(?:ing)?\s+at/.test(p.slice(s.index,next.index))){
        relations.push({subject:index,verb:"look_at",object:{subject:index+1,type:next.type}});
      }
    });
    const out={
      ...base,
      shapes:renderable.length?renderable.map(s=>shapeMap[s.type]):(base.shapes||["orb"]),
      motions:renderable.length?renderable.map(s=>s.motion):(base.motions||[base.motion||"float"]),
      styles:renderable.map(s=>s.style),
      outfits:renderable.map(s=>s.outfit),
      actions:renderable.map(s=>s.actions),
      props:renderable.map(s=>s.props),
      colors:renderable.map((s,i)=>colors[i]||base.colors?.[i]||base.color||"#c6d0dc"),
      count:Math.max(base.count||1,Math.min(4,renderable.length||1)),
      scene:scenes[0]||base.scene||"night",
      camera:cameras[0]||base.camera||"steady",
      weather:weather[0]||base.weather||"clear",
      lighting:lights[0]||base.lighting||"natural",
      visualStyle:styles[0]||"unspecified",
      knowledgePlan:{
        subjects:subjectPlans,relations,clauses,
        actions:globalActions,props:globalProps,scene:scenes[0]||null,
        camera:cameras[0]||null,weather:weather[0]||null,lighting:lights[0]||null,
        visualStyle:styles[0]||null,colors,detectedTerms:[...uniqueSubjects.map(x=>x.type),...globalMotions,...globalActions,...globalProps,...scenes,...cameras,...styles,...lights,...weather,...colors]
      }
    };
    out.shape=out.shapes[0]||"orb";out.motion=out.motions[0]||"float";
    return out;
  }
  window.CFKnowledge={analyze,vocabulary:vocab,version:"1.1.0"};
})();