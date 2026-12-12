// ETA-Kessel-Modul für den Heimserver
// Fragt den ETA Twin (ETAtouch-Webservice) alle 2 Minuten ab – NUR LESEN (GET), nie Werte setzen.
// - Live-Werte + Verlauf der letzten 48 h
// - Tageszähler (Betriebsstunden, Heizbetriebe, Pellets-kg) für Diagramme
// - erkennt "Kessel befüllt" (Isoliertür auf + danach Heizen) und Pelletsbrenner ein/aus → Vorschläge fürs Heizbuch
// - Hinweise per Web Push: Störung, Puffer niedrig, Pelletsvorrat niedrig, Kessel nicht erreichbar
// Schreibt nichts in die Heizbuch-Daten – das macht die App selbst.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ETA = process.env.ETA_URL || "http://192.168.133.38:8080";
const DIR = path.join(__dirname, "data", "eta");
const FILE = path.join(DIR, "eta.json");
const PUBLIC_URL = "https://heimserver.tail3903ae.ts.net";
const POLL = 2 * 60000;
const KEEP_VERLAUF = 48 * 3600e3, KEEP_TAGE = 800, KEEP_EVENTS = 60 * 864e5;
fs.mkdirSync(DIR, { recursive: true });
const log = (...a) => console.log(new Date().toISOString(), "[eta]", ...a);

// Werte, die abgefragt werden (Pfade aus /user/menu des Kessels, siehe heizung/eta-webservice.md)
const VARS = {
  holzZ: "/48/10391/0/0/12000",   // Zustand Holzkessel (Text)
  kessel: "/48/10391/0/11109/0", soll: "/48/10391/0/0/12001", abgas: "/48/10391/0/11110/0",
  leist: "/48/10391/0/0/12077",   // angeforderte Leistung kW (wie am Display)
  o2: "/48/10391/0/11108/2060", druck: "/48/10391/0/0/12180", tuer: "/48/10391/0/11193/0",
  holzVlh: "/48/10391/0/0/12153", holzHb: "/48/10391/0/0/12017", holzZue: "/48/10391/0/0/12018", gebl: "/48/10391/0/0/12299",
  pelZ: "/40/10401/0/0/19402", pelEin: "/40/10401/0/0/12080", pelVlh: "/40/10401/0/0/12153", pelKg: "/40/10401/0/0/12016",
  pelHb: "/40/10401/0/0/12017", behaelter: "/40/10401/0/0/12011", lager: "/40/10201/0/0/12015", lagerWarn: "/40/10201/0/0/12042",
  puf: "/120/10601/0/0/12528", p1: "/120/10601/0/11327/0", p2: "/120/10601/0/11328/0", p3: "/120/10601/0/11329/0", p4: "/120/10601/0/11330/0",
  pufZ: "/120/10601/0/0/12208", aussen: "/120/10601/0/0/12197", ww: "/79/10531/0/11148/0",
  hkAlt: "/120/10101/0/0/12090", fbh: "/120/10102/0/0/12090", hkNeu: "/120/10103/0/0/12090",
  holzEin: "/48/10391/0/0/12080",   // Ein/Aus-Taste Holzkessel (Ein = Bereitschaft/automatische Zündung aktiv)
  ruecklauf: "/48/10391/0/11163/0", kpumpe: "/48/10391/0/11123/0", kpumpePel: "/40/10401/0/11123/0",   // Rücklaufmischer °C, Kesselpumpe % (Holz- und Pelletteil getrennt)
  fwmPumpe: "/79/10531/0/11280/0", beimisch: "/79/10531/0/11270/0",   // Frischwassermodul: Pufferpumpe %, Beimischpumpe %
  hkpAlt: "/120/10101/0/11124/0", hkpFbh: "/120/10102/0/11124/0", hkpNeu: "/120/10103/0/11124/0",   // Heizkreispumpen Ein/Aus
  geblU: "/48/10391/0/11120/2111"   // Abgasgebläse Ist-Drehzahl U/min
};
// Dauerhafte Aufzeichnung (Reiter "Kessel"): eine Datei je Tag, eine Zeile (JSON-Array) je Abfrage.
// Neue Spalten nur hinten anhängen!
const SPALTEN = ["t", "kessel", "soll", "ruecklauf", "abgas", "o2", "puf", "p1", "p2", "p3", "p4", "aussen", "ww", "leist", "druck",
  "kpumpe", "fwmPumpe", "beimisch", "hkpAlt", "hkpFbh", "hkpNeu", "holz", "pel", "tuer", "holzEin",
  "kwHolz", "kwPel", "holzSt", "pelSt", "pelTaste", "holzVlh", "pelVlh", "geblU",
  "pelKg", "behaelter", "kwPelKg"];   // ab 6.12.: pel = Brenner brennt (vorher Taste) · ab 7.12.: Pellet-Gesamtverbrauch kg, Tagesbehälter kg, kW aus Verbrauch
const ARCHIV = path.join(DIR, "archiv");
fs.mkdirSync(ARCHIV, { recursive: true });
const DEFAULT_CFG = { pufMin: 20, lagerMin: 100, stoerung: true, puffer: true, pellets: true, offline: true,
  holzNenn: 40, pelNenn: 40, kwhVoll: 160, lernen: 5, kwhKg: 4.8, wirkung: 0.9 };   // kW Nennleistung, kWh je voller Füllung (wird eingelernt), Anzahl Bestätigungen

/* ---------------- Speicher ---------------- */
let G = { cfg: { ...DEFAULT_CFG }, live: null, verlauf: [], tage: {}, vorschl: [], runs: [], fuell: [], storno: [], subs: {}, warn: {}, seit: Date.now() };
try { G = Object.assign(G, JSON.parse(fs.readFileSync(FILE, "utf8"))); G.cfg = { ...DEFAULT_CFG, ...G.cfg }; } catch (e) {}
let saveTimer = null;
function touch() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 500); }
function flush() { clearTimeout(saveTimer); saveTimer = null; const tmp = FILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(G)); fs.renameSync(tmp, FILE); }

/* ---------------- Kessel lesen ---------------- */
const attr = (s, n) => { const m = s.match(new RegExp(`\\b${n}="([^"]*)"`)); return m ? m[1] : null; };
const unxml = s => String(s || "").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s*\n\s*/g, " ").trim();
// "Nachricht" = normale Information des Kessels (z. B. Abbrand beendet), keine Störung
const istStoerung = e => !/nachricht|info|hinweis/i.test(e.prio || "");
async function getText(p, ms = 10000) {
  const r = await fetch(ETA + p, { signal: AbortSignal.timeout(ms) });   // nur GET!
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
  return await r.text();
}
async function readVar(uri) {
  const x = await getText("/user/var" + uri);
  const m = x.match(/<value([^>]*)>([^<]*)<\/value>/);
  if (!m) throw new Error("kein Wert " + uri);
  const unit = attr(m[1], "unit") || "", str = unxml(attr(m[1], "strValue")), sc = +attr(m[1], "scaleFactor") || 1, raw = +m[2];
  if (str === "xxx" || /^-+$/.test(str)) return null;   // "---" = gerade kein Messwert
  if (unit === "s") return Math.round(raw / 3.6) / 1000;               // Sekunden → Stunden (fein genug für kW-Berechnung)
  if (unit === "°C" || unit === "%" || unit === "bar" || unit === "kg" || unit === "kW" || unit === "U/min") return Math.round(raw / sc * 100) / 100;
  if (!unit && /^-?\d+$/.test(str)) return +str;                       // Zähler
  return str;                                                         // Text (Zustand)
}
async function readErrors() {
  const x = await getText("/user/errors");
  const out = [];
  for (const m of x.matchAll(/<error([^>]*)>([^<]*)<\/error>/g)) {
    const e = { msg: unxml(attr(m[1], "msg") || ""), prio: attr(m[1], "priority") || "", zeit: attr(m[1], "time") || "", text: unxml(m[2]).trim() };
    e.stoer = istStoerung(e); out.push(e);
  }
  return out;
}

/* ---------------- Hilfen ---------------- */
const ymd = t => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" });
const heizt = z => typeof z === "string" && /heiz|zünd|anheiz|start/i.test(z) && !/aus|bereit|glut|verriegel/i.test(z);
// Pellets laufen nur, wenn der Brenner wirklich brennt – "Ein" an der Taste heißt nur Bereitschaft (z. B. "Verriegelt")
const pelletAn = v => heizt(v.pelZ);
// echtes Feuer (nicht nur "Startvorgang" beim Türöffnen)
const feuer = z => typeof z === "string" && /heizen|zünd/i.test(z) && !/bereit|verriegel/i.test(z);
// Zustand als Zahl fürs Archiv: 0 aus · 1 bereit/wartet · 2 Zündung/Start · 3 Heizen · 4 Glut/Ausbrennen
function zustCode(z) {
  if (typeof z !== "string" || !z) return null;
  if (/verriegel|bereit|wartet/i.test(z)) return 1;
  if (/zünd|start|anheiz/i.test(z)) return 2;
  if (/glut|ausbrenn|nachlauf/i.test(z)) return 4;
  if (/heiz/i.test(z)) return 3;
  return 0;
}
const kwRund = x => x == null || !isFinite(x) ? null : Math.round(Math.max(0, x) * 10) / 10;

/* ---------------- Abfrage ---------------- */
let busy = false;
async function poll() {
  if (busy) return; busy = true;
  const t = Date.now();
  try {
    const v = {};
    const keys = Object.keys(VARS);
    for (let i = 0; i < keys.length; i += 4) {            // höchstens 4 Anfragen gleichzeitig – Kessel schonen
      await Promise.all(keys.slice(i, i + 4).map(async k => { try { v[k] = await readVar(VARS[k]); } catch (e) { v[k] = null; } }));
    }
    if (v.kessel == null && v.puf == null && v.holzZ == null) throw new Error("keine Werte");
    if (v.kpumpePel != null && (v.kpumpe == null || v.kpumpePel > v.kpumpe)) v.kpumpe = v.kpumpePel;   // dieselbe Pumpe – Holz- oder Pelletteil steuert sie
    let err = []; try { err = await readErrors(); } catch (e) {}
    const prev = G.live && G.live.ok ? G.live : null;
    G.live = { ok: true, t, v, err };
    verarbeite(t, v, err, prev ? prev.v : null);
    G.warn.offline = null;
    touch();
  } catch (e) {
    if (!G.live || G.live.ok) log("Kessel nicht erreichbar:", e.message);
    G.live = { ...(G.live || {}), ok: false, fehler: e.message, versuch: t };
    pruefeOffline(t);
    touch();
  } finally { busy = false; }
}

// Echte Leistung aus den Volllaststunden: 1 h Zähler-Zuwachs je Stunde = Nennleistung.
// Der Zähler springt in 100-s-Schritten → über 20 min mitteln, sonst hüpft die Linie (33/44 kW bei 40 kW).
const KW_FENSTER = 20 * 60000;
// Pellet-Leistung aus dem Verbrauch: Zähler in ganzen kg → über 60 min mitteln. kg × Heizwert × Wirkungsgrad = kWh
const KG_FENSTER = 60 * 60000;
const kgKw = (dkg, h) => kwRund(Math.min(45, dkg / h * G.cfg.kwhKg * G.cfg.wirkung));
function leistungKg(t, kg) {
  const H = G.kgHist || (G.kgHist = []);
  if (kg == null) return null;
  H.push([t, kg]);
  while (H.length > 1 && H[1][0] <= t - KG_FENSTER) H.shift();
  if (H[0][0] < t - KG_FENSTER - 15 * 60000) H.splice(0, H.length - 1);
  const a = H[0]; if (!a || t - a[0] < 20 * 60000) return null;
  return kgKw(kg - a[1], (t - a[0]) / 3600e3);
}
function leistung(t, v) {
  const H = G.vlhHist || (G.vlhHist = []);
  H.push([t, v.holzVlh, v.pelVlh]);
  while (H.length > 1 && H[1][0] <= t - KW_FENSTER) H.shift();
  if (H[0][0] < t - KW_FENSTER - 15 * 60000) H.splice(0, H.length - 1);   // Lücke (Server aus) → neu anfangen
  const a = H[0], out = { kwHolz: null, kwPel: null };
  if (!a || t - a[0] < 3 * 60000) {   // noch zu wenig Abstand: letzten Wert weiterführen
    const l = G.kwLast; if (l && t - l.t < 10 * 60000) return { kwHolz: l.kwHolz, kwPel: l.kwPel };
    return out;
  }
  const h = (t - a[0]) / 3600e3;
  if (v.holzVlh != null && a[1] != null) out.kwHolz = kwRund(Math.min(60, (v.holzVlh - a[1]) / h * G.cfg.holzNenn));
  if (v.pelVlh != null && a[2] != null) out.kwPel = kwRund(Math.min(45, (v.pelVlh - a[2]) / h * G.cfg.pelNenn));
  G.kwLast = { t, ...out };
  return out;
}

function verarbeite(t, v, err, pv) {
  const kw = leistung(t, v);
  v.kwHolz = kw.kwHolz; v.kwPel = kw.kwPel;
  v.kwPelKg = leistungKg(t, v.pelKg);
  // Verlauf (für das kleine Diagramm) – Index 8/9 = echte Leistung Holz/Pellets
  G.verlauf.push([t, v.kessel, v.puf, v.aussen, v.abgas, heizt(v.holzZ) ? 1 : 0, pelletAn(v) ? 1 : 0, v.leist, v.kwHolz, v.kwPel]);
  while (G.verlauf.length && G.verlauf[0][0] < t - KEEP_VERLAUF) G.verlauf.shift();
  archiviere(t, v);

  // Tageszähler: erster und letzter Stand des Tages + Außentemperatur
  const d = ymd(t), Z = { hv: v.holzVlh, hb: v.holzHb, hz: v.holzZue, pv: v.pelVlh, pkg: v.pelKg, pb: v.pelHb, lager: v.lager };
  const T = G.tage[d] || (G.tage[d] = { a: Z, tmin: null, tmax: null, tsum: 0, tn: 0, heiz: 0, pel: 0 });
  T.e = Z;
  if (v.aussen != null) { T.tmin = T.tmin == null ? v.aussen : Math.min(T.tmin, v.aussen); T.tmax = T.tmax == null ? v.aussen : Math.max(T.tmax, v.aussen); T.tsum += v.aussen; T.tn++; }
  const lastT = G.verlauf.length > 1 ? G.verlauf[G.verlauf.length - 2][0] : t, gap = Math.min(10, (t - lastT) / 60000);
  if (heizt(v.holzZ)) T.heiz += gap;
  if (pelletAn(v)) T.pel += gap;
  const tk = Object.keys(G.tage).sort(); while (tk.length > KEEP_TAGE) delete G.tage[tk.shift()];

  if (pv) {
    // Kessel befüllt? Tür geht auf → merken. Danach Tür zu UND (Bereitschaft "Ein" ODER echtes Feuer) → Füllung.
    // Nur Tür auf/zu ohne Bereitschaft und ohne Anheizen (z. B. Putzen) zählt nicht.
    const tuerAuf = v.tuer && v.tuer !== "Geschlossen", warAuf = pv.tuer && pv.tuer !== "Geschlossen";
    if (tuerAuf && !warAuf) G.tuer = { t: t - 60000, vlh: pv.holzVlh ?? v.holzVlh };   // Tür ging zwischen den Abfragen auf
    if (G.tuer && !tuerAuf) {
      if (v.holzEin === "Ein" || feuer(v.holzZ)) {
        neueFuellung(G.tuer.t, G.tuer.vlh, feuer(v.holzZ) ? (feuer(pv.holzZ) ? "Tür auf während des Abbrands – nachgelegt" : "Tür auf, danach angeheizt") : "Tür auf, danach Bereitschaft (automatische Zündung)");
        G.tuer = null;
      } else if (t - G.tuer.t > 90 * 60000) G.tuer = null;
    }
    const neuerBetrieb = v.holzHb != null && pv.holzHb != null && v.holzHb > pv.holzHb;
    if (neuerBetrieb && !G.tuer && !G.fuell.some(f => !f.fertig || t - f.t < 6 * 3600e3))   // wartet noch eine Füllung auf ihren Abbrand → gehört dazu
      neueFuellung(t, pv.holzVlh, "neuer Heizbetrieb (Tür nicht erkannt)");
    fuellungFortschreiben(t, v);

    // Pelletsbrenner ein/aus
    if (pelletAn(v) && !pelletAn(pv)) G.runs.push({ id: "p" + t, s: t, kg0: v.pelKg, vlh0: v.pelVlh });
    if (!pelletAn(v) && pelletAn(pv)) { const r = G.runs.filter(r => !r.e).pop(); if (r) { r.e = t; r.kg = v.pelKg != null && r.kg0 != null ? Math.round((v.pelKg - r.kg0) * 10) / 10 : null; r.vlh = v.pelVlh != null && r.vlh0 != null ? Math.round((v.pelVlh - r.vlh0) * 100) / 100 : null; } }
  }
  const alt = t - KEEP_EVENTS;
  G.vorschl = G.vorschl.filter(x => x.t > alt);
  G.fuell = G.fuell.filter(f => !f.fertig || f.t > t - 120 * 864e5);
  G.runs = G.runs.filter(r => !r.e || r.e > alt);

  hinweise(t, v, err);
}
/* ---------------- Archiv (Tagesdateien) ---------------- */
const onoff = x => x == null ? null : /^(ein|an|on)\b/i.test(String(x)) ? 1 : /^(aus|off)\b/i.test(String(x)) ? 0 : (typeof x === "number" ? (x > 0 ? 1 : 0) : null);
function zeile(t, v) {
  const r = { t, ...v, holz: heizt(v.holzZ) ? 1 : 0, pel: pelletAn(v) ? 1 : 0, tuer: v.tuer == null ? null : v.tuer !== "Geschlossen" ? 1 : 0,
    holzEin: onoff(v.holzEin), hkpAlt: onoff(v.hkpAlt), hkpFbh: onoff(v.hkpFbh), hkpNeu: onoff(v.hkpNeu),
    holzSt: zustCode(v.holzZ), pelSt: zustCode(v.pelZ), pelTaste: onoff(v.pelEin) };
  return SPALTEN.map(k => { const x = r[k]; return typeof x === "number" && isFinite(x) ? x : null; });
}
function archiviere(t, v) {
  try { fs.appendFileSync(path.join(ARCHIV, ymd(t) + ".jsonl"), JSON.stringify(zeile(t, v)) + "\n"); }
  catch (e) { log("Archiv-Fehler", e.message); }
}
// Beim ersten Start mit Archiv: die vorhandenen 48 h aus dem kurzen Verlauf übernehmen
if (!fs.readdirSync(ARCHIV).some(f => f.endsWith(".jsonl")) && G.verlauf.length) {
  for (const p of G.verlauf) {
    const r = { t: p[0], kessel: p[1], puf: p[2], aussen: p[3], abgas: p[4], holz: p[5], pel: p[6], leist: p[7] };
    fs.appendFileSync(path.join(ARCHIV, ymd(p[0]) + ".jsonl"), JSON.stringify(SPALTEN.map(k => r[k] ?? null)) + "\n");
  }
  log("Archiv aus Verlauf angelegt:", G.verlauf.length, "Zeilen");
}
const AN_AUS = new Set(["hkpAlt", "hkpFbh", "hkpNeu", "holz", "pel", "tuer", "holzEin", "holzSt", "pelSt", "pelTaste", "holzVlh", "pelVlh", "pelKg"]);   // beim Zusammenfassen Maximum statt Mittel
function kwNachrechnen(rows) {
  const iT = 0, iHV = SPALTEN.indexOf("holzVlh"), iPV = SPALTEN.indexOf("pelVlh"), iKH = SPALTEN.indexOf("kwHolz"), iKP = SPALTEN.indexOf("kwPel");
  let j = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]; if (r[iHV] == null && r[iPV] == null) continue;
    while (j < i && rows[j + 1][iT] <= r[iT] - KW_FENSTER) j++;
    // Anfang des Fensters: ältester Punkt mit Zählerstand, ohne Lücke dazwischen
    let a = null; for (let k = j; k < i; k++) if (rows[k][iHV] != null && r[iT] - rows[k][iT] <= KW_FENSTER + 15 * 60000) { a = rows[k]; break; }
    if (!a || r[iT] - a[iT] < 3 * 60000) continue;
    const h = (r[iT] - a[iT]) / 3600e3;
    if (r[iHV] != null && a[iHV] != null) r[iKH] = kwRund(Math.min(60, (r[iHV] - a[iHV]) / h * G.cfg.holzNenn));
    if (r[iPV] != null && a[iPV] != null) r[iKP] = kwRund(Math.min(45, (r[iPV] - a[iPV]) / h * G.cfg.pelNenn));
  }
  // kW aus dem Pelletverbrauch (60-min-Fenster)
  const iKG = SPALTEN.indexOf("pelKg"), iKK = SPALTEN.indexOf("kwPelKg");
  j = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]; if (r[iKG] == null) continue;
    while (j < i && rows[j + 1][iT] <= r[iT] - KG_FENSTER) j++;
    let a = null; for (let k = j; k < i; k++) if (rows[k][iKG] != null && r[iT] - rows[k][iT] <= KG_FENSTER + 15 * 60000) { a = rows[k]; break; }
    if (!a || r[iT] - a[iT] < 20 * 60000) continue;
    r[iKK] = kgKw(r[iKG] - a[iKG], (r[iT] - a[iT]) / 3600e3);
  }
  return rows;
}
function archivLesen(von, bis, max) {
  const rows = [], von0 = von; von -= KG_FENSTER;   // für die kW-Glättung etwas früher anfangen
  for (let d = new Date(ymd(von) + "T12:00:00Z"), ende = ymd(bis), n = 0; n < 400; n++, d.setUTCDate(d.getUTCDate() + 1)) {
    const tag = d.toISOString().slice(0, 10);
    if (tag > ende) break;
    let s; try { s = fs.readFileSync(path.join(ARCHIV, tag + ".jsonl"), "utf8"); } catch { continue; }
    for (const l of s.split("\n")) { if (!l) continue; try { const r = JSON.parse(l); if (r[0] >= von && r[0] <= bis) rows.push(r); } catch {} }
  }
  kwNachrechnen(rows);
  while (rows.length && rows[0][0] < von0) rows.shift();
  von = von0;
  if (rows.length <= max) return rows;
  // Zusammenfassen: Messwerte gemittelt, Ein/Aus = "war an" (Maximum)
  const step = (bis - von) / max, out = [];
  let b = null, cnt = null, cur = -1;
  const fertig = () => { if (!b) return; out.push(b.map((x, i) => i === 0 ? x : x == null ? null : AN_AUS.has(SPALTEN[i]) ? x : Math.round(x / cnt[i] * 100) / 100)); };
  for (const r of rows) {
    const k = Math.floor((r[0] - von) / step);
    if (k !== cur) { fertig(); cur = k; b = r.map((x, i) => i === 0 ? r[0] : x); cnt = r.map(x => x == null ? 0 : 1); continue; }
    for (let i = 1; i < r.length; i++) {
      const x = r[i]; if (x == null) continue;
      if (b[i] == null) { b[i] = x; cnt[i] = 1; }
      else if (AN_AUS.has(SPALTEN[i])) b[i] = Math.max(b[i], x);
      else { b[i] += x; cnt[i]++; }
    }
  }
  fertig();
  return out;
}

/* ---------------- Füllungen: automatisch erkennen + Füllmenge aus der gelieferten Wärme ---------------- */
const viertel = x => Math.min(1, Math.max(0.25, Math.round(x * 4) / 4));
function neueFuellung(t, vlh, grund) {
  if (G.fuell.some(f => Math.abs(f.t - t) < 45 * 60000)) return;
  const vor = G.fuell.filter(f => !f.fertig && f.t < t).pop();
  if (vor && !vor.brannte) return;   // vor dem Anzünden nochmal Tür auf (mehr Holz rein) = dieselbe Füllung
  if (vor) { vor.vlhE = vlh; vor.geteilt = true; abschliessen(vor, t); }   // Wärme davor gehört zur vorigen Füllung
  G.fuell.push({ id: "f" + t, t, grund, vlh0: vlh, brannte: false });
  log("Füllung erkannt:", new Date(t).toLocaleString("de-AT"), grund);
}
function abschliessen(f, t) {
  f.fertig = t;
  f.kwh = f.vlhE != null && f.vlh0 != null ? Math.round((f.vlhE - f.vlh0) * G.cfg.holzNenn) : null;
  if (f.kwh != null && f.kwh > 5) {
    f.anteil = viertel(f.kwh / G.cfg.kwhVoll);
    if (f.ok != null && f.kwh > 20) { f.best = t; lerne(); }          // Menge vorher schon von Hand angegeben → daraus lernen
    else if (gelernt() >= G.cfg.lernen) f.ok = f.anteil;   // genug eingelernt → ohne Nachfrage übernehmen
  } else { f.anteil = null; G.storno.push("eta-fill-" + f.t); }   // kein Abbrand → Eintrag wieder entfernen
  log("Füllung abgeschlossen:", new Date(f.t).toLocaleString("de-AT"), f.kwh, "kWh →", f.anteil);
}
function fuellungFortschreiben(t, v) {
  const f = G.fuell.filter(f => !f.fertig).pop(); if (!f) return;
  if (feuer(v.holzZ)) f.brannte = true;
  if (v.holzVlh != null && (f.vlhL == null || v.holzVlh > f.vlhL + 0.001)) { f.vlhL = v.holzVlh; f.vlhLT = t; }
  // Abbrand zu Ende: es hat gebrannt, Kessel heizt nicht mehr und der Zähler steht seit 20 min
  if (f.brannte && !heizt(v.holzZ) && t - (f.vlhLT || t) > 20 * 60000) { f.vlhE = v.holzVlh; abschliessen(f, t); }
  else if (!f.brannte && t - f.t > 36 * 3600e3) { f.vlhE = v.holzVlh; abschliessen(f, t); }
}
const gelernt = () => G.fuell.filter(f => f.best).length;
function lerne() {   // kWh je voller Füllung = Median der bestätigten Füllungen (die letzten 10)
  const w = G.fuell.filter(f => f.best && f.kwh > 20 && f.ok > 0).slice(-10).map(f => f.kwh / f.ok).sort((a, b) => a - b);
  if (w.length) G.cfg.kwhVoll = Math.round(w[Math.floor(w.length / 2)]);
}

function vorschlag(t, grund) {
  if (G.vorschl.some(x => Math.abs(x.t - t) < 45 * 60000)) return;   // schon gemeldet
  G.vorschl.push({ id: "f" + t, t, grund });
  log("Vorschlag Kessel befüllt:", new Date(t).toLocaleString("de-AT"), grund);
}

/* ---------------- Hinweise (Web Push) ---------------- */
function hinweise(t, v, err) {
  const c = G.cfg, W = G.warn;
  // Störungen
  const keys = err.map(e => e.msg + "|" + e.zeit);
  const neu = err.filter((e, i) => e.stoer && !(W.err || []).includes(keys[i]));
  if (neu.length && c.stoerung) pushAll({ title: "⚠️ Kessel-Störung", body: neu.map(e => e.msg + (e.text ? ": " + e.text : "")).join("\n").slice(0, 200), tag: "eta-err" });
  W.err = keys;
  // Puffer niedrig (nur wenn weder Holz heizt noch Pellets laufen)
  if (v.puf != null) {
    if (v.puf < c.pufMin && !heizt(v.holzZ) && !pelletAn(v) && v.pelEin !== "Ein") {   // Pellets in Bereitschaft übernehmen von selbst
      if (!W.puf && c.puffer) pushAll({ title: `🔥 Puffer nur noch ${Math.round(v.puf)} %`, body: `Puffer oben ${v.p1 != null ? Math.round(v.p1) + " °C" : "–"} – Zeit zum Nachlegen.`, tag: "eta-puf" });
      W.puf = t;
    } else if (v.puf >= c.pufMin + 10) W.puf = null;
  }
  // Pelletsvorrat niedrig
  if (v.lager != null) {
    if (v.lager < c.lagerMin) {
      if (!W.lager && c.pellets) pushAll({ title: "🛢️ Pelletsvorrat niedrig", body: `Nur noch ca. ${Math.round(v.lager)} kg im Lager – bald nachfüllen.`, tag: "eta-lager" });
      W.lager = t;
    } else if (v.lager >= c.lagerMin + 30) W.lager = null;
  }
}
function pruefeOffline(t) {
  const last = G.live && G.live.t;
  if (!last || G.warn.offline || !G.cfg.offline) return;
  if (t - last > 30 * 60000) { G.warn.offline = t; pushAll({ title: "📡 Kessel nicht erreichbar", body: "Seit über 30 Minuten keine Daten vom ETA – Strom oder Netzwerk im Keller prüfen.", tag: "eta-off" }); }
}

const b64u = b => Buffer.from(b).toString("base64url");
if (!G.vapid) { const e = crypto.createECDH("prime256v1"); e.generateKeys(); G.vapid = { pub: b64u(e.getPublicKey()), priv: b64u(e.getPrivateKey()) }; touch(); }
const vapidKey = (() => { const p = Buffer.from(G.vapid.pub, "base64url"); return crypto.createPrivateKey({ key: { kty: "EC", crv: "P-256", d: G.vapid.priv, x: b64u(p.subarray(1, 33)), y: b64u(p.subarray(33)) }, format: "jwk" }); })();
function vapidJwt(aud) {
  const h = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" })), p = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: PUBLIC_URL }));
  const sig = crypto.sign("sha256", Buffer.from(h + "." + p), { key: vapidKey, dsaEncoding: "ieee-p1363" });
  return h + "." + p + "." + b64u(sig);
}
function encrypt(sub, payload) {
  const ua = Buffer.from(sub.keys.p256dh, "base64url"), auth = Buffer.from(sub.keys.auth, "base64url");
  const e = crypto.createECDH("prime256v1"); e.generateKeys(); const as = e.getPublicKey(), shared = e.computeSecret(ua);
  const hmac = (k, d) => crypto.createHmac("sha256", k).update(d).digest();
  const ikm = hmac(hmac(auth, shared), Buffer.concat([Buffer.from("WebPush: info\0"), ua, as, Buffer.from([1])]));
  const salt = crypto.randomBytes(16), prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);
  const c = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = 65;
  return Buffer.concat([head, as, ct]);
}
async function push(key, msg) {
  const s = G.subs[key]; if (!s) return false;
  try {
    const r = await fetch(s.sub.endpoint, { method: "POST", headers: { TTL: "43200", Urgency: "high", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", Authorization: `vapid t=${vapidJwt(new URL(s.sub.endpoint).origin)}, k=${G.vapid.pub}` }, body: encrypt(s.sub, JSON.stringify({ url: "./", ...msg })) });
    if (r.status === 404 || r.status === 410) { delete G.subs[key]; touch(); log("Push-Abo abgelaufen", s.name); return false; }
    if (!r.ok) log("Push", r.status, await r.text().catch(() => ""));
    return r.ok;
  } catch (e) { log("Push-Fehler", e.message); return false; }
}
function pushAll(msg) { log("Hinweis:", msg.title); for (const k of Object.keys(G.subs)) push(k, msg); }

/* ---------------- HTTP: /eta-api/... ---------------- */
function send(res, code, v) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,PUT,POST,DELETE,OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Cache-Control": "no-store" });
  res.end(JSON.stringify(v === undefined ? null : v));
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    const ch = []; let n = 0;
    req.on("data", c => { n += c.length; if (n > 65536) { reject(new Error("zu groß")); req.destroy(); } else ch.push(c); });
    req.on("end", () => { try { const s = Buffer.concat(ch).toString("utf8"); resolve(s.trim() ? JSON.parse(s) : {}); } catch (e) { reject(e); } });
    req.on("error", reject);
  });
}
async function handle(req, res, url) {
  const p = url.pathname.replace(/^\/eta-api\/?/, "").split("/").filter(Boolean), M = req.method;
  if (M === "GET" && (!p.length || p[0] === "alles")) {
    const h = Math.min(48, +url.searchParams.get("h") || 24), ab = Date.now() - h * 3600e3;
    return send(res, 200, { live: G.live, verlauf: G.verlauf.filter(x => x[0] >= ab), tage: G.tage, vorschl: G.vorschl, runs: G.runs, fuell: G.fuell.filter(f => f.t > Date.now() - 14 * 864e5), storno: G.storno, gelernt: gelernt(), cfg: G.cfg, seit: G.seit, abos: Object.keys(G.subs).length });
  }
  if (M === "GET" && p[0] === "live") return send(res, 200, G.live);
  // Archiv für den Reiter "Kessel": ?von=&bis= (ms), höchstens ~1500 Punkte (sonst zusammengefasst)
  if (M === "GET" && p[0] === "verlauf") {
    const bis = +url.searchParams.get("bis") || Date.now(), von = Math.max(+url.searchParams.get("von") || bis - 864e5, bis - 400 * 864e5);
    const max = Math.min(3000, Math.max(100, +url.searchParams.get("max") || 1500));
    let erst = null; try { const f = fs.readdirSync(ARCHIV).filter(f => f.endsWith(".jsonl")).sort()[0]; if (f) erst = f.slice(0, 10); } catch {}
    return send(res, 200, { spalten: SPALTEN, von, bis, erst, rows: archivLesen(von, bis, max) });
  }
  if (M === "GET" && p[0] === "key") return send(res, 200, { key: G.vapid.pub });
  // Füllmenge bestätigt oder korrigiert (lernt daraus die kWh je voller Füllung)
  if (M === "POST" && p[0] === "fuell") {
    const b = await readJson(req), f = G.fuell.find(x => x.id === String(b.id || "")), a = +b.anteil;
    if (!f) return send(res, 404, { error: "unbekannt" });
    if (!(a >= 0.25 && a <= 1)) return send(res, 400, { error: "anteil" });
    f.ok = a; if (f.kwh > 20) f.best = Date.now(); lerne(); touch();
    return send(res, 200, { ok: true, kwhVoll: G.cfg.kwhVoll, gelernt: gelernt() });
  }
  // Vorschlag oder Pellets-Lauf erledigt (übernommen oder abgelehnt) – gilt für alle Geräte
  if (M === "POST" && p[0] === "erledigt") {
    const b = await readJson(req), id = String(b.id || "");
    const x = G.vorschl.find(v => v.id === id) || G.runs.find(r => r.id === id) || G.fuell.find(f => f.id === id);
    if (!x) return send(res, 404, { error: "unbekannt" });
    x.done = b.wie || "ja"; touch();
    return send(res, 200, { ok: true });
  }
  if (M === "PUT" && p[0] === "cfg") {
    const b = await readJson(req), c = { ...G.cfg };
    for (const k of Object.keys(DEFAULT_CFG)) if (k in b) c[k] = typeof DEFAULT_CFG[k] === "number" ? (+b[k] >= 0 ? +b[k] : c[k]) : !!b[k];
    G.cfg = c; touch();
    return send(res, 200, c);
  }
  if (p[0] === "sub" && M === "POST") {
    const b = await readJson(req);
    if (!b.sub || !b.sub.endpoint || !b.sub.keys) return send(res, 400, { error: "Abo fehlt" });
    const key = crypto.createHash("sha256").update(b.sub.endpoint).digest("hex").slice(0, 20);
    G.subs[key] = { sub: b.sub, name: String(b.name || "Gerät").slice(0, 40), seit: Date.now() }; touch();
    if (b.test) push(key, { title: "🔔 Kessel-Hinweise sind an", body: "So sieht ein Hinweis vom Heizbuch aus.", tag: "eta-test" });
    return send(res, 200, { ok: true, key });
  }
  if (p[0] === "sub" && M === "DELETE") {
    const b = await readJson(req);
    const key = b.endpoint ? crypto.createHash("sha256").update(b.endpoint).digest("hex").slice(0, 20) : "";
    delete G.subs[key]; touch();
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: "unbekannt" });
}

// Einmalig (6.12.2026): Pellets wurden bisher über die Taste erkannt → offene "Pellets ein" aus der Bereitschaft stornieren,
// und eine heute schon erfolgte Füllung (Tür auf → Bereitschaft) aus dem Archiv nachholen
if (!G.mig61) {
  for (const r of G.runs.filter(r => !r.e)) { G.storno.push("eta-on-" + r.s); log("Pellets-Lauf storniert (nur Bereitschaft):", new Date(r.s).toLocaleString("de-AT")); }
  G.runs = G.runs.filter(r => r.e);
  try {
    const I = k => SPALTEN.indexOf(k), rows = [];
    for (const d of [ymd(Date.now() - 864e5), ymd(Date.now())]) { try { for (const l of fs.readFileSync(path.join(ARCHIV, d + ".jsonl"), "utf8").split("\n")) if (l) rows.push(JSON.parse(l)); } catch {} }
    let tuer = null, fund = null;
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i], p = rows[i - 1];
      if (r[I("holz")]) { tuer = null; fund = null; continue; }   // danach schon gebrannt → nicht nachholen
      if (r[I("tuer")] && !p[I("tuer")]) tuer = r[0] - 60000;
      if (tuer && !r[I("tuer")] && r[I("holzEin")]) { if (r[0] - tuer < 90 * 60000) fund = tuer; tuer = null; }
    }
    if (fund && G.live && G.live.v && G.live.v.holzVlh != null && !G.fuell.some(f => Math.abs(f.t - fund) < 45 * 60000)) {
      G.fuell.push({ id: "f" + fund, t: fund, grund: "Tür auf, danach Bereitschaft (automatische Zündung)", vlh0: G.live.v.holzVlh, brannte: false });
      log("Füllung aus Archiv nachgeholt:", new Date(fund).toLocaleString("de-AT"));
    }
  } catch (e) { log("Nachholen fehlgeschlagen", e.message); }
  G.mig61 = Date.now(); touch();
}

// Einmalig (7.12.2026): Füllungen ohne Abbrand (doppelt erkannt, z. B. 6.12. 09:07) aus dem Heizbuch entfernen
if (!G.mig71) {
  for (const f of G.fuell) if (f.fertig && f.anteil == null && !G.storno.includes("eta-fill-" + f.t)) { G.storno.push("eta-fill-" + f.t); log("Füllung ohne Abbrand storniert:", new Date(f.t).toLocaleString("de-AT")); }
  G.mig71 = Date.now(); touch();
}

// Einmalig (7.12.2026): Pelletsbrenner laut Typenschild TWIN 40 (12–40 kW), nicht 20 kW
if (!G.mig72) {
  if (G.cfg.pelNenn === 20) { G.cfg.pelNenn = 40; log("Pellet-Nennleistung auf 40 kW gesetzt"); }
  G.mig72 = Date.now(); touch();
}

// Einmalig (12.12.2026): Füllung 8.12. 05:32 (Zündung abgebrochen) wurde im Heizbuch gelöscht → nicht nachholen
if (!G.mig73) {
  const f = G.fuell.find(x => x.id === "f1796704324817"); if (f && f.done === "ja") f.done = "geloescht";
  G.mig73 = Date.now(); touch();
}

// Beim Start: kW im kurzen Verlauf (Karte "Kessel jetzt") mit der geglätteten Berechnung aus dem Archiv neu setzen
try {
  const iKH = SPALTEN.indexOf("kwHolz"), iKP = SPALTEN.indexOf("kwPel"), m = new Map();
  for (const r of archivLesen(Date.now() - KEEP_VERLAUF, Date.now(), 1e9)) if (r[iKH] != null || r[iKP] != null) m.set(r[0], [r[iKH], r[iKP]]);
  let n = 0; for (const p of G.verlauf) { const k = m.get(p[0]); if (k) { p[8] = k[0]; p[9] = k[1]; n++; } }
  if (n) log("kW im Verlauf neu berechnet:", n, "Punkte");
} catch (e) { log("kW-Neuberechnung fehlgeschlagen", e.message); }

setInterval(poll, POLL);
setTimeout(poll, 3000);
module.exports = { handle, flush, _G: () => G, _poll: poll };
