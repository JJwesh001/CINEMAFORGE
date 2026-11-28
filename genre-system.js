/* CINEMAFORGE Genre Direction System
 * Structured creative presets for production planning. These presets guide the Director;
 * they do not claim to unlock unsupported rendering capabilities in the browser prototype.
 */
(() => {
  "use strict";
  const packs = {
    cinematic:{label:"Cinematic drama",visual:"Photorealistic live-action",lighting:"motivated cinematic lighting, controlled contrast, natural skin and material response",camera:"deliberate dolly moves, composed wides, intimate close-ups",motion:"grounded human movement, subtle performance beats",world:"physically believable environments with layered depth",sound:"cinematic score, detailed ambience and restrained sound design"},
    photoreal:{label:"Photorealistic humans",visual:"Photorealistic live-action",lighting:"naturalistic key light, realistic bounce, detailed skin texture",camera:"portrait close-ups, eye-level coverage, smooth tracking",motion:"anatomically plausible gestures, facial performance and weight shifts",world:"lifelike locations, believable props and wardrobe",sound:"production ambience, dialogue-ready sound and subtle score"},
    kids3d:{label:"Children's 3D animation",visual:"High-end stylised 3D animation",lighting:"soft colourful studio lighting, appealing highlights",camera:"playful push-ins, expressive close-ups and fluid follow shots",motion:"clear readable poses, squash-and-stretch used selectively, expressive timing",world:"colourful friendly environments with tactile shapes",sound:"playful orchestration, character sounds and bright effects"},
    food:{label:"Animated food characters",visual:"Expressive 3D character animation",lighting:"warm appetising light, glossy highlights and soft fill",camera:"macro details, playful tracking and reveal shots",motion:"bouncy expressive character acting and clear silhouettes",world:"whimsical kitchens, miniature food worlds and oversized ingredients",sound:"comic accents, tactile food foley and upbeat music"},
    product:{label:"Product commercial",visual:"Premium photorealistic product advertising",lighting:"controlled studio reflections, rim lights and clean specular highlights",camera:"macro detail, slow orbit, precise slider moves and hero reveal",motion:"measured product rotation, liquid movement and elegant transitions",world:"minimal premium sets with art-directed surfaces",sound:"polished brand sonic identity, crisp foley and restrained music"},
    wildlife:{label:"Wildlife documentary",visual:"Photorealistic natural-history documentary",lighting:"available natural light and atmospheric conditions",camera:"long-lens observation, patient tracking and wide habitat views",motion:"species-appropriate animal movement and natural behaviour",world:"ecologically coherent habitats with environmental detail",sound:"authentic habitat ambience, wildlife calls and documentary score"},
    automotive:{label:"Automotive and racing",visual:"Photorealistic automotive cinema",lighting:"dramatic reflections, track lighting and directional highlights",camera:"low tracking rigs, aerial passes, wheel close-ups and pursuit shots",motion:"credible vehicle dynamics, tyre grip, suspension and speed cues",world:"believable roads, tracks, pit lanes and motion-blurred backgrounds",sound:"engine character, tyre noise, wind rush and impact foley"},
    action:{label:"Action and stunts",visual:"Photorealistic action cinema",lighting:"high-contrast practical lighting, atmospheric haze and sparks",camera:"dynamic tracking, controlled handheld, wide stunt geography",motion:"readable stunt choreography, physical impacts and clear cause-and-effect",world:"detailed practical locations with safe visual geography",sound:"layered impacts, debris, whooshes and dramatic score"},
    scifi:{label:"Science fiction",visual:"Cinematic science-fiction realism",lighting:"volumetric beams, emissive accents and atmospheric contrast",camera:"slow reveals, sweeping aerials and precise motion-control moves",motion:"deliberate mechanical motion and believable zero-gravity cues where relevant",world:"coherent futuristic architecture, interfaces and technology",sound:"designed electronic ambience, mechanical textures and expansive score"},
    fantasy:{label:"Fantasy and mythology",visual:"Epic fantasy cinema",lighting:"magical volumetric light, firelight and moonlit atmosphere",camera:"grand establishing shots, graceful orbits and character reveals",motion:"weighty creatures, elegant magic effects and expressive performances",world:"mythic landscapes, ancient architecture and detailed practical textures",sound:"orchestral scale, elemental effects and environmental ambience"},
    horror:{label:"Horror and suspense",visual:"Atmospheric horror cinema",lighting:"motivated low-key lighting, deep shadows and selective practical light",camera:"slow creeping push-ins, obstructed frames and tense locked shots",motion:"restrained unsettling movement, suspenseful pauses and sudden action",world:"textured locations, negative space and atmospheric depth",sound:"tension beds, sparse impacts, room tone and precise silence"},
    anime:{label:"Anime",visual:"2D anime-inspired animation",lighting:"graphic colour design, rim lighting and stylised shadows",camera:"dynamic compositions, dramatic close-ups and speed-line framing",motion:"expressive key poses, clear arcs and stylised action timing",world:"designed backgrounds, bold silhouettes and layered effects",sound:"stylised impacts, expressive performances and score"},
    music:{label:"Music video",visual:"Stylised music-video cinematography",lighting:"rhythmic colour, motivated practicals and expressive backlight",camera:"beat-synchronised cuts, orbit shots and fluid tracking",motion:"choreography, performance and transitions timed to rhythm",world:"bold art direction, atmospheric sets and visual motifs",sound:"music-led edit, performance audio and designed transitions"},
    fashion:{label:"Fashion and beauty",visual:"Luxury fashion editorial",lighting:"sculpted beauty light, soft highlights and controlled shadows",camera:"editorial portraits, runway tracking and fabric detail macros",motion:"confident posing, natural fabric movement and graceful turns",world:"minimal luxury sets, architectural locations and refined styling",sound:"refined fashion-film score and subtle environmental detail"},
    travel:{label:"Travel and adventure",visual:"Cinematic travel documentary",lighting:"natural golden hour, changing weather and authentic available light",camera:"aerial establishing views, walking POV and immersive tracking",motion:"natural human movement and environmental motion",world:"recognisable landscapes, local details and a strong sense of place",sound:"location ambience, cultural texture and uplifting score"},
    history:{label:"Historical epic",visual:"Period film realism",lighting:"period-motivated practical light, firelight and natural atmosphere",camera:"measured wides, tableau compositions and intimate character coverage",motion:"period-aware movement, crowd choreography and believable props",world:"historically researched architecture, costume and material culture",sound:"period atmosphere, orchestral score and grounded foley"},
    documentary:{label:"Documentary and journalism",visual:"Observational documentary realism",lighting:"available light and unobtrusive practical sources",camera:"human-scale handheld, interviews and contextual wides",motion:"unforced real-world behaviour and candid movement",world:"credible locations, contextual detail and natural atmosphere",sound:"clear dialogue, location sound and restrained score"},
    architecture:{label:"Architecture and interiors",visual:"Photorealistic architectural visualisation",lighting:"physically plausible daylight, interior bounce and balanced exposure",camera:"stable dolly, architectural pans and precise perspective",motion:"slow camera movement, subtle environmental life",world:"accurate geometry, materials, scale and spatial continuity",sound:"quiet environmental ambience and understated music"}
  };
  const styles = ["Match genre preset","Photorealistic live-action","Stylised 3D animation","2D animation","Anime-inspired","Documentary realism","Premium commercial","Fantasy illustration"];
  const motions = ["Match genre preset","Subtle and natural","Fluid and expressive","Fast and energetic","Heavy and powerful","Slow motion","Mechanical and precise"];
  const cameras = ["Match genre preset","Wide establishing","Portrait close-up","Smooth tracking","Dynamic handheld","Aerial / drone","Macro product detail","Orbit / reveal"];
  const $ = id => document.getElementById(id);
  function init() {
    const genre = $("cfGenre");
    if (!genre) return;
    genre.innerHTML = Object.entries(packs).map(([id,p])=>'<option value="'+id+'">'+p.label+'</option>').join("");
    $("cfVisualStyle").innerHTML = styles.map(x=>'<option>'+x+'</option>').join("");
    $("cfMotionStyle").innerHTML = motions.map(x=>'<option>'+x+'</option>').join("");
    $("cfCameraStyle").innerHTML = cameras.map(x=>'<option>'+x+'</option>').join("");
    [genre,$("cfVisualStyle"),$("cfMotionStyle"),$("cfCameraStyle")].forEach(el=>el.addEventListener("change",update));
    update();
  }
  function getSettings() {
    const id=$("cfGenre")?.value || "cinematic", p=packs[id]||packs.cinematic;
    const override=(key,base)=>{const v=$(key)?.value||"Match genre preset";return v==="Match genre preset"?base:v;};
    return {id,label:p.label,visualStyle:override("cfVisualStyle",p.visual),lighting:p.lighting,camera:override("cfCameraStyle",p.camera),motion:override("cfMotionStyle",p.motion),world:p.world,sound:p.sound};
  }
  function update() {
    const s=getSettings(), node=$("cfGenreSummary");
    if(node) node.textContent=s.visualStyle+" • "+s.lighting+". Camera: "+s.camera+". Motion: "+s.motion+".";
  }
  function setSettings(s={}) {
    if($("cfGenre")) $("cfGenre").value=packs[s.id]?s.id:"cinematic";
    ["cfVisualStyle","cfMotionStyle","cfCameraStyle"].forEach((id,i)=>{const v=[s.visualStyle,s.motion,s.camera][i];const el=$(id);if(el&&v)el.value=v;});
    update();
  }
  function direction() {
    const s=getSettings();
    return ["GENRE: "+s.label,"VISUAL TREATMENT: "+s.visualStyle,"LIGHTING: "+s.lighting,"CAMERA LANGUAGE: "+s.camera,"MOTION DIRECTION: "+s.motion,"WORLD DESIGN: "+s.world,"SOUND DIRECTION: "+s.sound].join("\n");
  }
  document.addEventListener("DOMContentLoaded",init);
  window.CFGenre={packs,getSettings,setSettings,direction,version:"1.0.0"};
})();
