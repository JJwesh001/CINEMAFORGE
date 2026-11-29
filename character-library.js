/* CINEMAFORGE Character Continuity Library — offline-first identity records. */
(() => {
  "use strict";
  const KEY = "cf_character_library_v1";
  const $ = id => document.getElementById(id);
  const read = () => { try { const x = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(x) ? x : []; } catch { return []; } };
  const write = items => { localStorage.setItem(KEY, JSON.stringify(items)); render(); };
  function render() {
    const host = $("cfCharacterList");
    if (!host) return;
    host.replaceChildren();
    const items = read();
    if (!items.length) { const empty=document.createElement("p"); empty.className="empty"; empty.textContent="No saved characters yet."; host.append(empty); return; }
    for (const item of items) {
      const card=document.createElement("div"); card.className="project";
      const name=document.createElement("strong"); name.textContent=item.name;
      const details=document.createElement("small"); details.textContent=[item.appearance,item.wardrobe].filter(Boolean).join(" • ");
      const actions=document.createElement("div"); actions.className="actions";
      const use=document.createElement("button"); use.textContent="Insert into brief";
      use.addEventListener("click",()=>insert(item));
      const remove=document.createElement("button"); remove.textContent="Delete"; remove.className="danger";
      remove.addEventListener("click",()=>{if(!confirm("Delete this character from the library?"))return;const ids=JSON.parse(localStorage.getItem("cf_character_deleted_ids_v1")||"[]");localStorage.setItem("cf_character_deleted_ids_v1",JSON.stringify([...new Set([...ids,String(item.id)])]));write(read().filter(x=>x.id!==item.id));});
      actions.append(use,remove);card.append(name,details,actions);host.append(card);
    }
  }
  function insert(item) {
    const prompt=$("mainPrompt"); if(!prompt)return;
    const block=[`Character: ${item.name}`,`Appearance: ${item.appearance}`,item.wardrobe&&`Wardrobe: ${item.wardrobe}`,item.voice&&`Voice: ${item.voice}`,item.notes&&`Continuity notes: ${item.notes}`].filter(Boolean).join(". ");
    prompt.value=(prompt.value.trim()?prompt.value.trim()+"\n\n":"")+block;
    prompt.dispatchEvent(new Event("input",{bubbles:true}));
    prompt.scrollIntoView({behavior:"smooth",block:"center"});
  }
  $("cfCharacterSave")?.addEventListener("click",()=>{
    const item={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name:$("cfCharacterName").value.trim(),appearance:$("cfCharacterAppearance").value.trim(),wardrobe:$("cfCharacterWardrobe").value.trim(),voice:$("cfCharacterVoice").value.trim(),notes:$("cfCharacterNotes").value.trim(),updated:new Date().toISOString()};
    if(!item.name||!item.appearance){$("cfCharacterStatus").textContent="Add a character name and appearance description.";return;}
    write([item,...read().filter(x=>x.id!==item.id)]);
    ["cfCharacterName","cfCharacterAppearance","cfCharacterWardrobe","cfCharacterVoice","cfCharacterNotes"].forEach(id=>$(id).value="");
    $("cfCharacterStatus").textContent="Character saved to your local continuity library. Use account sync to back it up across devices.";
  });
  window.CFCharacterLibrary=Object.freeze({all:read,add:item=>write([item,...read().filter(x=>x.id!==item.id)]),remove:id=>write(read().filter(x=>x.id!==id)),insert,refresh:render});
  render();
})();
