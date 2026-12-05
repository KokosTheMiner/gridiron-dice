// Heimserver-Zentrale: Übersicht über den Server (Auslastung, Festplatten, Dienste/Module) für www/zentrale/.
// Schnittstelle unter /zentrale-api/… – alles außer Anmeldung braucht ein Anmelde-Token (Passwort legt der Besitzer beim ersten Öffnen fest).
// Was root braucht (SMART, Dienste neu starten, Protokolle, Samba), läuft nur über /usr/local/sbin/zentrale-helfer (fest eingetragene Befehle).
// Passwort vergessen: auf dem Server /opt/heimserver/data/zentrale.json löschen, dann neu festlegen.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");

const DATA = process.env.ZENTRALE_DATA || path.join(__dirname, "data");
const AUTH_FILE = path.join(DATA, "zentrale.json");
const BACKUP_DIR = path.join(DATA, "backup");
const HELFER = "/usr/local/sbin/zentrale-helfer";
const TOKEN_TAGE = 365;

/* ---------------- Module (Dienste) ----------------
   Neue Module hier eintragen. unit = systemd-Dienst (muss auch in zentrale-helfer.sh unter DIENSTE stehen).
   port = eigene Weboberfläche des Moduls, pfad = Seite am Heimserver selbst. */
const MODULE = [
  { id: "heimserver", name: "Heimserver", info: "Web-Apps und Datenbank: Heizbuch, Tankbuch, Zählerbuch, Reisetagebuch", icon: "🏠", unit: "heimserver", pfad: "/", schutz: true },
  { id: "jellyfin", name: "Jellyfin Mediacenter", info: "Filme, Familienvideos und Musik streamen", icon: "🎬", unit: "jellyfin", port: 8096 },
  { id: "samba", name: "Dateifreigabe (Samba)", info: "Netzwerkordner für Windows-PC und Handy", icon: "📁", unit: "smbd", mit: ["nmbd"] },
  { id: "bundesliga-discord", name: "Bundesliga-Discord", info: "Bot für das Bundesliga-Tippspiel", icon: "⚽", unit: "bundesliga-discord" },
  { id: "tippspiel-discord", name: "NFL-Tippspiel-Discord", info: "Bot für das NFL-Tippspiel", icon: "🏈", unit: "tippspiel-discord" },
  { id: "tailscale", name: "Tailscale", info: "Sicherer Fernzugang von unterwegs", icon: "🔒", unit: "tailscaled", schutz: true },
  { id: "smartd", name: "Plattenwächter (smartd)", info: "Überwacht die Gesundheit der Festplatten", icon: "🩺", unit: "smartmontools" },
  { id: "ssh", name: "SSH-Zugang", info: "Fernwartung über die Kommandozeile", icon: "⌨️", unit: "ssh", schutz: true },
  { id: "adguard", name: "Werbeblocker (AdGuard Home)", info: "Blockiert Werbung und Tracker für alle Geräte im Haus", icon: "🛡️", unit: "AdGuardHome", port: 3000, installierbar: true, einstellungen: true },
  { id: "immich", name: "Fotos (Immich)", info: "Ersatz für Google Fotos, Sicherung vom Handy", icon: "📷", geplant: true },
];

function run(cmd, args, { timeout = 15000, max = 8 * 1024 * 1024 } = {}) {
  return new Promise(resolve => {
    execFile(cmd, args, { timeout, maxBuffer: max, env: { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8" } },
      (err, stdout, stderr) => resolve({ ok: !err, code: err ? err.code : 0, out: stdout || "", err: stderr || (err ? err.message : "") }));
  });
}
const helfer = (...a) => run("/usr/bin/sudo", ["-n", HELFER, ...a], { timeout: a[0] === "installiere" ? 600000 : 60000 });
const lies = f => { try { return fs.readFileSync(f, "utf8"); } catch { return ""; } };

/* ---------------- Modul-Treiber (Einrichtung + Einstellungen) ---------------- */
const TREIBER = { adguard: require("./modul-adguard")({ DATA, helfer }) };
const jobs = {}; // laufende/letzte Installation je Modul

async function modulJob(mo, art) {
  if (jobs[mo.id] && jobs[mo.id].laeuft) throw Object.assign(new Error("Läuft schon"), { code: 409 });
  const job = jobs[mo.id] = { art, laeuft: true, schritte: [], fehler: null, start: Date.now() };
  const schritt = t => { job.schritte.push(t); console.log(new Date().toISOString(), `Zentrale ${art} ${mo.id}:`, t); };
  (async () => {
    try {
      schritt(art === "installieren" ? `Installiere ${mo.name} …` : `Entferne ${mo.name} …`);
      const r = await helfer(art === "installieren" ? "installiere" : "entferne", mo.id);
      r.out.split("\n").map(z => z.trim()).filter(Boolean).forEach(schritt);
      if (!r.ok) throw new Error(r.err.trim() || "fehlgeschlagen");
      const tr = TREIBER[mo.id];
      if (art === "installieren" && tr && tr.einrichten) await tr.einrichten(schritt);
      if (art === "entfernen" && tr && tr.entfernt) tr.entfernt();
      schritt("Fertig ✓");
    } catch (e) { job.fehler = e.message; schritt("Fehler: " + e.message); }
    finally { job.laeuft = false; delete cache.dienste; }
  })();
  return job;
}

/* ---------------- Anmeldung ---------------- */
let auth = { tokens: {} };
try { auth = JSON.parse(fs.readFileSync(AUTH_FILE, "utf8")); auth.tokens = auth.tokens || {}; } catch {}
function speichereAuth() {
  fs.writeFileSync(AUTH_FILE + ".tmp", JSON.stringify(auth, null, 1), { mode: 0o600 });
  fs.renameSync(AUTH_FILE + ".tmp", AUTH_FILE);
}
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString("hex");
const hashToken = t => crypto.createHash("sha256").update(t).digest("hex");
let fehlversuche = [];
function neuesToken(geraet) {
  const t = crypto.randomBytes(32).toString("base64url");
  auth.tokens[hashToken(t)] = { erstellt: Date.now(), zuletzt: Date.now(), geraet: String(geraet || "").slice(0, 80) };
  speichereAuth();
  return t;
}
function angemeldet(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  if (!m) return false;
  const e = auth.tokens[hashToken(m[1])];
  if (!e) return false;
  if (Date.now() - e.zuletzt > TOKEN_TAGE * 864e5) { delete auth.tokens[hashToken(m[1])]; speichereAuth(); return false; }
  if (Date.now() - e.zuletzt > 36e5) { e.zuletzt = Date.now(); speichereAuth(); }
  return true;
}

/* ---------------- Messwerte im Hintergrund (alle 5 s) ---------------- */
const VERLAUF = 180; // 15 Minuten
const verlauf = []; // { t, cpu, ram, temp, rx, tx, lesen, schreiben }
let letzte = null, aktuell = { prozesse: [], netz: {}, platten: {} };
const benutzer = {};
for (const z of lies("/etc/passwd").split("\n")) { const p = z.split(":"); if (p[2]) benutzer[p[2]] = p[0]; }
const TAKT = 100; // USER_HZ

function cpuZeiten() {
  const z = lies("/proc/stat").split("\n")[0].trim().split(/\s+/).slice(1).map(Number);
  const idle = z[3] + (z[4] || 0);
  return { gesamt: z.reduce((a, b) => a + b, 0), idle };
}
function netzZaehler() {
  const r = {};
  for (const z of lies("/proc/net/dev").split("\n").slice(2)) {
    const m = z.trim().split(/[:\s]+/);
    if (m[0] && m[0] !== "lo") r[m[0]] = { rx: +m[1], tx: +m[9] };
  }
  return r;
}
function plattenZaehler() {
  const r = {};
  for (const z of lies("/proc/diskstats").split("\n")) {
    const m = z.trim().split(/\s+/);
    if (/^(sd[a-z]+|nvme\d+n\d+|mmcblk\d+)$/.test(m[2])) r[m[2]] = { lesen: +m[5] * 512, schreiben: +m[9] * 512, aktiv: +m[12] };
  }
  return r;
}
function prozessZeiten() {
  const r = {};
  for (const pid of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(pid)) continue;
    const s = lies(`/proc/${pid}/stat`);
    const i = s.lastIndexOf(")");
    if (i < 0) continue;
    const f = s.slice(i + 2).split(" ");
    r[pid] = { name: s.slice(s.indexOf("(") + 1, i), zeit: +f[11] + +f[12], rss: +f[21] * 4096 };
  }
  return r;
}
function temperatur() {
  const t = {};
  try {
    for (const h of fs.readdirSync("/sys/class/hwmon")) {
      const d = `/sys/class/hwmon/${h}`, name = lies(`${d}/name`).trim();
      const v = +lies(`${d}/temp1_input`);
      if (v) t[name] = Math.round(v / 100) / 10;
    }
  } catch {}
  return t;
}
function speicher() {
  const m = {};
  for (const z of lies("/proc/meminfo").split("\n")) { const p = /^(\w+):\s+(\d+)/.exec(z); if (p) m[p[1]] = +p[2] * 1024; }
  return { gesamt: m.MemTotal, frei: m.MemAvailable, swapGesamt: m.SwapTotal, swapFrei: m.SwapFree, cache: (m.Cached || 0) + (m.Buffers || 0) };
}
function prozessName(pid, name) {
  if (!["node", "python3", "python", "sh", "bash", "dotnet"].includes(name)) return name;
  const c = lies(`/proc/${pid}/cmdline`).split("\0").filter(Boolean);
  const skript = c.slice(1).find(a => !a.startsWith("-"));
  return skript ? `${name} ${path.basename(skript)}` : name;
}

function messen() {
  const jetzt = { t: Date.now(), cpu: cpuZeiten(), netz: netzZaehler(), platten: plattenZaehler(), proz: prozessZeiten() };
  if (letzte) {
    const dt = (jetzt.t - letzte.t) / 1000;
    const dg = jetzt.cpu.gesamt - letzte.cpu.gesamt;
    const cpu = dg > 0 ? Math.round(1000 * (1 - (jetzt.cpu.idle - letzte.cpu.idle) / dg)) / 10 : 0;
    const netz = {};
    for (const [n, v] of Object.entries(jetzt.netz)) {
      const a = letzte.netz[n]; if (!a) continue;
      netz[n] = { rx: Math.max(0, (v.rx - a.rx) / dt), tx: Math.max(0, (v.tx - a.tx) / dt) };
    }
    const platten = {};
    for (const [n, v] of Object.entries(jetzt.platten)) {
      const a = letzte.platten[n]; if (!a) continue;
      platten[n] = { lesen: Math.max(0, (v.lesen - a.lesen) / dt), schreiben: Math.max(0, (v.schreiben - a.schreiben) / dt), auslastung: Math.min(100, Math.round((v.aktiv - a.aktiv) / dt / 10)) };
    }
    const kerne = os.cpus().length;
    const prozesse = [];
    for (const [pid, p] of Object.entries(jetzt.proz)) {
      const a = letzte.proz[pid]; if (!a) continue;
      const anteil = (p.zeit - a.zeit) / TAKT / dt * 100 / kerne;
      prozesse.push({ pid: +pid, name: p.name, cpu: anteil, rss: p.rss });
    }
    prozesse.sort((x, y) => y.cpu - x.cpu || y.rss - x.rss);
    const top = prozesse.slice(0, 8).map(p => {
      const st = lies(`/proc/${p.pid}/status`), uid = (/^Uid:\s+(\d+)/m.exec(st) || [])[1];
      return { ...p, cpu: Math.round(p.cpu * 10) / 10, name: prozessName(p.pid, p.name), benutzer: benutzer[uid] || uid };
    });
    const sp = speicher(), temp = temperatur();
    const summe = (o, k) => Object.entries(o).filter(([n]) => !n.startsWith("tailscale")).reduce((s, [, v]) => s + v[k], 0);
    aktuell = { cpu, netz, platten, prozesse: top, speicher: sp, temp, anzahlProzesse: Object.keys(jetzt.proz).length };
    verlauf.push({
      t: jetzt.t, cpu, ram: Math.round(1000 * (1 - sp.frei / sp.gesamt)) / 10, temp: temp.coretemp || null,
      rx: Math.round(summe(netz, "rx")), tx: Math.round(summe(netz, "tx")),
      lesen: Math.round(Object.values(platten).reduce((s, v) => s + v.lesen, 0)), schreiben: Math.round(Object.values(platten).reduce((s, v) => s + v.schreiben, 0)),
    });
    if (verlauf.length > VERLAUF) verlauf.shift();
  }
  letzte = jetzt;
}
messen();
setInterval(() => { try { messen(); } catch (e) { console.log("Zentrale messen:", e.message); } }, 5000).unref();

/* ---------------- Langsamere Infos mit Zwischenspeicher ---------------- */
const cache = {};
async function gemerkt(name, sekunden, fn) {
  const c = cache[name];
  if (c && Date.now() - c.t < sekunden * 1000) return c.v;
  if (c && c.laeuft) return c.v;
  cache[name] = { ...(c || {}), laeuft: true };
  try { const v = await fn(); cache[name] = { t: Date.now(), v }; return v; }
  catch (e) { cache[name] = { t: Date.now(), v: c ? c.v : null }; return c ? c.v : null; }
}

async function dienste() {
  const units = [...new Set(MODULE.filter(m => m.unit).flatMap(m => [m.unit, ...(m.mit || [])]))];
  const r = await run("systemctl", ["show", "--timestamp=unix",...units.map(u => u + ".service"), "-p", "Id,ActiveState,SubState,MemoryCurrent,ActiveEnterTimestamp,MainPID,NRestarts,UnitFileState,LoadState"]);
  const res = {};
  for (const block of r.out.split("\n\n")) {
    const o = {};
    for (const z of block.split("\n")) { const i = z.indexOf("="); if (i > 0) o[z.slice(0, i)] = z.slice(i + 1); }
    if (!o.Id) continue;
    const name = o.Id.replace(/\.service$/, "");
    const seit = /^@\d+/.test(o.ActiveEnterTimestamp || "") ? +o.ActiveEnterTimestamp.slice(1) * 1000 : NaN;
    res[name] = {
      vorhanden: o.LoadState === "loaded", aktiv: o.ActiveState, zustand: o.SubState, autostart: o.UnitFileState,
      ram: /^\d+$/.test(o.MemoryCurrent) ? +o.MemoryCurrent : null, seit: isNaN(seit) ? null : seit, neustarts: +o.NRestarts || 0,
    };
  }
  return res;
}

async function tailscale() {
  const r = await run("tailscale", ["status", "--json"]);
  if (!r.ok) return { laeuft: false };
  const j = JSON.parse(r.out);
  const peers = Object.values(j.Peer || {}).map(p => ({
    name: p.HostName, os: p.OS, online: !!p.Online, ip: (p.TailscaleIPs || [])[0], zuletzt: p.LastSeen && !p.LastSeen.startsWith("0001") ? Date.parse(p.LastSeen) : null,
    direkt: !!p.CurAddr, relay: p.Relay || "",
  }));
  return { laeuft: j.BackendState === "Running", zustand: j.BackendState, ip: (j.TailscaleIPs || [])[0], name: j.Self && j.Self.DNSName ? j.Self.DNSName.replace(/\.$/, "") : "", geraete: peers };
}

async function updates() {
  const r = await run("apt", ["list", "--upgradable"], { timeout: 60000 });
  const pakete = r.out.split("\n").filter(z => z.includes("/") && z.includes("upgradable")).map(z => z.split("/")[0]);
  return { anzahl: pakete.length, pakete: pakete.slice(0, 30), neustartNoetig: fs.existsSync("/var/run/reboot-required") };
}

async function samba() {
  const r = await helfer("samba");
  if (!r.ok) return null;
  const j = JSON.parse(r.out);
  const sitzungen = Object.values(j.sessions || {}).map(s => ({ benutzer: s.username, rechner: s.remote_machine, seit: null }));
  const freigaben = Object.values(j.tcons || {}).map(t => ({ freigabe: t.service, rechner: t.machine, seit: Date.parse(t.connected_at) || null }));
  return { sitzungen, freigaben, offeneDateien: Object.keys(j.open_files || {}).length };
}

function sicherung() {
  try {
    const f = fs.readdirSync(BACKUP_DIR).filter(n => n.endsWith(".json")).sort();
    const neu = f[f.length - 1];
    if (!neu) return { anzahl: 0 };
    const st = fs.statSync(path.join(BACKUP_DIR, neu));
    return { anzahl: f.length, neueste: neu, zeit: st.mtimeMs, groesse: st.size };
  } catch { return { anzahl: 0 }; }
}

// Monatliche Plattensicherung (sicherung-monatlich.timer, Skript schreibt monatlich-status.json)
async function monatssicherung() {
  const r = await helfer("monatssicherung");
  if (!r.ok) return { fehlt: true };
  try { const j = JSON.parse(r.out); return j && typeof j === "object" ? j : { fehlt: true }; } catch { return { fehlt: true }; }
}

async function laufwerke() {
  const r = await run("lsblk", ["-J", "-b", "-o", "NAME,PATH,SIZE,TYPE,FSTYPE,MOUNTPOINT,LABEL,MODEL,SERIAL,TRAN,FSUSED,FSAVAIL,FSSIZE,UUID,ROTA"]);
  const mounts = {};
  for (const z of lies("/proc/mounts").split("\n")) { const p = z.split(" "); if (p[1]) mounts[p[1].replace(/\\040/g, " ")] = { opts: p[3] || "" }; }
  const j = JSON.parse(r.out || "{}");
  const platten = [];
  for (const d of j.blockdevices || []) {
    if (d.type !== "disk") continue;
    const teile = (d.children || []).concat(d.fstype || d.mountpoint ? [{ ...d, children: undefined }] : []).map(p => ({
      name: p.name, groesse: +p.size, fs: p.fstype, label: p.label, einhaengepunkt: p.mountpoint,
      belegt: p.fsused != null ? +p.fsused : null, frei: p.fsavail != null ? +p.fsavail : null, fsGroesse: p.fssize != null ? +p.fssize : null,
      nurLesen: p.mountpoint && mounts[p.mountpoint] ? /(^|,)ro(,|$)/.test(mounts[p.mountpoint].opts) : false,
    }));
    const aktiv = aktuell.platten[d.name] || null;
    platten.push({
      name: d.name, pfad: d.path, groesse: +d.size, modell: (d.model || "").trim(), seriennr: d.serial, anschluss: d.tran, hdd: d.rota === true || d.rota === "1",
      teile, aktivitaet: aktiv,
    });
  }
  return platten;
}

async function smart() {
  const r = await helfer("smart");
  const res = {};
  for (const z of r.out.split("\n")) {
    if (!z.trim()) continue;
    let j; try { j = JSON.parse(z); } catch { continue; }
    const dev = j.device && j.device.name ? path.basename(j.device.name) : null;
    if (!dev) continue;
    const msg = ((j.smartctl && j.smartctl.messages) || []).map(m => m.string).join(" ");
    if (/STANDBY/i.test(msg)) { res[dev] = { schlaeft: true }; continue; }
    const attr = {};
    for (const a of (j.ata_smart_attributes && j.ata_smart_attributes.table) || []) attr[a.id] = a.raw ? a.raw.value : null;
    res[dev] = {
      ok: j.smart_status ? j.smart_status.passed : null,
      temp: j.temperature ? j.temperature.current : null,
      stunden: j.power_on_time ? j.power_on_time.hours : null,
      einschaltungen: j.power_cycle_count != null ? j.power_cycle_count : null,
      umgelagert: attr[5] != null ? attr[5] : null, wartend: attr[197] != null ? attr[197] : null,
      unlesbar: attr[198] != null ? attr[198] : null, kabelfehler: attr[199] != null ? attr[199] : null,
      modell: j.model_name || null, fehler: !j.model_name && !j.smart_status ? (msg || "keine SMART-Werte") : null,
    };
  }
  return { zeit: Date.now(), platten: res };
}

/* ---------------- HTTP ---------------- */
function json(res, code, v) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(v === undefined ? null : v));
}
function body(req) {
  return new Promise((resolve, reject) => {
    let s = "";
    req.on("data", c => { s += c; if (s.length > 10000) { reject(new Error("zu groß")); req.destroy(); } });
    req.on("end", () => { try { resolve(s.trim() ? JSON.parse(s) : {}); } catch (e) { reject(e); } });
    req.on("error", reject);
  });
}
const warte = ms => new Promise(r => setTimeout(r, ms));

async function handle(req, res, url) {
  const p = url.pathname.slice("/zentrale-api/".length);
  const m = req.method;

  if (p === "zustand" && m === "GET") return json(res, 200, { passwortGesetzt: !!auth.hash, angemeldet: angemeldet(req) });

  if (p === "passwort" && m === "POST") {
    const b = await body(req);
    if (auth.hash) {
      if (!angemeldet(req) || hashPw(b.alt || "", auth.salt) !== auth.hash) { await warte(1500); return json(res, 403, { error: "Altes Passwort stimmt nicht" }); }
    }
    if (!b.passwort || String(b.passwort).length < 6) return json(res, 400, { error: "Mindestens 6 Zeichen" });
    auth.salt = crypto.randomBytes(16).toString("hex");
    auth.hash = hashPw(b.passwort, auth.salt);
    auth.tokens = {};
    return json(res, 200, { token: neuesToken(b.geraet) });
  }

  if (p === "anmelden" && m === "POST") {
    const b = await body(req);
    fehlversuche = fehlversuche.filter(t => Date.now() - t < 10 * 60e3);
    if (fehlversuche.length >= 10) return json(res, 429, { error: "Zu viele Fehlversuche – in 10 Minuten nochmal" });
    if (!auth.hash) return json(res, 400, { error: "Noch kein Passwort festgelegt" });
    if (hashPw(b.passwort || "", auth.salt) !== auth.hash) { fehlversuche.push(Date.now()); await warte(1500); return json(res, 403, { error: "Passwort falsch" }); }
    return json(res, 200, { token: neuesToken(b.geraet) });
  }

  if (!angemeldet(req)) return json(res, 401, { error: "Bitte anmelden" });

  if (p === "abmelden" && m === "POST") {
    const t = /^Bearer (.+)$/.exec(req.headers.authorization)[1];
    delete auth.tokens[hashToken(t)]; speichereAuth();
    return json(res, 200, { ok: true });
  }

  if (p === "status" && m === "GET") {
    const [d, ts, upd, smb, lw, ms] = await Promise.all([
      gemerkt("dienste", 4, dienste), gemerkt("tailscale", 20, tailscale), gemerkt("updates", 3600, updates),
      gemerkt("samba", 10, samba), laufwerke(), gemerkt("monatssicherung", 300, monatssicherung),
    ]);
    const lan = {};
    for (const [n, v] of Object.entries(os.networkInterfaces())) {
      if (n === "lo") continue;
      const ip4 = v.find(a => a.family === "IPv4");
      lan[n] = { ip: ip4 ? ip4.address : null, speed: +lies(`/sys/class/net/${n}/speed`) || null, zustand: lies(`/sys/class/net/${n}/operstate`).trim(), ...aktuell.netz[n] };
    }
    return json(res, 200, {
      zeit: Date.now(),
      system: {
        name: os.hostname(), os: (/PRETTY_NAME="([^"]+)"/.exec(lies("/etc/os-release")) || [])[1], kernel: os.release(),
        cpu: os.cpus()[0].model.replace(/\s+/g, " "), kerne: os.cpus().length, laufzeit: os.uptime(), last: os.loadavg(), serverSeit: Date.now() - process.uptime() * 1000,
      },
      jetzt: aktuell, verlauf: url.searchParams.get("verlauf") === "0" ? undefined : verlauf, punkt: verlauf[verlauf.length - 1] || null,
      netz: lan, tailscale: ts, updates: upd, samba: smb, sicherung: sicherung(), monatssicherung: ms, laufwerke: lw,
      module: MODULE.map(mo => ({ ...mo, job: jobs[mo.id] || null, eingerichtet: TREIBER[mo.id] ? TREIBER[mo.id].eingerichtet() : undefined, dienst: mo.unit ? d && d[mo.unit] : null, mitDienste: (mo.mit || []).map(u => ({ unit: u, ...(d && d[u]) })) })),
    });
  }

  if (p === "smart" && m === "GET") {
    if (url.searchParams.get("neu") === "1") delete cache.smart;
    return json(res, 200, await gemerkt("smart", 600, smart));
  }

  if (p === "dienst" && m === "POST") {
    const b = await body(req);
    const mo = MODULE.find(x => x.unit === b.dienst || (x.mit || []).includes(b.dienst));
    if (!mo || !["start", "stop", "restart"].includes(b.aktion)) return json(res, 400, { error: "Nicht erlaubt" });
    if (mo.schutz && b.aktion === "stop") return json(res, 400, { error: "Dieser Dienst darf nicht gestoppt werden – sonst kommt man nicht mehr an den Server" });
    const units = b.dienst === mo.unit ? [mo.unit, ...(mo.mit || [])] : [b.dienst];
    console.log(new Date().toISOString(), "Zentrale:", b.aktion, units.join(" "));
    const fehler = [];
    for (const u of units) { const r = await helfer("dienst", b.aktion, u); if (!r.ok) fehler.push(r.err.trim()); }
    delete cache.dienste;
    return fehler.length ? json(res, 500, { error: fehler.join("; ") }) : json(res, 200, { ok: true });
  }

  if (p === "modul/installieren" || p === "modul/entfernen") {
    if (m !== "POST") return json(res, 405, { error: "nur POST" });
    const b = await body(req);
    const mo = MODULE.find(x => x.id === b.id && x.installierbar);
    if (!mo) return json(res, 400, { error: "Dieses Modul kann man nicht installieren" });
    try { return json(res, 200, await modulJob(mo, p.endsWith("installieren") ? "installieren" : "entfernen")); }
    catch (e) { return json(res, e.code || 500, { error: e.message }); }
  }
  if (p === "modul/job" && m === "GET") return json(res, 200, jobs[url.searchParams.get("id")] || null);

  const mt = /^modul\/([a-z0-9-]+)\/([a-z-]+)$/.exec(p);
  if (mt && TREIBER[mt[1]]) {
    try {
      const b = m === "POST" ? await body(req) : {};
      return json(res, 200, await TREIBER[mt[1]].handle(mt[2], m, b, url));
    } catch (e) { return json(res, e.code || 502, { error: e.message }); }
  }

  if (p === "log" && m === "GET") {
    const d = url.searchParams.get("dienst");
    if (!MODULE.some(x => x.unit === d || (x.mit || []).includes(d))) return json(res, 400, { error: "Nicht erlaubt" });
    const r = await helfer("log", d);
    return json(res, r.ok ? 200 : 500, r.ok ? { text: r.out } : { error: r.err });
  }

  return json(res, 404, { error: "Unbekannt" });
}

module.exports = { handle };
