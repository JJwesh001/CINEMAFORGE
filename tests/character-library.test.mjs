import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCharacter } from "../functions/_lib/characters.js";

test("character records require an identity and preserve continuity fields", () => {
  const value = normalizeCharacter({id:"char_1",name:"Mara",appearance:"Tall woman with dark curly hair",wardrobe:"Blue coat",voice:"Low and calm",notes:"Keep scar above left eyebrow"});
  assert.equal(value.id,"char_1");
  assert.equal(value.name,"Mara");
  assert.equal(value.wardrobe,"Blue coat");
  assert.equal(value.notes,"Keep scar above left eyebrow");
});

test("character records reject missing identity and unsafe IDs", () => {
  assert.throws(()=>normalizeCharacter({name:"Mara"}),/appearance are required/);
  assert.throws(()=>normalizeCharacter({id:"../bad",name:"Mara",appearance:"A person"}),/Invalid character ID/);
});
