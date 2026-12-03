// Antworten von Campingplätzen im Postfach finden (nur lesen, nie senden).
// - Zugang (Adresse + App-Passwort) liegt NUR am Heimserver in geheim/schluessel.json (mail_adresse, mail_passwort, mail_server)
// - Es werden nur Mails von den Adressen/Domains der angefragten Plätze (oder mit dem Betreff der Anfrage) gesucht
// - Postfach wird schreibgeschützt geöffnet (EXAMINE, BODY.PEEK): Mails bleiben ungelesen, nichts wird verschoben oder gelöscht
"use strict";
const tls = require("tls");

const FREEMAIL = /^(gmail\.com|googlemail\.com|gmx\.(at|de|net|ch)|web\.de|outlook\.(com|de|at)|hotmail\.\w+|live\.\w+|yahoo\.\w+|icloud\.com|me\.com|aol\.\w+|t-online\.de|aon\.at|orange\.fr|free\.fr|wanadoo\.fr|libero\.it|proton\.me|protonmail\.com|kpnmail\.nl|ziggo\.nl|btinternet\.com)$/i;
const HOSTS = [[/^(gmail|googlemail)\.com$/i, "imap.gmail.com"], [/^gmx\./i, "imap.gmx.net"], [/^web\.de$/i, "imap.web.de"], [/^(outlook|hotmail|live)\./i, "outlook.office365.com"], [/^aon\.at$/i, "securemail.a1.net"], [/^t-online\.de$/i, "secureimap.t-online.de"], [/^(icloud|me)\.com$/i, "imap.mail.me.com"], [/^yahoo\./i, "imap.mail.yahoo.com"]];
function imapHost(addr, given) { if (given) return given; const dom = String(addr).split("@")[1] || ""; const h = HOSTS.find(([re]) => re.test(dom)); return h ? h[1] : "imap." + dom; }

/* ---------------- Mini-IMAP über TLS ---------------- */
function connect({ host, port = 993, user, pass }) {
  return new Promise((resolve, reject) => {
    let buf = Buffer.alloc(0), waiting = null, tagN = 0, greeted = false, done = false;
    const sock = tls.connect({ host, port, servername: host, timeout: 60000 });
    const fail = e => { if (done) return; done = true; try { sock.destroy(); } catch (x) {} if (waiting) { waiting.rej(e); waiting = null; } else reject(e); };
    sock.on("timeout", () => fail(new Error("Zeitüberschreitung beim Mailserver")));
    sock.on("error", e => fail(new Error("Mailserver nicht erreichbar: " + e.message)));
    sock.on("close", () => fail(new Error("Verbindung zum Mailserver getrennt")));
    // Antwortzeilen zerlegen, Literale {n} als Buffer einsammeln
    function pump() {
      for (;;) {
        if (!greeted) { const i = buf.indexOf("\r\n"); if (i < 0) return; const line = buf.subarray(0, i).toString("latin1"); buf = buf.subarray(i + 2); greeted = true; if (!/^\* (OK|PREAUTH)/i.test(line)) return fail(new Error("Mailserver: " + line)); resolve(api); continue; }
        if (!waiting) return;
        const w = waiting;
        if (w.lit != null) { if (buf.length < w.lit) return; w.cur.lits.push(buf.subarray(0, w.lit)); buf = buf.subarray(w.lit); w.lit = null; continue; }
        const i = buf.indexOf("\r\n"); if (i < 0) return;
        const line = buf.subarray(0, i).toString("latin1"); buf = buf.subarray(i + 2);
        if (!w.cur) { w.cur = { line: "", lits: [] }; }
        w.cur.line += line;
        const m = line.match(/\{(\d+)\}$/);
        if (m) { w.lit = +m[1]; continue; }
        if (line.startsWith(w.tag + " ")) {
          waiting = null;
          if (/^\S+ OK/i.test(line)) w.res(w.items); else w.rej(new Error("Mailserver: " + line.replace(/^\S+ /, "")));
          continue;
        }
        w.items.push(w.cur); w.cur = null;
      }
    }
    sock.on("data", d => { buf = Buffer.concat([buf, d]); try { pump(); } catch (e) { fail(e); } });
    const q = s => '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
    const api = {
      q,
      cmd(c) { return new Promise((res, rej) => { if (done) return rej(new Error("Verbindung zu")); const tag = "R" + (++tagN); waiting = { tag, res, rej, items: [], cur: null, lit: null }; sock.write(tag + " " + c + "\r\n"); }); },
      async close() { try { await api.cmd("LOGOUT"); } catch (e) {} done = true; try { sock.end(); } catch (e) {} },
    };
    setTimeout(() => { if (!greeted) fail(new Error("Mailserver antwortet nicht")); }, 30000);
  }).then(async api => {
    try { await api.cmd(`LOGIN ${api.q(user)} ${api.q(pass)}`); }
    catch (e) { await api.close(); throw new Error(/AUTHENTICATIONFAILED|Invalid credentials|LOGIN failed|authentication/i.test(e.message) ? "Anmeldung am Postfach fehlgeschlagen – App-Passwort prüfen" : e.message); }
    return api;
  });
}

/* ---------------- MIME ---------------- */
const CP = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ";
const cp1252 = b => { let s = ""; for (const c of b) s += c >= 0x80 && c <= 0x9f ? CP[c - 0x80] : String.fromCharCode(c); return s; };
function decodeBytes(bytes, cs) {
  cs = String(cs || "utf-8").toLowerCase().replace(/^"|"$/g, "");
  if (/^(us-ascii|ascii)$/.test(cs)) cs = "utf-8";
  if (/^(iso-8859-1|iso8859-1|latin1|latin-1|l1|cp1252|windows-1252)$/.test(cs)) return cp1252(bytes); // Outlook & Co. schreiben das €-Zeichen so; Node kennt die Zeichen 0x80–0x9F nicht
  try { return new TextDecoder(cs).decode(bytes); } catch (e) { try { return new TextDecoder("windows-1252").decode(bytes); } catch (x) { return bytes.toString("latin1"); } }
}
function qp(s) { // quoted-printable → Bytes
  s = s.replace(/=\r?\n/g, ""); const out = [];
  for (let i = 0; i < s.length; i++) { if (s[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(s.substr(i + 1, 2))) { out.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; } else out.push(s.charCodeAt(i) & 255); }
  return Buffer.from(out);
}
function words(s) { // =?charset?B/Q?…?= in Kopfzeilen
  return String(s || "").replace(/\?=\s+=\?/g, "?==?").replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_, cs, enc, t) => {
    const b = /b/i.test(enc) ? Buffer.from(t, "base64") : qp(t.replace(/_/g, " "));
    return decodeBytes(b, cs);
  });
}
function headers(raw) {
  const h = {}; raw.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/).forEach(l => { const i = l.indexOf(":"); if (i > 0) { const k = l.slice(0, i).trim().toLowerCase(); if (!(k in h)) h[k] = l.slice(i + 1).trim(); } });
  return h;
}
const param = (v, n) => { const m = String(v || "").match(new RegExp(n + '\\s*=\\s*(?:"([^"]*)"|([^;\\s]+))', "i")); return m ? (m[1] ?? m[2]) : ""; };
function htmlText(h) {
  return h.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h\d|blockquote)>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*\n+/g, "\n\n").trim();
}
// liefert { plain, html } aus einem MIME-Teil (Zeichenkette in latin1 = Bytes)
function partText(s, depth = 0) {
  const i = s.search(/\r?\n\r?\n/), head = i < 0 ? s : s.slice(0, i), body = i < 0 ? "" : s.slice(i).replace(/^\r?\n\r?\n/, "");
  const h = headers(head), ct = (h["content-type"] || "text/plain").toLowerCase();
  if (ct.startsWith("multipart/") && depth < 6) {
    const b = param(h["content-type"], "boundary"); if (!b) return {};
    const parts = body.split("--" + b).slice(1).filter(p => !p.startsWith("--"));
    const out = {};
    for (const p of parts) { if (/content-disposition:\s*attachment/i.test(p.slice(0, 600))) continue; const r = partText(p.replace(/^\r?\n/, ""), depth + 1); if (r.plain && !out.plain) out.plain = r.plain; if (r.html && !out.html) out.html = r.html; }
    return out;
  }
  if (!ct.startsWith("text/")) return {};
  const enc = (h["content-transfer-encoding"] || "").toLowerCase();
  const bytes = enc === "base64" ? Buffer.from(body.replace(/[^A-Za-z0-9+/=]/g, ""), "base64") : enc === "quoted-printable" ? qp(body) : Buffer.from(body, "latin1");
  const txt = decodeBytes(bytes, param(h["content-type"], "charset") || "utf-8");
  return ct.startsWith("text/html") ? { html: txt } : { plain: txt };
}
function parseMail(buf) {
  const s = buf.toString("latin1"), i = s.search(/\r?\n\r?\n/), h = headers(i < 0 ? s : s.slice(0, i));
  const t = partText(s);
  let text = t.plain && t.plain.trim() ? t.plain : t.html ? htmlText(t.html) : "";
  text = text.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  const from = words(h.from || ""), addr = ((from.match(/<([^>]+)>/) || [])[1] || from).trim().toLowerCase();
  return { from, addr, subject: words(h.subject || ""), date: h.date ? Date.parse(h.date) || null : null, msgid: (h["message-id"] || "").trim(), text };
}
// zitierten Verlauf („Am … schrieb …“, „> …“) abtrennen – die KI bekommt beides, angezeigt wird zuerst die neue Nachricht
function splitQuote(text) {
  const lines = text.split("\n");
  const re = /^(Am |On |Le |Il |El |Op |Den |På )?.{0,120}(schrieb|wrote|a écrit|ha scritto|escribió|schreef|skrev)\s*.{0,40}:\s*$|^-{2,}\s*(Original|Ursprüngliche|Message d'origine|Messaggio originale|Mensaje original|Oorspronkelijk)|^_{10,}|^(Von|From|De|Da|Van):\s.+/i;
  let cut = lines.findIndex((l, i) => i > 0 && re.test(l.trim()));
  const qi = lines.findIndex((l, i) => i > 0 && /^>/.test(l) && lines.slice(i, i + 3).every(x => /^>|^\s*$/.test(x)));
  if (qi > 0 && (cut < 0 || qi < cut)) cut = qi;
  return cut > 0 ? { neu: lines.slice(0, cut).join("\n").trim(), alt: lines.slice(cut).join("\n").trim() } : { neu: text, alt: "" };
}

/* ---------------- Suche ---------------- */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const imapDate = ms => { const d = new Date(ms); return `${d.getUTCDate()}-${MON[d.getUTCMonth()]}-${d.getUTCFullYear()}`; };
const domOf = a => (String(a).split("@")[1] || "").toLowerCase();
// Suchbegriff je Anfrage: Absender-Adresse (bei Freemail) bzw. ganze Domain, ODER Betreff der Anfrage
function criteria(w, q) {
  const c = [];
  if (w.addr) c.push(`FROM ${q(FREEMAIL.test(domOf(w.addr)) ? w.addr : "@" + domOf(w.addr))}`);
  const sub = String(w.betreff || "").split(/[^ -~]/)[0].slice(0, 60).trim(); // nur der ASCII-Anfang (Umlaute gehen bei IMAP-Suche nicht überall)
  if (sub.length >= 12) c.push(`SUBJECT ${q(sub)}`);
  if (!c.length) return null;
  return `SINCE ${imapDate(w.at - 864e5)} ${c.length === 2 ? `OR ${c[0]} ${c[1]}` : c[0]}`;
}
// prüft alle Anfragen; liefert { [watchId]: [mails …] } – nur Mails mit UID > w.uid und noch nicht gesehene Message-IDs
async function check(cfg, watches) {
  const api = await connect(cfg), found = {};
  try {
    const ex = await api.cmd("EXAMINE INBOX");
    const uv = ((ex.map(x => x.line).join(" ").match(/UIDVALIDITY (\d+)/i)) || [])[1] || "";
    const me = String(cfg.user).toLowerCase();
    for (const w of watches) {
      let crit = criteria(w, api.q); if (!crit) continue;
      let uids = [];
      try { const r = await api.cmd("UID SEARCH " + crit); for (const it of r) { const m = it.line.match(/^\* SEARCH ?(.*)$/i); if (m) uids.push(...m[1].trim().split(/\s+/).filter(Boolean).map(Number)); } }
      catch (e) { continue; }
      const neu = uids.filter(u => !(w.uv === uv && u <= (w.uid || 0))).sort((a, b) => a - b).slice(-5);
      for (const u of neu) {
        const r = await api.cmd(`UID FETCH ${u} (UID BODY.PEEK[]<0.400000>)`);
        const it = r.find(x => x.lits.length); if (!it) continue;
        const m = parseMail(it.lits[0]);
        if (m.addr === me) continue; // eigene Mails
        if ((w.seen || []).includes(m.msgid)) continue;
        (found[w.id] = found[w.id] || []).push({ uid: u, uv, ...m });
      }
      if (uids.length) { w._maxUid = Math.max(...uids); w._uv = uv; }
    }
  } finally { await api.close(); }
  return found;
}
async function testLogin(cfg) { const api = await connect(cfg); try { await api.cmd("EXAMINE INBOX"); } finally { await api.close(); } return true; }

module.exports = { check, testLogin, imapHost, parseMail, splitQuote, FREEMAIL };
