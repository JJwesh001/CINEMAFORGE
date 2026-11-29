export function normalizeCharacter(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Character must be a JSON object.");
  const character = {
    id: String(input.id || crypto.randomUUID()).slice(0, 80),
    name: String(input.name || "").trim().slice(0, 100),
    appearance: String(input.appearance || "").trim().slice(0, 5000),
    wardrobe: String(input.wardrobe || "").trim().slice(0, 2000),
    voice: String(input.voice || "").trim().slice(0, 1000),
    notes: String(input.notes || "").trim().slice(0, 3000),
    updated: new Date().toISOString()
  };
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(character.id)) throw new Error("Invalid character ID.");
  if (!character.name || !character.appearance) throw new Error("Character name and appearance are required.");
  return character;
}
