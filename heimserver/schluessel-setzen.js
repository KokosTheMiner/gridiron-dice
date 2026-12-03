// Trägt einen Schlüssel in geheim/schluessel.json ein (liest ihn von der Eingabe, nicht von der Befehlszeile).
// Aufruf am PC:  Read-Host "Schlüssel einfügen" | ssh heimserver "sudo -u heimserver node /opt/heimserver/schluessel-setzen.js anthropic"
// Erlaubte Namen: anthropic, openrouteservice, google, mail_adresse, mail_passwort (App-Passwort), mail_server (nur falls nötig)
"use strict";
const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "geheim", "schluessel.json");
const name = process.argv[2];
const PRUEF = { mail_adresse: v => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v), mail_passwort: v => v.replace(/\s+/g, "").length >= 8, mail_server: v => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(v), anthropic: v => /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(v), openrouteservice: v => /^[A-Za-z0-9=_-]{20,}$/.test(v), google: v => /^AIza[A-Za-z0-9_-]{30,}$/.test(v) };
if (!PRUEF[name]) { console.log("Unbekannter Name. Erlaubt: anthropic, openrouteservice, google, mail_adresse, mail_passwort, mail_server"); process.exit(1); }
let raw = "";
process.stdin.on("data", d => raw += d).on("end", () => {
  const v = raw.replace(/^﻿/, "").trim().replace(/^["']|["']$/g, "");
  if (!v) { console.log("Kein Schlüssel angekommen – nichts geändert."); process.exit(1); }
  const geheim = name === "mail_passwort";
  if (!PRUEF[name](v)) { console.log(`Das sieht nicht wie ein ${name}-Wert aus (Länge ${v.length}${geheim ? "" : `, beginnt mit "${v.slice(0, 7)}"`}) – nichts geändert.`); process.exit(1); }
  let j = {}; try { j = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) {}
  j[name] = v;
  fs.mkdirSync(path.dirname(FILE), { recursive: true, mode: 0o700 });
  const tmp = FILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(j, null, 2) + "\n", { mode: 0o600 }); fs.renameSync(tmp, FILE); fs.chmodSync(FILE, 0o600);
  console.log(geheim ? `✅ App-Passwort gespeichert (${v.replace(/\s+/g, "").length} Zeichen). Ein Neustart ist nicht nötig.` : name.startsWith("mail_") ? `✅ ${name} gespeichert: ${v}` : `✅ ${name}-Schlüssel gespeichert (Länge ${v.length}, endet auf …${v.slice(-4)}). Ein Neustart ist nicht nötig.`);
});
