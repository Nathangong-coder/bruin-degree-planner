// Encrypts private/professors.js into docs/locked.js. The passcode is never written anywhere.
// Use:  PASSCODE="your passcode" node tools/lock.mjs
import { readFileSync, writeFileSync } from "node:fs";
const pass = process.env.PASSCODE;
if (!pass || pass.length < 12) { console.error("Set PASSCODE to 12 or more characters. The locked file is public, so short ones can be guessed."); process.exit(1); }
const src = readFileSync("private/professors.js", "utf8");
const { D, G } = new Function(src + ";return {D,G}")();
const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), n = 600000;
const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: n }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify({ D, G }))));
const b = u => Buffer.from(u).toString("base64");
writeFileSync("docs/locked.js", `// Professor write-ups, encrypted with AES-256-GCM. Rebuild with tools/lock.mjs.\nconst LOCKED=${JSON.stringify({ n, salt: b(salt), iv: b(iv), ct: b(ct) })};\n`);
console.log(`Locked ${Object.keys(D).length} write-ups and ${G.length} GE rows.`);
