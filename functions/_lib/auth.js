const decode = (part) => {
  const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return JSON.parse(atob(padded));
};

let jwksCache = null;
let jwksExpiresAt = 0;

async function getJwks(teamDomain) {
  if (jwksCache && Date.now() < jwksExpiresAt) return jwksCache;
  const response = await fetch(\`https://\${teamDomain}/cdn-cgi/access/certs\`, {
    headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new Error("Unable to retrieve Access signing keys.");
  const data = await response.json();
  if (!Array.isArray(data.keys) || !data.keys.length) throw new Error("Access signing keys are unavailable.");
  jwksCache = data.keys;
  jwksExpiresAt = Date.now() + 5 * 60 * 1000;
  return jwksCache;
}

export async function verifyAccessJwt(token, env, now = Math.floor(Date.now() / 1000)) {
  const domain = String(env.ACCESS_TEAM_DOMAIN || "").replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const audience = String(env.ACCESS_AUD || "");
  if (!domain || !audience) throw new Error("Access authentication is not configured.");
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("Invalid Access token.");
  const header = decode(parts[0]);
  const claims = decode(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported Access token.");
  if (claims.iss !== \`https://\${domain}\`) throw new Error("Invalid Access token issuer.");
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(audience)) throw new Error("Access token audience mismatch.");
  if (!claims.sub || !Number.isFinite(claims.exp) || claims.exp <= now) throw new Error("Access token has expired or lacks a subject.");
  if (claims.nbf && claims.nbf > now + 60) throw new Error("Access token is not active yet.");
  const jwks = await getJwks(domain);
  const jwk = jwks.find((key) => key.kid === header.kid && key.kty === "RSA");
  if (!jwk) throw new Error("Access signing key not found.");
  const publicKey = await crypto.subtle.importKey(
    "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
  );
  const signaturePart = parts[2].replace(/-/g, "+").replace(/_/g, "/");
  const signaturePadded = signaturePart + "=".repeat((4 - signaturePart.length % 4) % 4);
  const signature = Uint8Array.from(atob(signaturePadded), c => c.charCodeAt(0));
  const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, signature, signed);
  if (!valid) throw new Error("Access token signature is invalid.");
  return { id: String(claims.sub), email: typeof claims.email === "string" ? claims.email : null };
}
