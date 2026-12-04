// Modul AdGuard Home (Werbeblocker) für die Heimserver-Zentrale.
// Die Zentrale spricht mit AdGuard über dessen Schnittstelle (http://127.0.0.1:3000/control/…) mit einem eigenen Zugang "zentrale",
// den sie bei der Einrichtung selbst anlegt (Passwort zufällig, gespeichert in data/module/adguard.json, nur für den Dienst lesbar).
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const warte = ms => new Promise(r => setTimeout(r, ms));
const DOMAIN = /^(\*\.)?[a-z0-9_]([a-z0-9_-]*[a-z0-9_])?(\.[a-z0-9_]([a-z0-9_-]*[a-z0-9_])?)+$/i;

module.exports = function ({ DATA, helfer }) {
  const DATEI = path.join(DATA, "module", "adguard.json");
  const BASIS = process.env.ADGUARD_URL || "http://127.0.0.1:3000";
  let zugang = null;
  try { zugang = JSON.parse(fs.readFileSync(DATEI, "utf8")); } catch {}

  function speichern() {
    fs.mkdirSync(path.dirname(DATEI), { recursive: true });
    fs.writeFileSync(DATEI, JSON.stringify(zugang, null, 1), { mode: 0o600 });
  }

  async function ag(pfad, { method = "GET", body } = {}) {
    if (!zugang) throw Object.assign(new Error("AdGuard ist noch nicht eingerichtet"), { code: 409 });
    const r = await fetch(BASIS + "/control/" + pfad, {
      method, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(zugang.name + ":" + zugang.passwort).toString("base64") },
    });
    const t = await r.text();
    if (!r.ok) throw new Error(`AdGuard antwortet ${r.status}: ${t.slice(0, 200)}`);
    try { return t ? JSON.parse(t) : null; } catch { return t; }
  }

  // Nach der Installation: Einrichtungs-Assistent von AdGuard selbst ausfüllen (Weboberfläche :3000, DNS :53, Zugang "zentrale")
  async function einrichten(schritt) {
    schritt("Warte auf den Einrichtungs-Assistenten von AdGuard …");
    let bereit = false;
    for (let i = 0; i < 40 && !bereit; i++) {
      try {
        const r = await fetch(BASIS + "/control/install/get_addresses", { signal: AbortSignal.timeout(3000) });
        if (r.ok) bereit = true;
        else if (zugang) { bereit = "schon"; break; }
      } catch {}
      if (!bereit) await warte(1500);
    }
    if (bereit === "schon") { schritt("AdGuard war schon eingerichtet."); return; }
    if (!bereit) throw new Error("AdGuard meldet sich nicht (Port 3000)");
    zugang = { name: "zentrale", passwort: crypto.randomBytes(18).toString("base64url"), erstellt: Date.now() };
    speichern();
    schritt("Richte AdGuard ein (DNS auf Port 53, Oberfläche auf Port 3000) …");
    const r = await fetch(BASIS + "/control/install/configure", {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ web: { ip: "0.0.0.0", port: 3000 }, dns: { ip: "0.0.0.0", port: 53 }, username: zugang.name, password: zugang.passwort }),
    });
    if (!r.ok) throw new Error("Einrichtung abgelehnt: " + (await r.text()).slice(0, 200));
    await bereitWarten();
    // Heimnetz-Namen (*.fritz.box) und Gerätenamen bei der Fritz!Box nachschlagen
    const gw = gateway();
    if (gw) {
      const info = await ag("dns_info");
      const up = (info.upstream_dns || []).filter(u => !u.includes("/fritz.box/"));
      await ag("dns_config", { method: "POST", body: { upstream_dns: [...up, `[/fritz.box/]${gw}`], local_ptr_upstreams: [gw], use_private_ptr_resolvers: true } });
      schritt(`Heimnetz-Namen (fritz.box) werden bei der Fritz!Box (${gw}) nachgeschlagen`);
    }
    const r2 = await helfer("feinschliff", "adguard");
    if (r2.out.trim()) schritt(r2.out.trim());
    await bereitWarten();
    schritt("AdGuard läuft und ist eingerichtet ✓");
  }
  async function bereitWarten() {
    for (let i = 0; i < 30; i++) {
      await warte(1000);
      try { await ag("status"); return; } catch {}
    }
    throw new Error("AdGuard ist nach der Einrichtung nicht erreichbar");
  }
  function gateway() {
    try {
      for (const z of fs.readFileSync("/proc/net/route", "utf8").split("\n").slice(1)) {
        const f = z.trim().split(/\s+/);
        if (f[1] === "00000000" && f[2]) return f[2].match(/../g).reverse().map(h => parseInt(h, 16)).join(".");
      }
    } catch {}
    return null;
  }

  function entfernt() {
    zugang = null;
    try { fs.unlinkSync(DATEI); } catch {}
  }

  async function regelnSetzen(fn) {
    const f = await ag("filtering/status");
    const regeln = fn((f.user_rules || []).filter(r => r !== ""));
    await ag("filtering/set_rules", { method: "POST", body: { rules: regeln } });
    return regeln;
  }

  async function handle(sub, m, b, url) {
    if (sub === "uebersicht" && m === "GET") {
      const [st, stats, f, clients] = await Promise.all([ag("status"), ag("stats"), ag("filtering/status"), ag("clients").catch(() => ({}))]);
      const namen = {};
      for (const c of (clients && clients.auto_clients) || []) if (c.name) namen[c.ip] = c.name;
      for (const c of (clients && clients.clients) || []) for (const id of c.ids || []) namen[id] = c.name;
      const paar = arr => (arr || []).map(o => { const [k, v] = Object.entries(o)[0]; return { name: k, anzahl: v }; });
      return {
        schutz: st.protection_enabled, pauseMs: st.protection_disabled_duration || 0, laeuft: st.running, version: st.version, dnsAdressen: st.dns_addresses,
        stats: {
          anfragen: stats.num_dns_queries, blockiert: stats.num_blocked_filtering, zeitMs: Math.round((stats.avg_processing_time || 0) * 1000),
          einheit: stats.time_units, proStunde: stats.dns_queries, blockiertProStunde: stats.blocked_filtering,
          topBlockiert: paar(stats.top_blocked_domains).slice(0, 10), topDomains: paar(stats.top_queried_domains).slice(0, 10),
          topGeraete: paar(stats.top_clients).slice(0, 10).map(g => ({ ...g, anzeige: namen[g.name] || "" })),
        },
        listen: (f.filters || []).map(l => ({ name: l.name, url: l.url, an: l.enabled, regeln: l.rules_count, stand: l.last_updated })),
        regeln: f.user_rules || [],
      };
    }
    if (sub === "anfragen" && m === "GET") {
      const q = new URLSearchParams({ limit: "80" });
      if (url.searchParams.get("nur") === "blockiert") q.set("response_status", "blocked");
      if (url.searchParams.get("suche")) q.set("search", url.searchParams.get("suche"));
      const j = await ag("querylog?" + q);
      return (j.data || []).map(e => ({
        zeit: Date.parse(e.time), domain: e.question && e.question.name, typ: e.question && e.question.type,
        geraet: e.client, geraetName: (e.client_info && e.client_info.name) || "",
        blockiert: /^Filtered/.test(e.reason || ""), erlaubt: e.reason === "NotFilteredWhiteList", grund: e.reason,
        regel: ((e.rules || [])[0] || {}).text || "", liste: ((e.rules || [])[0] || {}).filter_list_id ?? null,
      }));
    }
    if (sub === "schutz" && m === "POST") {
      const min = Math.max(0, Math.min(24 * 60, +b.minuten || 0));
      await ag("protection", { method: "POST", body: b.an ? { enabled: true } : { enabled: false, ...(min ? { duration: min * 60000 } : {}) } });
      return { ok: true };
    }
    if (sub === "regel" && m === "POST") {
      const d = String(b.domain || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!DOMAIN.test(d)) throw Object.assign(new Error("Das ist keine gültige Adresse"), { code: 400 });
      const sperr = `||${d}^`, erl = `@@||${d}^`;
      const regeln = await regelnSetzen(r => {
        r = r.filter(x => x !== sperr && x !== erl);
        if (b.art === "erlauben") r.push(erl);
        else if (b.art === "sperren") r.push(sperr);
        return r;
      });
      return { regeln };
    }
    if (sub === "liste" && m === "POST") {
      const f = await ag("filtering/status");
      const l = (f.filters || []).find(x => x.url === b.url);
      if (b.aktion === "hinzu") {
        if (l) return { ok: true };
        if (!/^https:\/\//.test(b.url || "")) throw Object.assign(new Error("Liste braucht eine https-Adresse"), { code: 400 });
        await ag("filtering/add_url", { method: "POST", body: { name: String(b.name || b.url).slice(0, 80), url: b.url, whitelist: false } });
        return { ok: true };
      }
      if (!l) throw Object.assign(new Error("Liste nicht gefunden"), { code: 404 });
      if (b.aktion === "weg") await ag("filtering/remove_url", { method: "POST", body: { url: l.url, whitelist: false } });
      else await ag("filtering/set_url", { method: "POST", body: { url: l.url, whitelist: false, data: { name: l.name, url: l.url, enabled: !!b.an } } });
      return { ok: true };
    }
    if (sub === "aktualisieren" && m === "POST") {
      const r = await ag("filtering/refresh", { method: "POST", body: { whitelist: false } });
      return { ok: true, aktualisiert: r && r.updated };
    }
    if (sub === "zugang" && m === "GET") return zugang ? { name: zugang.name, passwort: zugang.passwort } : null;
    throw Object.assign(new Error("Unbekannt"), { code: 404 });
  }

  return { einrichten, entfernt, handle, eingerichtet: () => !!zugang };
};
