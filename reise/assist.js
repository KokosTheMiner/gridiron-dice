// Reiseassistent – App-Teil (Stufe 1)
// Wird VOR dem Hauptskript geladen und benutzt dessen Funktionen (S, $, esc, addPlan, openSheet, …) erst beim Aufruf.
// Eigene Datenbank "reiseassistent" im Handy: die Tagebuch-Datenbank bleibt unverändert, ein Rückfall auf die alte App ist jederzeit möglich.
// Es gibt hier keinen API-Schlüssel: alles läuft über den Heimserver.
"use strict";
const ASSIST = (() => {
  const KAT = { burg: ["🏰", "Burg oder Schloss"], ort: ["🏘️", "Stadt oder Ort"], park: ["🌳", "Park oder Garten"], natur: ["⛰️", "Natur und Aussicht"], museum: ["🏛️", "Museum"], kirche: ["⛪", "Kirche, Kloster, Ruine"], sonst: ["📍", "Sonstiges"] };
  const ART = { camping: ["⛺", "Campingplatz"], stellplatz: ["🚐", "Stellplatz"], frei: ["🌄", "Freisteh-Platz"] };
  const STATUS = { moeglich: "möglich", eingeschraenkt: "eingeschränkt", nicht: "nicht erlaubt", ungeprueft: "ungeprüft" };
  const A = { center: null, day: null, radius: 25000, filt: "", sort: "dist", stars: {}, status: null, err: null, busy: false, sheetSet: null };
  let SETS = [];

  /* ---------- eigene Datenbank ---------- */
  const ADB = {
    db: null,
    async open() {
      if (this.db) return;
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open("reiseassistent", 3); // nur hinzufügen, nie löschen
        r.onupgradeneeded = () => { const d = r.result;
          if (!d.objectStoreNames.contains("sets")) d.createObjectStore("sets", { keyPath: "id" }).createIndex("trip", "trip");
          if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv", { keyPath: "id" });
          if (!d.objectStoreNames.contains("tickets")) d.createObjectStore("tickets", { keyPath: "id" }).createIndex("trip", "trip");
          if (!d.objectStoreNames.contains("belege")) d.createObjectStore("belege", { keyPath: "id" }).createIndex("trip", "trip"); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    },
    async tx(s, m, fn) { await this.open(); return new Promise((res, rej) => { const t = this.db.transaction(s, m); const q = fn(t.objectStore(s)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); },
    sets(trip) { return this.tx("sets", "readonly", o => o.index("trip").getAll(trip)); },
    byTrip(s, trip) { return this.tx(s, "readonly", o => o.index("trip").getAll(trip)); },
    put(s, v) { return this.tx(s, "readwrite", o => o.put(v)); },
    get(s, id) { return this.tx(s, "readonly", o => o.get(id)); },
    del(s, id) { return this.tx(s, "readwrite", o => o.delete(id)); },
  };
  async function loadSets() { if (!S.trip) return; try { SETS = (await ADB.sets(S.trip.id)).sort((a, b) => b.at - a.at); } catch (e) { SETS = []; } }

  /* ---------- Heimserver ---------- */
  const aurl = p => `${SRV}/reise-api/assist/${p}${p.includes("?") ? "&" : "?"}t=${S.trip.id}&k=${encodeURIComponent(S.trip.key)}`;
  async function call(p, body, method) {
    if (!SRV || !S.trip || !S.trip.key) throw new Error("Heimserver nicht erreichbar – der Assistent braucht die App über den Heimserver.");
    if (!navigator.onLine) throw new Error("Heimserver nicht erreichbar – kein Netz.");
    let r;
    try { r = await fetch(aurl(p), body !== undefined ? { method: method || "POST", body: JSON.stringify(body) } : { method: method || "GET" }); }
    catch (e) { throw new Error("Heimserver nicht erreichbar – ist Tailscale verbunden?"); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || ("Fehler " + r.status));
    if (j.status) setStatus(j.status);
    return j;
  }
  function setStatus(s) { A.status = s; A.err = null; LS.set("rt_as_status", s); }
  async function refreshStatus() { try { setStatus(await call("status")); } catch (e) { A.status = LS.get("rt_as_status", null); A.err = e.message; } }
  async function pullHist() {
    try {
      const list = await call("verlauf");
      for (const s of list) { const loc = SETS.find(x => x.id === s.id); if (!loc || (loc.upd || 0) < (s.upd || 0)) await ADB.put("sets", { ...s, trip: S.trip.id }); }
      await loadSets();
    } catch (e) {}
  }

  /* ---------- kleine Helfer ---------- */
  const usd = x => (x < 0.01 && x > 0 ? "unter 1 Cent" : (x || 0).toLocaleString("de-AT", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const fmtMin = m => m == null ? "?" : m < 60 ? `${m} Min` : `${Math.floor(m / 60)} Std ${String(m % 60).padStart(2, "0")} Min`;
  const fmtDate = s => s ? dayDate(s).toLocaleDateString("de-AT", { day: "numeric", month: "numeric", year: "numeric" }) : "";
  const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  const tr = u => `https://translate.google.com/translate?sl=auto&tl=de&u=${encodeURIComponent(u)}`;
  const gmaps = (lat, lon) => `https://www.google.com/maps/dir/?api=1&destination=${(+lat).toFixed(6)},${(+lon).toFixed(6)}`;
  // Campercontact wird nicht ausgelesen: der Knopf startet nur eine normale Websuche auf campercontact.com (ein direkter Sprung bräuchte deren interne Platznummer)
  const ccLink = it => `https://duckduckgo.com/?q=${encodeURIComponent("site:campercontact.com " + it.name + " " + ((it.osm && (it.osm["addr:city"] || it.osm["addr:place"])) || ""))}`;
  const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;
  const toMin = s => { const m = /^(\d{1,2}):(\d\d)/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : null; };
  // Fahrzeugprofil (Funktion 5): liegt am Heimserver, gilt für alle Reisen; im Handy zwischengespeichert
  const FZ_DEF = { art: "Kastenwagen (Campervan)", personen: 2, besuch: 90, kraftstoff: "Diesel", frischwasser: 22, grauwasser: 15, wasserTage: 3, einkaufTage: 2, duscheTage: 1, vmax: 115, pauseMin: 15, pauseAlle: 2 };
  // Pausen auf längeren Strecken (Fahrzeugprofil: z. B. 15 Min alle 2 Std Fahrt)
  const pausen = min => { const f = fz(), alle = +f.pauseAlle, p = +f.pauseMin; return alle > 0 && p > 0 ? Math.floor((min || 0) / (alle * 60)) * p : 0; };
  const fz = () => Object.assign({}, FZ_DEF, LS.get("rt_as_fz", {}), LS.get("rt_as_fz2", {}));
  async function loadFz() {
    try {
      const s = await call("fahrzeug");
      if (s.upd) LS.set("rt_as_fz2", s);
      else { const old = LS.get("rt_as_fz", null); if (old && Object.keys(old).length) LS.set("rt_as_fz2", await call("fahrzeug", { ...FZ_DEF, ...old }, "PUT")); }
    } catch (e) {}
  }
  const m2 = x => x == null || x === "" ? "?" : num(+x, 2).replace(/,?0+$/, "").replace(/,$/, "");
  const days = () => S.trip ? daysBetween(S.trip.start, S.trip.end) : [];
  // Reihenfolge der Ziele eines Tages: entlang der Route (rp = Position 0…1), sonst nach Eintragszeit
  const ordCmp = (a, b) => (a.rp != null && b.rp != null ? a.rp - b.rp : (a.t || a.upd || 0) - (b.t || b.upd || 0));
  function defaultDay() { const d0 = today(), ds = days(); if (!ds.length) return d0; if (d0 < ds[0]) return ds[0]; const t = ymd(new Date(Date.now() + 864e5)); return ds.includes(t) ? t : ds.includes(d0) ? d0 : ds[ds.length - 1]; }
  const prevDay = d => ymd(new Date(dayDate(d).getTime() - 864e5));
  const plusTage = (d, n) => ymd(new Date(dayDate(d).getTime() + n * 864e5));
  // Platz, an dem man in der Nacht nach Tag d schläft (gilt für alle gebuchten Nächte, nicht nur den Ankunftstag)
  const nachtP = d => d ? S.plan.find(p => p.k === "buch" && p.spot && !p.del && p.d && p.d <= d && d < plusTage(p.d, Math.max(1, +p.nights || 1))) || null : null;
  // Start am ersten Reisetag ohne Platz davor: Zuhause aus dem Fahrzeugprofil
  const heimStart = d => S.trip && d === S.trip.start ? zuhause() : null;
  // letzter Reisetag ohne Platz für die Nacht: Fahrt endet Zuhause
  const heimEnde = d => S.trip && S.trip.typ !== "ausflug" && d === S.trip.end && !nachtP(d) ? zuhause() : null;
  const tagLang = d => fmtDay(d, { weekday: "short", day: "numeric", month: "short" });
  const inPlan = id => S.plan.filter(p => p.aid === id && !p.del);
  function val(v, it, label) {
    if (v && v.wert) {
      const src = v.quelle === "osm" ? "OpenStreetMap" : /^https?:\/\//.test(v.quelle || "") ? `<a href="${esc(v.quelle)}" target="_blank" rel="noopener">${esc(hostOf(v.quelle))}</a>${it.hand ? ", von dir übernommen" : ""}` : "eigene Angabe";
      return `${esc(v.wert)} <span class="asrc">(Quelle: ${src}, ${fmtDate(it.abruf)})</span>`;
    }
    return `<span class="mut">${label || (it.ki ? "nicht gefunden" : "nicht geprüft")}</span>`;
  }
  function distHTML(it, von) {
    if (it.fahrt) return `${num(it.fahrt.km, 1)} km · 🚗 ${fmtMin(it.fahrt.min)} ${von} <span class="asrc">(openrouteservice, Pkw-Rechnung, ${fmtDate(it.fahrt.abruf)})</span>`;
    return `Luftlinie ${num(it.luft, 1)} km ${von} · <span class="mut">Fahrzeit unbekannt</span>`;
  }
  function starHTML(it) {
    const s = A.stars[it.id];
    if (!s) return navigator.onLine && A.status && A.status.google ? `<span class="mut small">★ …</span>` : `<span class="mut small">${A.status && !A.status.google ? "keine Bewertung" : "Sterne nur mit Netz"}</span>`;
    if (s.r == null) return `<span class="mut small">keine Bewertung</span>`;
    return `<a class="astar" href="${esc(s.url || gmaps(it.lat, it.lon))}" target="_blank" rel="noopener">★ ${num(s.r, 1)} <span class="small">(${num(s.n)}${s.n < 20 ? ", wenige Bewertungen" : ""}) · Google Maps</span></a>`;
  }

  /* ---------- Plan → Vorschläge ---------- */
  function lastSight(d) { const l = S.plan.filter(p => p.k === "ort" && p.d === d && p.lat != null && !p.del).sort((a, b) => ordCmp(a, b)); return l[l.length - 1] || null; }
  function costLine() {
    const s = A.status;
    if (!s) return `<div class="note card small" style="margin:10px 0 0">⚠️ ${esc(A.err || "Heimserver nicht erreichbar")} – gespeicherte Vorschläge sind unten weiter lesbar.</div>`;
    const miss = [!s.anthropic && "KI-Schlüssel fehlt", s.anthropic && !s.sdk && "Anthropic-Paket fehlt"].filter(Boolean);
    return `<div class="mut small" style="margin-top:8px">🤖 Heute ${s.heute.n} von ${s.cfg.limit} KI-Anfragen · ${usd(s.heute.usd)} · diese Reise ${usd(s.reise.usd)}${s.cfg.test ? " · Testphase: Bestätigung vor teuren Anfragen" : ""}</div>`
      + (miss.length ? `<div class="note card small" style="margin:8px 0 0">⚠️ ${miss.join(", ")} am Heimserver – die Suche liefert nur Grunddaten aus OpenStreetMap.</div>` : "");
  }
  function planHTML() {
    if (!A.day) A.day = defaultDay();
    if (!A.center || A.center.trip !== S.trip.id) A.center = LS.get("rt_as_center_" + S.trip.id, null);
    const ls = lastSight(A.day), c = A.center;
    const dayOpts = days().map(d => `<option value="${d}" ${d === A.day ? "selected" : ""}>${fmtDay(d, { weekday: "short", day: "numeric", month: "short" })}</option>`).join("");
    const setRow = s => { const [ic] = s.kind === "sights" ? ["🏰"] : ["🏕️"]; return `<div class="it"><div class="grow" data-act="asOpen" data-a="${s.id}" style="cursor:pointer"><b>${ic} ${esc(s.center.name || "Ort")}</b><div class="mut small">${s.kind === "sights" ? "Sehenswürdigkeiten" : "Übernachtung"}${s.day ? " für " + fmtShort(s.day) : ""} · ${s.items.length} Vorschläge · ${fmtDT(s.at)}</div></div><span class="aschev" data-act="asOpen" data-a="${s.id}">›</span><button class="x" data-act="asDelSet" data-a="${s.id}">✕</button></div>`; };
    return `<div class="card"><h3>✨ Reiseassistent</h3>
      <div class="mut small">Wofür sollen Vorschläge kommen? Tagesziel, Region oder dein Standort.</div>
      <div class="row" style="margin-top:8px"><input class="grow" id="asQ" placeholder="z. B. Fort William, Isle of Skye …"><button class="btn" data-act="asFind">Suchen</button></div>
      <div id="asRes" class="list"></div>
      <div class="chips" style="margin-top:8px"><button class="chip" data-act="asHere">📍 Mein Standort</button>${ls ? `<button class="chip" data-act="asLast">🏁 Letztes Ziel: ${esc(ls.ti)}</button>` : ""}</div>
      ${c ? `<div class="it aspick"><div class="grow"><b>📌 ${esc(c.name)}</b><div class="mut small">${c.cc ? flag(c.cc.slice(0, 2)) + " " : ""}${esc(c.full || "")}</div></div></div>` : `<div class="mut small" style="margin-top:8px">Noch kein Ort gewählt.</div>`}
      <div class="row" style="margin-top:10px"><div class="grow"><label style="margin:0 0 4px">Für den Tag</label><select id="asDay">${dayOpts}</select></div><div><label style="margin:0 0 4px">Umkreis</label><select id="asRad">${[10, 25, 50].map(k => `<option value="${k * 1000}" ${A.radius === k * 1000 ? "selected" : ""}>${k} km</option>`).join("")}</select></div></div>
      <div class="row" style="margin-top:12px"><button class="btn grow" data-act="asRun" data-a="sights" ${c && !A.busy ? "" : "disabled"}>🏰 Sehenswürdigkeiten</button><button class="btn grow" data-act="asRun" data-a="spots" ${c && !A.busy ? "" : "disabled"}>🏕️ Übernachtung</button></div>
      ${LS.get("rt_as_pakete", []).length ? `<button class="btn sec" style="margin-top:8px;width:100%" data-act="asPaketVor" ${c ? "" : "disabled"}>📦 Sehenswürdigkeiten aus dem Reisepaket (sofort, offline, kostenlos)</button>` : ""}
      ${dayInfoHTML(A.day)}<div id="asWxV" class="small"></div>
      <div id="asBusy">${A.busy ? `<div class="mut small" style="margin-top:8px">⏳ Suche läuft – das kann 1 bis 2 Minuten dauern …</div>` : ""}</div>
      <div id="asCost">${costLine()}</div></div>
      ${merkNearHTML()}
      <div class="card"><h3>Gespeicherte Vorschläge</h3><div class="list" id="asSets">${SETS.map(setRow).join("") || '<div class="mut small">Noch keine. Sie bleiben hier auch ohne Netz lesbar.</div>'}</div></div>
      <div class="mut small">Navigation: Google Maps (per Link). Kartendaten © OpenStreetMap-Mitwirkende.</div>`;
  }
  // Hinweise zum gewählten Tag: Gebiet (Funktion 14), Fähre am Tag danach, Rhythmus und Einkauf (Funktion 6)
  function dayInfoHTML(d) {
    if (!d) return "";
    const sec = sectionOn(d), fNext = ferryOn(ymd(new Date(dayDate(d).getTime() + 864e5))).concat(ferryOn(d)).find(f => f.hafen && f.hafen.lat != null), rh = rhythm(d), out = [];
    if (fNext) out.push(`<div class="aline">⛴️ Fähre ${fNext.d === d ? "heute" : "am nächsten Tag"}: ${esc(fNext.strecke || fNext.ti)} ${esc(fNext.zeit || "")} ab ${esc(fNext.hafen.name)} – Vorschläge besser nahe am Hafen. <button class="chip" data-act="asCenterHafen" data-a="${fNext.id}">⛴️ Hafen ${esc(fNext.hafen.name)}</button></div>`);
    if (sec && sec.lat != null) out.push(`<div class="aline">📍 Gebiet an diesem Tag: <button class="chip" data-act="asCenterSec" data-a="${sec.id}">📍 ${esc(sec.ti)}</button></div>`);
    if (rh.keinFrei) out.push(`<div class="aline">🌄 Die Nacht davor war frei gestanden (${esc(rh.prev.spot.name)}) – Übernachtung: nur Camping/Stellplätze mit Dusche.</div>`);
    if (rh.einkauf) out.push(`<div class="aline">🛒 Einkauf fällig (${rh.lastEinkauf ? "zuletzt " + fmtShort(rh.lastEinkauf) : "noch keiner bestätigt"}) – bei „Übernachtung“ werden Supermärkte mitgesucht.</div>`);
    return out.length ? `<div class="small" style="margin-top:8px">${out.join("")}</div>` : "";
  }
  // beim Wechsel des Tages: Ort automatisch auf Hafen (Tag vor einer Fähre) bzw. Gebiet des Tages setzen
  function autoCenter(d) {
    const fNext = ferryOn(ymd(new Date(dayDate(d).getTime() + 864e5))).concat(ferryOn(d)).find(f => f.hafen && f.hafen.lat != null);
    if (fNext) { setCenter({ lat: fNext.hafen.lat, lon: fNext.hafen.lon, name: fNext.hafen.name, cc: fNext.hafen.cc || "", full: "Fährhafen" }); toast(`⛴️ Fähre ${fNext.d === d ? "an diesem Tag" : "am nächsten Tag"} – Vorschläge nahe am Hafen ${fNext.hafen.name}`, 4000); return; }
    const sec = sectionOn(d); if (sec && sec.lat != null) setCenter({ lat: sec.lat, lon: sec.lon, name: sec.ti, cc: sec.cc || "", full: "Gebiet laut Grobroute" });
  }
  function setCenter(c) { A.center = { ...c, trip: S.trip.id }; LS.set("rt_as_center_" + S.trip.id, A.center); }
  async function mountPlan() {
    const q = $("#asQ"); if (q) q.onkeydown = e => { if (e.key === "Enter") ACTS.asFind(); };
    const sig = () => SETS.map(s => s.id + ":" + (s.upd || 0) + ":" + s.items.length).join(",");
    const wxEl = async () => { const c = A.center, d = A.day; if (!c || !d) return; const w = await wxGet(c.lat, c.lon, d); const el = $("#asWxV"); if (el && A.center === c && A.day === d) el.innerHTML = wxHTML(w, `in ${c.name} am ${fmtShort(d)}`) + uzHTML(uzCheck(c.name, c.cc), c.name); };
    wxEl();
    const before = sig(); await loadSets(); await Promise.all([refreshStatus(), pullHist(), loadFz(), loadLaender()]);
    wxEl();
    if (S.tab === "plan" && S.planSeg === "vor" && !busy()) {
      const c = $("#asCost"); if (c) c.innerHTML = costLine();
      if (sig() !== before) render(); // nur neu zeichnen, wenn sich die gespeicherten Vorschläge geändert haben (kein Endlos-Kreislauf)
    }
  }

  /* ---------- Vorschlags-Satz anzeigen ---------- */
  function setHTML(set) {
    const sights = set.kind === "sights";
    let items = set.items.slice();
    const kats = sights ? [...new Set(items.map(i => i.kat))] : [...new Set(items.map(i => i.art))];
    if (A.filt) items = items.filter(i => (sights ? i.kat : i.art) === A.filt);
    if (A.sort === "stars") items.sort((a, b) => ((A.stars[b.id] || {}).r || 0) - ((A.stars[a.id] || {}).r || 0));
    else items.sort((a, b) => (sights ? 0 : a.spaet - b.spaet) || ((a.fahrt ? a.fahrt.min : a.luft * 1.5) - (b.fahrt ? b.fahrt.min : b.luft * 1.5)));
    // Funktion 7: bei viel Regen am Tag kommen Ziele drinnen/geschützt zuerst
    const w = set.day ? wxCached(set.center.lat, set.center.lon, set.day) : null, nass = sights && wxRain(w);
    if (nass && A.sort !== "stars") items.sort((a, b) => (b.drinnen === true) - (a.drinnen === true));
    const names = sights ? KAT : ART;
    const chips = `<div class="chips" style="margin-bottom:8px"><button class="chip ${A.filt ? "" : "on"}" data-act="asFilt" data-a="">Alle (${set.items.length})</button>${kats.map(k => `<button class="chip ${A.filt === k ? "on" : ""}" data-act="asFilt" data-a="${k}">${names[k][0]} ${names[k][1]}</button>`).join("")}</div>
      <div class="chips" style="margin-bottom:12px"><span class="mut small" style="align-self:center">Sortieren:</span><button class="chip ${A.sort === "dist" ? "on" : ""}" data-act="asSort" data-a="dist">nach Entfernung</button>${set.offline ? "" : `<button class="chip ${A.sort === "stars" ? "on" : ""}" data-act="asSort" data-a="stars">nach Bewertung</button>`}<button class="chip ${A.sort === "karte" ? "on" : ""}" data-act="asSort" data-a="karte">🗺️ Karte</button></div>`;
    A._mapItems = A.sort === "karte" ? items : null;
    return `<div class="mut small" style="margin-bottom:8px">📌 ${esc(set.center.name)}${set.day ? " · für " + fmtDay(set.day) : ""} · gesucht am ${fmtDT(set.at)}</div>
      ${set.hinweis ? `<div class="card note small">ℹ️ ${esc(set.hinweis)}</div>` : ""}
      ${nass ? `<div class="card note small">🌧️ Für ${fmtShort(set.day)} sind ${num(w.regen, 1)} mm Regen angesagt – Ziele drinnen oder geschützt stehen oben.</div>` : ""}
      ${uzHTML(uzCheck(set.center.name, set.center.cc), set.center.name)}
      ${sights ? "" : marktHTML(set)}${chips}${A.sort === "karte" ? `<div id="asSetMap" style="height:62vh;border-radius:14px;margin-bottom:10px"></div><div class="mut small" style="margin-bottom:12px">📌 = Suchort · Punkt antippen für Infos, Merken und Details. Darunter die Liste.</div>` : ""}${items.map(it => sights ? sightCard(it, set) : spotCard(it, set)).join("") || '<div class="card mut">Keine Vorschläge in dieser Rubrik.</div>'}
      ${set.offline ? `<button class="btn big sec" data-act="asPkKi" data-a="${set.id}" ${A.busy ? "disabled" : ""}>🤖 Eintritt, Parken &amp; Kurzinfo für die ersten 6${A.filt ? " dieser Rubrik" : ""} ergänzen (KI, ca. ${usd((A.status && A.status.est && A.status.est.sights) || 0.15)})</button><div class="mut small" style="text-align:center;margin:6px 0 10px">Die Ergebnisse kommen als eigener Vorschlag dazu.</div>` : ""}
      ${set.ende ? `<div class="mut small" style="text-align:center;margin:8px 0">${set.offline ? `${set.items.length} Ziele aus dem Reisepaket im Umkreis von ${Math.round((set.radius || 25000) / 1000)} km.` : "Keine weiteren passenden Vorschläge gefunden."}</div>` : `<button class="btn big sec" data-act="asMore" data-a="${set.id}" ${A.busy ? "disabled" : ""}>${A.busy ? "⏳ lädt …" : "＋ Weitere laden"}</button>`}
      <div class="mut small" style="margin-top:12px">Daten: © OpenStreetMap-Mitwirkende (ODbL), ersatzweise Wikipedia/Wikidata · Fahrzeiten: openrouteservice (wie für einen Pkw) · Sterne: Google Maps, nur mit Netz (dürfen nicht gespeichert werden) · Recherche: KI mit Websuche – jede Angabe mit Quelle und Abrufdatum.</div>`;
  }
  // Platz, der die Nacht nach Tag d schon belegt (ohne = eigene Buchung beim Bearbeiten)
  const belegtAm = (d, ohne) => S.plan.find(p => p.k === "buch" && p.spot && !p.del && p.id !== ohne && p.d && p.d <= d && d < plusTage(p.d, Math.max(1, +p.nights || 1))) || null;
  function dayOptions(sel, belegt, ohne) {
    const ds = days();
    if (belegt && sel && belegtAm(sel, ohne)) sel = ds.find(d => d >= sel && !belegtAm(d, ohne)) || ds.find(d => !belegtAm(d, ohne)) || sel; // Vorauswahl: erster freier Tag
    return ds.map(d => { const b = belegt ? belegtAm(d, ohne) : null, t = fmtDay(d, { weekday: "short", day: "numeric", month: "short" });
      return `<option value="${d}" ${d === sel ? "selected" : ""} style="color:${b ? "#c0392b" : "#000"}">${b ? `${t} – belegt: ${esc(b.spot.name)}${(+b.nights || 1) > 1 ? ` (Nacht ${diffDays(b.d, d) + 1}/${b.nights})` : ""}` : t}</option>`; }).join("");
  }
  // Prüft vor dem Übernehmen, ob Nächte schon belegt sind
  function belegtOk(d, n, ohne) {
    const k = []; for (let i = 0; i < n; i++) { const t = plusTage(d, i), b = belegtAm(t, ohne); if (b) k.push(`${fmtShort(t)}: ${b.spot.name}`); }
    return !k.length || confirm("Diese Nächte sind schon belegt:\n\n" + k.join("\n") + "\n\nTrotzdem übernehmen?");
  }
  function linksHTML(it, extra = "") {
    const off = it.offiziell ? `<a href="${esc(it.offiziell)}" target="_blank" rel="noopener">🔗 Offizielle Seite</a> · <a href="${esc(tr(it.offiziell))}" target="_blank" rel="noopener">🇩🇪 Auf Deutsch öffnen</a>` : `<span class="mut">Offizielle Seite: nicht gefunden</span>`;
    const wp = it.osm && it.osm.wikipedia && /^[a-z-]{2,10}:/.test(it.osm.wikipedia) ? (() => { const [l, ...t] = it.osm.wikipedia.split(":"); const u = `https://${l}.wikipedia.org/wiki/${encodeURIComponent(t.join(":").replace(/ /g, "_"))}`; return ` · <a href="${esc(l === "de" ? u : tr(u))}" target="_blank" rel="noopener">📖 Wikipedia${l === "de" ? "" : " (übersetzt)"}</a>`; })() : "";
    return `<div class="alinks">${off} · <a href="${gmaps(it.lat, it.lon)}" target="_blank" rel="noopener">🗺️ Google Maps</a>${wp}${extra}</div>`;
  }
  function sightCard(it, set) {
    const [ic, lab] = KAT[it.kat] || KAT.sonst, have = inPlan(it.id), pk = it.park || {};
    const done = have.length ? `<span class="mut small">✓ ${have.map(p => p.d ? "am " + fmtShort(p.d) : "gemerkt").join(", ")}</span>` : "";
    return `<div class="card ascard" id="asC_${cid(it.id)}"><div class="row"><span class="akat">${ic} ${lab}</span><span class="grow"></span><span data-sk="${esc(it.id)}">${starHTML(it)}</span></div>
      <h3 style="margin:8px 0 4px">${esc(it.name)}</h3>
      <div class="small">${it.kurz ? esc(it.kurz) + (it.kurzQ ? ` <span class="asrc">(${esc(it.kurzQ)})</span>` : "") : `<span class="mut">Kurzinfo: ${it.ki ? "nicht gefunden" : "nicht geprüft"}</span>`}</div>
      ${it.osm && it.osm.opening_hours ? `<div class="aline">🕐 Öffnungszeiten: ${esc(it.osm.opening_hours)} <span class="asrc">(OpenStreetMap, ${fmtDate(it.abruf)})</span></div>` : ""}
      <div class="aline">📏 ${distHTML(it, "vom Suchort")}</div>
      <div class="aline">🎟️ Eintritt: ${it.kat === "ort" && !(it.eintritt && it.eintritt.wert) ? '<span class="mut">–</span>' : val(it.eintritt, it)}</div>
      <div class="aline">🅿️ Parken – Gebühr: ${val(pk.gebuehr, it)} · Höhe: ${val(pk.hoehe, it)}${pk.hoehe && pk.hoehe.wert ? passtHTML(meterAus(pk.hoehe.wert), +fz().hoehe, "Höhe") : ""} · Zeiten: ${val(pk.zeiten, it)}</div>
      ${linksHTML(it)}
      <div class="row" style="margin-top:10px"><button class="btn sm sec" data-act="asMerk" data-a="${set.id}" data-b="${esc(it.id)}">⭐ Merken</button><select class="asel" data-asday="${set.id}|${esc(it.id)}"><option value="">📅 Einem Tag zuweisen …</option>${dayOptions("")}</select>${done}</div></div>`;
  }
  function spotCard(it, set) {
    const [ic, lab] = ART[it.art] || ART.camping, have = inPlan(it.id);
    const vor = it.vorlauf && it.vorlauf.wert ? val(it.vorlauf, it) : it.art === "frei" ? '<span class="mut">–</span>' : `<span class="mut">Vorlaufzeit unbekannt, bitte anfragen</span>`;
    const contact = [it.telefon && it.telefon.wert && `☎️ ${val(it.telefon, it)}`, it.email && it.email.wert && `✉️ ${val(it.email, it)}`].filter(Boolean).join(" · ");
    const rule = it.art === "frei" ? `<div class="card note small" style="margin:8px 0 0">🌄 Regel aus deiner Freisteh-Tabelle (${esc(it.regel ? it.regel.land : "?")}, ${esc(it.regel ? STATUS[it.regel.status] || it.regel.status : "?")}${it.regel && it.regel.geprueft ? ", geprüft am " + fmtDate(it.regel.geprueft) : ", noch nicht geprüft"}): ${esc(it.regel ? it.regel.text : "keine Regel")}${it.regel && it.regel.quelle ? ` <a href="${esc(it.regel.quelle)}" target="_blank" rel="noopener">Quelle</a>` : ""}<br>Grundlage: Parkplatz mit „Übernachten erlaubt“ laut OpenStreetMap – vor Ort Schilder beachten.</div>` : "";
    return `<div class="card ascard ${it.spaet ? "aslate" : ""}" id="asC_${cid(it.id)}"><div class="row"><span class="akat">${ic} ${lab}</span><span class="grow"></span><span data-sk="${esc(it.id)}">${starHTML(it)}</span></div>
      <h3 style="margin:8px 0 4px">${esc(it.name)}</h3>
      <div class="aline">📏 ${distHTML(it, "vom Tagesziel")}</div>
      ${it.art === "frei" ? "" : `<div class="aline">💶 Preis pro Nacht: ${val(it.preis, it)}</div>
      <div class="aline">🕐 Geöffnet: ${val(it.geoeffnet, it)}</div>
      <div class="aline">🛎️ Rezeption: ${val(it.rezeption, it)}</div>`}
      <div class="aline">⏳ Vorlaufzeit: ${vor}</div>
      ${it.art === "frei" ? "" : `<div class="aline">🚿 Dusche: ${val(it.dusche, it)} · 💧 Frischwasser: ${val(it.frischwasser, it)} · 🚽 Abwasser: ${val(it.grauwasser, it)}</div>`}
      ${it.einschraenkung && it.einschraenkung.wert ? `<div class="aline aswarn">📏 Einschränkung: ${val(it.einschraenkung, it)}${it.max_laenge_m ? passtHTML(it.max_laenge_m, +fz().laenge, "Länge") : ""}</div>` : ""}
      ${it.spaet ? `<div class="aline aswarn">⚠️ Für ${set.day ? fmtShort(set.day) : "morgen"} wahrscheinlich nicht mehr buchbar (Vorlaufzeit) – der Buchungstext fragt dann nach einer Ausnahme.</div>` : ""}
      ${contact ? `<div class="aline">${contact}</div>` : ""}
      ${bewHTML(it)}
      ${it.osm && (it.osm["addr:city"] || it.osm["addr:place"]) ? uzHTML(uzCheck(it.osm["addr:city"] || it.osm["addr:place"], set.center.cc), it.osm["addr:city"] || it.osm["addr:place"]) : ""}
      ${rule}
      ${linksHTML(it, ` · <a href="${esc(ccLink(it))}" target="_blank" rel="noopener">🚐 Bei Campercontact suchen</a>`)}
      <div class="row" style="margin-top:10px">${have.length ? `<span class="mut small">✓ ausgewählt für ${have.map(p => fmtShort(p.d)).join(", ")}</span><button class="btn sm sec" data-act="asText" data-a="${have[0].id}">✉️ Buchungstext</button>` : `<button class="btn sm" data-act="asPick" data-a="${set.id}" data-b="${esc(it.id)}">✅ Auswählen</button>`}</div></div>`;
  }
  async function openSet(id) {
    const set = SETS.find(s => s.id === id); if (!set) return;
    A.sheetSet = id; A.filt = ""; A.sort = "dist";
    openSheet(set.kind === "sights" ? "🏰 Sehenswürdigkeiten" : "🏕️ Übernachtung", `<div id="asSet">${setHTML(set)}</div>`, () => mountSetMap(set));
    loadStars(set);
  }
  function redrawSet() { const set = SETS.find(s => s.id === A.sheetSet), el = $("#asSet"); if (set && el) { const y = $("#sheet").scrollTop; el.innerHTML = setHTML(set); $("#sheet").scrollTop = y; mountSetMap(set); } }
  const cid = id => String(id).replace(/[^a-z0-9]/gi, "_");
  // Karte der Vorschläge (Leaflet wie in der Tagebuch-Karte); Kacheln kommen aus dem Offline-Speicher, soweit schon geladen
  function mountSetMap(set) {
    const el = $("#asSetMap"); if (!el || typeof L === "undefined") return;
    L.Popup.prototype.options.autoPanPaddingTopLeft = L.point(60, 12); // Popup nicht unter den +/−-Knopf
    const items = A._mapItems || [], m = L.map(el, { zoomControl: true }); L.tileLayer(TILE, { maxZoom: 19, attribution: OSM_ATTR }).addTo(m);
    const names = set.kind === "sights" ? KAT : ART, b = [[set.center.lat, set.center.lon]];
    L.marker([set.center.lat, set.center.lon], { icon: L.divIcon({ className: "asmk", html: "📌", iconSize: [28, 28], iconAnchor: [14, 26] }) }).addTo(m).bindPopup(`<b>${esc(set.center.name)}</b><br>Suchort`);
    for (const it of items) {
      const [ic, lab] = names[set.kind === "sights" ? it.kat : it.art] || ["📍", ""]; b.push([it.lat, it.lon]);
      const kurz = it.kurz ? esc(it.kurz.length > 160 ? it.kurz.slice(0, 157) + " …" : it.kurz) : "";
      L.marker([it.lat, it.lon], { icon: L.divIcon({ className: "asmk", html: ic, iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(m)
        .bindPopup(`<b>${esc(it.name)}</b><div class="small">${esc(lab)} · ${num(it.luft, 1)} km</div>${kurz ? `<div class="small" style="margin-top:4px">${kurz}</div>` : ""}<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${set.kind === "sights" ? `<button class="btn sm" data-act="asMerk" data-a="${set.id}" data-b="${esc(it.id)}">⭐ Merken</button>` : ""}<button class="btn sm sec" data-act="asGoCard" data-a="${cid(it.id)}">Details ↓</button></div>`, { maxWidth: 260 });
    }
    // Leaflet hält Klicks im Kartenfenster zurück – Knöpfe darin direkt verbinden
    m.on("popupopen", e => { const c = e.popup.getElement(); if (c) c.querySelectorAll("[data-act]").forEach(btn => { btn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); const f = ACTS[btn.dataset.act]; if (f) f(btn.dataset.a, btn.dataset.b); if (btn.dataset.act === "asGoCard") m.closePopup(); }; }); });
    m.fitBounds(b, { padding: [24, 24], maxZoom: 14 }); setTimeout(() => m.invalidateSize(), 150);
  }
  async function loadStars(set) {
    if (!navigator.onLine || !SRV) return;
    if (!A.status) await refreshStatus();
    if (!A.status || !A.status.google) { redrawStarsOnly(set); return; }
    const need = set.items.filter(i => !A.stars[i.id]).map(i => ({ key: i.id, name: i.name_orig || i.name, lat: i.lat, lon: i.lon, gid: i.gid || null }));
    for (let i = 0; i < need.length; i += 12) {
      try {
        const r = await call("stars", { items: need.slice(i, i + 12) });
        if (r.off) break;
        let changed = false;
        for (const [k, v] of Object.entries(r)) { if (k.startsWith("_")) continue; A.stars[k] = v; const it = set.items.find(x => x.id === k); if (it && v.gid && it.gid !== v.gid) { it.gid = v.gid; changed = true; } } // nur die Google-Kennung (place_id) darf gespeichert werden
        if (changed) await ADB.put("sets", set);
        if (r._limit) { toast("Tageslimit für Google-Sterne erreicht"); break; }
      } catch (e) { break; }
    }
    redrawStarsOnly(set);
  }
  function redrawStarsOnly(set) { document.querySelectorAll("[data-sk]").forEach(el => { const it = set.items.find(x => x.id === el.dataset.sk); if (it) el.innerHTML = starHTML(it); }); if (A.sort === "stars") redrawSet(); }

  /* ---------- Suche starten ---------- */
  async function run(kind, setId, items, label) {
    if (A.busy) return;
    const set = setId && SETS.find(s => s.id === setId);
    const center = set ? set.center : A.center; if (!center) return toast("Zuerst einen Ort wählen");
    const body = { center, day: set ? set.day : A.day, radius: set ? set.radius : (kind === "spots" ? Math.min(A.radius, 25000) : A.radius), exclude: set ? set.items.map(i => i.id) : [], setId: set ? set.id : null, async: 1 };
    if (items) { body.items = items; body.center = { ...center, name: (label || "Gemerkte Orte bei") + " " + center.name }; }
    if (kind === "spots") { // Funktion 5 + 6: Fahrzeugmaße, Rhythmus (nach Freistehen → Campingplatz mit Dusche), Einkauf alle 2 Tage
      const f = fz(), rh = set && set.opt ? set.opt : rhythm(body.day || today());
      Object.assign(body, { fz: { laenge: +f.laenge || null, hoehe: +f.hoehe || null }, keinFrei: !!rh.keinFrei, brauchtDusche: !!rh.brauchtDusche, einkauf: !!rh.einkauf });
    }
    A.busy = true; setBusy();
    try {
      let j = await call(kind, body);
      if (j.confirm) {
        A.busy = false; setBusy();
        if (!confirm(`Diese Suche nutzt die KI mit Websuche.\n\nGeschätzte Kosten: ca. ${usd(j.est)}\nHeute schon ${j.n} von ${j.limit} KI-Anfragen.\n\nFortfahren?`)) return;
        A.busy = true; setBusy();
        j = await call(kind, { ...body, ok: 1 });
      }
      // Die Suche läuft am Heimserver als Auftrag; die App fragt nach, bis sie fertig ist (keine Zeitüberschreitung, keine doppelte Suche)
      if (j.job) {
        const id = j.job, t0 = Date.now(); let fails = 0;
        prog(kind, 0, "Suche wird gestartet …");
        for (;;) {
          await new Promise(r => setTimeout(r, 3000));
          if (Date.now() - t0 > 8 * 60e3) throw new Error("Die Suche dauert ungewöhnlich lange – schau später bei „Gespeicherte Vorschläge“ nach.");
          let s; try { s = await call("job?id=" + encodeURIComponent(id)); fails = 0; } catch (e) { if (++fails > 10) throw e; continue; }
          if (s.state === "running") { prog(kind, s.sek, s.schritt); continue; }
          if (s.error) throw new Error(s.error);
          j = s; break;
        }
      }
      await ADB.put("sets", { ...j.set, trip: S.trip.id }); await loadSets();
      progDone();
      if (j.cached) toast("Aus dem Zwischenspeicher – keine neuen Kosten");
      else if (set && !j.neu.length) toast("Keine weiteren Vorschläge gefunden");
      else toast(`✅ ${j.neu.length} ${kind === "sights" ? "Sehenswürdigkeiten" : "Plätze"} gefunden`, 4000);
      A.busy = false;
      if (set && A.sheetSet === set.id && $("#asSet")) { redrawSet(); loadStars(SETS.find(s => s.id === set.id)); }
      else openSet(j.set.id);
    } catch (e) { progDone(); toast(e.message, 6000); }
    progDone(); A.busy = false; setBusy();
  }
  // Gut sichtbare Fortschrittsanzeige: bleibt unten über der Menüleiste stehen, egal in welchem Reiter man ist
  // Einheitliche Fortschrittsanzeige für jede Suche: Kreis, Titel, Schritt, Balken, Sekunden (unten über der Menüleiste)
  function progShow(titel, schritt, sek, erwartet, dauerText) {
    let el = document.getElementById("asProg");
    if (!el) { el = document.createElement("div"); el.id = "asProg"; document.body.appendChild(el); }
    const s = sek || 0;
    el.innerHTML = `<span class="aspin"></span><div class="grow"><b>${esc(titel)}</b><div class="small">${esc(schritt || "wird gestartet …")}</div><div class="asbar"><i style="width:${Math.min(95, Math.round(s / (erwartet || 10) * 100))}%"></i></div><div class="small" style="opacity:.75">${s} Sekunden${dauerText ? " · " + esc(dauerText) : ""}</div></div>`;
    el.style.display = "flex";
  }
  function prog(kind, sek, schritt) {
    const werk = kind === "werk";
    progShow(`${werk ? "🔧 Werkstatt" : kind === "sights" ? "🏰 Sehenswürdigkeiten" : "🏕️ Übernachtung"} – Suche läuft`, schritt || "Suche wird gestartet …", sek, werk ? 60 : 120, werk ? "dauert meist unter einer Minute" : "dauert meist 1 bis 2 Minuten");
  }
  function progDone() { const el = document.getElementById("asProg"); if (el) el.style.display = "none"; }
  // für kurze Suchen: zeigt die Anzeige, solange fn läuft (Sekunden zählen mit); setStep ändert den Schritt
  async function withProg(titel, schritt, fn, erwartet = 10, dauerText = "dauert meist nur ein paar Sekunden") {
    const t0 = Date.now(); let st = schritt;
    const tick = () => progShow(titel, st, Math.round((Date.now() - t0) / 1000), erwartet, dauerText); tick();
    const timer = setInterval(tick, 1000);
    try { return await fn(s => { st = s; tick(); }); } finally { clearInterval(timer); progDone(); }
  }
  function setBusy() {
    const b = $("#asBusy"); if (b) b.innerHTML = A.busy ? `<div class="mut small" style="margin-top:8px">⏳ Suche läuft – das kann 1 bis 2 Minuten dauern …</div>` : "";
    document.querySelectorAll('[data-act="asRun"],[data-act="asMore"]').forEach(x => { x.disabled = A.busy || (x.dataset.act === "asRun" && !A.center); if (x.dataset.act === "asMore") x.textContent = A.busy ? "⏳ lädt …" : "＋ Weitere laden"; });
  }
  async function centerFrom(lat, lon, name, fallbackCc, noSave) {
    let cc = fallbackCc || "", full = "";
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10&accept-language=de`); const j = await r.json(), a = j.address || {};
      cc = (a.country_code || cc || "").toLowerCase();
      if (cc === "gb") { const st = (a.state || "").toLowerCase(); cc = /scotland|schottland/.test(st) ? "gb-sct" : /wales/.test(st) ? "gb-wls" : /england/.test(st) ? "gb-eng" : /northern ireland|nordirland/.test(st) ? "gb-nir" : "gb"; }
      full = [a.county || a.state_district, a.state, a.country].filter(Boolean).join(", ");
      if (!name) name = a.city || a.town || a.village || a.hamlet || a.municipality || a.county || "Standort";
    } catch (e) {}
    const c = { lat: +lat, lon: +lon, name: name || "Ort", cc, full, trip: S.trip.id };
    if (!noSave) LS.set("rt_as_center_" + S.trip.id, c);
    if (cc) { const k = "rt_as_ccs_" + S.trip.id, l = LS.get(k, []), c2 = cc.slice(0, 2).toUpperCase(); if (!l.includes(c2)) { l.push(c2); LS.set(k, l.slice(-8)); } }
    return c;
  }
  // Länder dieser Reise: schon gewählte Orte, Vorschläge, Abschnitte, Fährhäfen, Tagebuch-Einträge (+ aktueller Ort)
  function tripCountries() {
    const s = new Set(LS.get("rt_as_ccs_" + S.trip.id, [])), add = cc => { if (cc) s.add(String(cc).slice(0, 2).toUpperCase()); };
    for (const e of S.entries) if (e.pl) add(e.pl.cc);
    add(A.center && A.center.cc); add((LS.get("rt_as_center_" + S.trip.id, null) || {}).cc);
    for (const st of SETS) add(st.center && st.center.cc);
    for (const p of S.plan) { if (p.del) continue; if (p.k === "abschn") add(p.cc); if (p.hafen) add(p.hafen.cc); if (p.spot) add(p.spot.cc); }
    return [...s].filter(c => /^[A-Z]{2}$/.test(c));
  }
  // gemeinsame Trefferliste für alle Ortssuchen: Flagge je Treffer, Hinweis auf Reiseländer, Knopf für die weltweite Suche
  function placeListHTML(r, pickAct, allAct) {
    const rows = r.list.map((x, i) => { const cc = ((x.address && x.address.country_code) || "").toUpperCase(); return `<div class="it"><div class="grow"><b>${cc ? flag(cc) + " " : ""}${esc(x.name || x.display_name.split(",")[0])}</b><div class="mut small">${esc(x.display_name)}</div></div><button class="btn sm" data-act="${pickAct}" data-a="${i}">Wählen</button></div>`; }).join("") || '<div class="mut small">Nichts gefunden.</div>';
    return rows + (r.limited ? `<div class="row small" style="margin-top:6px"><span class="mut grow">Gesucht nur in den Reiseländern ${r.limited.map(c => flag(c)).join(" ")}</span><button class="chip" data-act="${allAct}">🌍 Auch in anderen Ländern</button></div>`
      : r.fallback ? `<div class="mut small" style="margin-top:6px">In den Reiseländern ${tripCountries().map(c => flag(c)).join(" ")} nichts gefunden – das sind Treffer aus aller Welt.</div>` : "");
  }
  async function searchPlaces(q, all) {
    if (!SETS.length) await loadSets(); // für die Reiseländer
    const base = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&addressdetails=1&accept-language=de&q=${encodeURIComponent(q)}`;
    const ccs = tripCountries();
    if (!all && ccs.length) {
      const l = await (await fetch(base + "&countrycodes=" + ccs.join(",").toLowerCase())).json();
      if (l.length) return { list: l, limited: ccs };
      return { list: await (await fetch(base)).json(), fallback: true };
    }
    return { list: await (await fetch(base)).json() };
  }

  /* ---------- Merken, zuweisen, auswählen ---------- */
  const itemOf = (setId, id) => { const s = SETS.find(x => x.id === setId); return s && s.items.find(i => i.id === id); };
  async function merk(setId, id, d) {
    const it = itemOf(setId, id); if (!it) return;
    const ex = inPlan(id).find(p => p.k === "ort") || (String(id).startsWith("merk:") ? S.plan.find(p => p.id === String(id).slice(5) && !p.del) : null);
    if (ex && String(id).startsWith("merk:") && !ex.aid) { ex.aid = it.id; ex.url = it.offiziell || ex.url || null; if (it.kurz && !(ex.note || "").includes(it.kurz)) ex.note = [ex.note, it.kurz].filter(Boolean).join(" – ").slice(0, 400); }
    if (ex) { ex.d = d || ex.d || null; await put("plan", ex); }
    else await addPlan({ k: "ort", ti: it.name, note: [KAT[it.kat] ? KAT[it.kat][1] : "", it.kurz || ""].filter(Boolean).join(" – ").slice(0, 300), lat: it.lat, lon: it.lon, d: d || null, t: Date.now(), src: "assist", aid: it.id, url: it.offiziell || null });
    toast(d ? `📅 Für ${fmtShort(d)} eingeplant` : "⭐ Gemerkt – steht jetzt bei Planen → Orte");
    redrawSet();
  }
  function pickSheet(setId, id) {
    const it = itemOf(setId, id), set = SETS.find(s => s.id === setId); if (!it) return;
    openSheet("✅ Platz auswählen", `<div class="card"><h3>${esc(it.name)}</h3>
      <label>Ankunftstag</label><select id="asPD">${dayOptions(set.day || A.day || defaultDay(), true)}</select>
      <label>Nächte</label><input id="asPN" type="number" min="1" max="30" value="1" inputmode="numeric">
      <button class="btn big" style="margin-top:14px" data-act="asPickGo" data-a="${setId}" data-b="${esc(id)}">✅ In „Buchung“ übernehmen</button>
      <div class="mut small" style="margin-top:8px">Der Platz landet bei Planen → Buchung. Danach kannst du den Buchungstext erstellen – abschicken tust du ihn selbst.</div></div>`);
  }
  async function pickGo(setId, id) {
    const it = itemOf(setId, id); if (!it) return;
    const d = $("#asPD").value, n = Math.max(1, Math.min(30, +$("#asPN").value || 1));
    if (!belegtOk(d, n)) return;
    const note = [it.preis && it.preis.wert ? "Preis: " + it.preis.wert : "", it.rezeption && it.rezeption.wert ? "Rezeption: " + it.rezeption.wert : "", n > 1 ? n + " Nächte" : ""].filter(Boolean).join(" · ");
    const spot = { ...it }; delete spot.gid; if (!spot.cc) { const st = SETS.find(s => s.id === setId); spot.cc = st && st.center ? st.center.cc : ""; }
    const p = await addPlan({ k: "buch", ti: "🏕️ " + it.name, d, note, t: Date.now(), src: "assist", aid: it.id, nights: n, spot });
    toast("✅ Übernommen – jetzt den Buchungstext erstellen");
    textSheet(p.id);
  }

  /* ---------- Funktion 3: Buchungstext ---------- */
  function textSheet(planId, tab) {
    const p = S.plan.find(x => x.id === planId); if (!p || !p.spot) return;
    if (p.spot.art === "frei") return openSheet("✉️ Buchungstext", `<div class="card"><h3>${esc(p.spot.name)}</h3><div class="small">🌄 Für einen Freisteh-Platz gibt es keinen Buchungstext – dort wird nicht gebucht. Bitte vor Ort die Schilder und die Regeln in deiner Freisteh-Tabelle beachten (Mehr → Reiseassistent → Freisteh-Regeln).</div></div>`);
    const f = fz(), bt = p.bt, s = p.spot;
    const est = A.arr[p.d] && A.arr[p.d].at != null ? hm(A.arr[p.d].at) : "";
    const variant = (k, title) => { const x = bt && bt[k]; if (!x) return "";
      const em = s.email && s.email.wert, tel = s.telefon && s.telefon.wert, intl = tel && /^(\+|00)/.test(tel.replace(/\s/g, "")) ? tel.replace(/[^\d+]/g, "").replace(/^\+/, "").replace(/^00/, "") : null;
      return `<div class="card"><h3>${title}</h3><div class="mut small">Betreff</div><div><b>${esc(x.betreff)}</b></div>
        <textarea class="astext" id="asT_${k}">${esc(x.text)}</textarea>
        <details><summary class="small">Auf Deutsch (zum Verstehen)</summary><div class="small" style="white-space:pre-line;margin-top:6px">${esc(x.deutsch)}</div></details>
        <div class="row" style="margin-top:10px"><button class="btn sm" data-act="asCopy" data-a="${k}">📋 Kopieren</button>
        ${em ? `<a class="btn sm sec" href="${esc(mailLink(em, x.betreff, x.text))}"${HANDY ? "" : ' target="_blank" rel="noopener"'} data-asmail="${k}" data-asplan="${p.id}">✉️ E-Mail</a>` : ""}
        ${intl ? `<a class="btn sm sec" href="https://wa.me/${intl}?text=${encodeURIComponent(x.text)}" target="_blank" rel="noopener" data-aswa="${k}">💬 WhatsApp</a>` : ""}
        ${tel ? `<a class="btn sm sec" href="sms:${esc(tel.replace(/[^\d+]/g, ""))}?body=${encodeURIComponent(x.text)}" data-assms="${k}">📱 SMS</a>` : ""}</div>
        ${!em && !tel ? `<div class="mut small" style="margin-top:6px">Keine E-Mail oder Telefonnummer gefunden – Text kopieren und über die Webseite schicken.</div>` : ""}</div>`; };
    openSheet("✉️ Buchungstext", `<div class="card"><h3>${esc(s.name)}</h3>
      <div class="mut small">Sprache: ${{ en: "Englisch", de: "Deutsch", fr: "Französisch", it: "Italienisch", es: "Spanisch", nl: "Niederländisch" }[s.sprache] || s.sprache || "Landessprache"} · Vorlaufzeit: ${s.vorlauf && s.vorlauf.wert ? esc(s.vorlauf.wert) : "unbekannt"} · Rezeption bis: ${s.rezeption_bis || "unbekannt"}</div>
      <div class="row" style="margin-top:8px"><div class="grow"><label style="margin:0 0 4px">Ankunftstag</label><select id="asTD">${dayOptions(p.d, true, p.id)}</select></div><div><label style="margin:0 0 4px">Nächte</label><input id="asTN" type="number" min="1" max="30" value="${p.nights || 1}" style="width:80px"></div></div>
      <div class="row"><div class="grow"><label style="margin:8px 0 4px">Ankunft ca.</label><input id="asTU" type="time" style="width:150px;min-height:46px" value="${esc((bt && bt.uhrzeit) || est || "")}"></div><div><label style="margin:8px 0 4px">Personen</label><input id="asTP" type="number" min="1" max="9" value="${f.personen}" style="width:80px"></div></div>
      <div class="mut small" style="margin-top:6px">Fahrzeug: ${esc(f.art)}${f.laenge ? ", " + m2(f.laenge) + " m lang" : ""}${f.hoehe ? ", " + m2(f.hoehe) + " m hoch" : ""}${f.kennzeichen ? ", " + esc(f.kennzeichen) : ""} – ändern unter Mehr → Reiseassistent → Fahrzeugprofil.</div>
      <button class="btn big" style="margin-top:12px" data-act="asTextGo" data-a="${p.id}">✍️ ${bt && !bt.vorlage ? "Neu erstellen" : "Text erstellen"} (KI, Landessprache)</button>
      <div class="row" style="margin-top:8px"><button class="btn sec grow" data-act="asTextDe" data-a="${p.id}">📝 Standardtext Deutsch</button><button class="btn sec grow" data-act="asTextEn" data-a="${p.id}">📝 Standardtext Englisch</button></div>
      <div class="mut small" style="margin-top:4px">Standardtext: fester Text mit deinen Angaben – sofort, kostenlos, auch ohne Netz.</div>
      <div class="mut small" style="margin-top:6px">Die App schickt nichts selbst ab. Du kopierst den Text oder öffnest E-Mail/WhatsApp/SMS und sendest ihn selbst.</div></div>
      ${mailZeile(p.id)}
      ${tab === "spaet" ? variant("spaet", "🌙 Späte Ankunft") + variant("normal", "Normale Anfrage") : variant("normal", "Normale Anfrage") + variant("spaet", "🌙 Späte Ankunft")}
      ${bt && bt.ausnahme ? `<div class="card note small">⚠️ Die Vorlaufzeit ist länger als die Zeit bis zur Ankunft – der Text fragt deshalb ausdrücklich nach einer Ausnahme.</div>` : ""}`);
  }
  // E-Mail öffnen: am Handy die Mail-App (mailto), am PC Gmail im Browser (dort gibt es meist kein Mailprogramm für mailto)
  const HANDY = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const mailLink = (to, s, b) => HANDY ? `mailto:${to}?subject=${encodeURIComponent(s || "")}&body=${encodeURIComponent(b || "")}` : `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(s || "")}&body=${encodeURIComponent(b || "")}`;
  /* ---------- Antworten der Plätze (Heimserver liest nur Mails dieser Plätze; senden tust du selbst) ---------- */
  const MKEY = () => "rt_as_mails_" + S.trip.id;
  const mailsLS = () => LS.get(MKEY(), { anfragen: [], mail: null });
  const watchFor = planId => mailsLS().anfragen.find(w => w.plan === planId);
  const FREI_TXT = { ja: "✅ Platz frei", nein: "❌ kein Platz frei", teilweise: "◐ teilweise frei", unklar: "❔ noch unklar" };
  function mailSet(r) { if (r && r.anfragen) LS.set(MKEY(), { anfragen: r.anfragen, mail: r.mail, at: Date.now() }); return r; }
  async function mailsLaden() { try { return mailSet(await call("mails")); } catch (e) { return mailsLS(); } }
  function wStatus(w) {
    if (w.status === "erledigt") return "✅ erledigt";
    if (w.status === "antwort") { const l = (w.mails || [])[w.mails.length - 1], k = l && l.ki; return `📩 Antwort da${k && k.frei ? " · " + FREI_TXT[k.frei] : ""}`; }
    if (w.erinnert) return `⏰ keine Antwort seit ${fmtDT(w.at)} – nachfragen? (wird am ${fmtShort(ymd(w.erinnert + 5 * 864e5))} ohne Antwort entfernt)`;
    return `⏳ wartet auf Antwort seit ${fmtDT(w.at)}${w.addr ? "" : " (keine Adresse – Antwort über „Teilen“)"}`;
  }
  // Nachfrage-Mail ohne KI: feste, höfliche Vorlage in der Sprache der Anfrage (sonst Englisch), mit der ursprünglichen Anfrage darunter
  const NACHFRAGE = {
    de: { b: "Erinnerung: ", n: n => n > 1 ? `für ${n} Nächte` : "für eine Nacht", t: (d, n, s, nm, txt) => `Guten Tag,\n\nvor einigen Tagen haben wir bei Ihnen wegen eines Stellplatzes angefragt (unsere Nachricht steht unten). Leider haben wir noch keine Antwort erhalten – vielleicht ist die Mail untergegangen.\n\nKönnten Sie uns bitte kurz mitteilen, ob ab ${d} ${n} noch ein Platz frei ist?\n\nVielen Dank und freundliche Grüße\n${nm}\n\n--- Unsere Anfrage vom ${s} ---\n${txt}` },
    en: { b: "Reminder: ", n: n => n > 1 ? `for ${n} nights` : "for one night", t: (d, n, s, nm, txt) => `Dear Sir or Madam,\n\na few days ago we sent you an enquiry about a pitch (our message is below). Unfortunately we have not received a reply yet – perhaps the email got lost.\n\nCould you please let us know whether a pitch is still available from ${d} ${n}?\n\nMany thanks and kind regards\n${nm}\n\n--- Our enquiry of ${s} ---\n${txt}` },
    fr: { b: "Rappel : ", n: n => n > 1 ? `pour ${n} nuits` : "pour une nuit", t: (d, n, s, nm, txt) => `Bonjour,\n\nil y a quelques jours, nous vous avons envoyé une demande pour un emplacement (notre message figure ci-dessous). Nous n'avons malheureusement pas encore reçu de réponse – peut-être que le message s'est perdu.\n\nPourriez-vous nous indiquer s'il reste un emplacement libre à partir du ${d} ${n} ?\n\nMerci beaucoup et cordialement\n${nm}\n\n--- Notre demande du ${s} ---\n${txt}` },
    it: { b: "Promemoria: ", n: n => n > 1 ? `per ${n} notti` : "per una notte", t: (d, n, s, nm, txt) => `Buongiorno,\n\nalcuni giorni fa vi abbiamo inviato una richiesta per una piazzola (il nostro messaggio è qui sotto). Purtroppo non abbiamo ancora ricevuto risposta – forse l'e-mail è andata persa.\n\nPotreste gentilmente farci sapere se c'è ancora una piazzola libera dal ${d} ${n}?\n\nGrazie mille e cordiali saluti\n${nm}\n\n--- La nostra richiesta del ${s} ---\n${txt}` },
    es: { b: "Recordatorio: ", n: n => n > 1 ? `para ${n} noches` : "para una noche", t: (d, n, s, nm, txt) => `Buenos días:\n\nhace unos días les enviamos una consulta sobre una parcela (nuestro mensaje está abajo). Lamentablemente todavía no hemos recibido respuesta; quizás el correo se haya perdido.\n\n¿Podrían indicarnos si aún queda una parcela libre a partir del ${d} ${n}?\n\nMuchas gracias y un cordial saludo\n${nm}\n\n--- Nuestra consulta del ${s} ---\n${txt}` },
    nl: { b: "Herinnering: ", n: n => n > 1 ? `voor ${n} nachten` : "voor één nacht", t: (d, n, s, nm, txt) => `Goedendag,\n\nenkele dagen geleden hebben wij u een aanvraag voor een standplaats gestuurd (ons bericht staat hieronder). Helaas hebben wij nog geen antwoord ontvangen – misschien is de mail verloren gegaan.\n\nKunt u ons laten weten of er vanaf ${d} ${n} nog een plaats vrij is?\n\nHartelijk dank en vriendelijke groet\n${nm}\n\n--- Onze aanvraag van ${s} ---\n${txt}` },
  };
  function nachfrage(w) {
    const l = NACHFRAGE[w.sprache] ? w.sprache : (w.sprache === "de" ? "de" : "en"), T = NACHFRAGE[l], f = fz(), loc = { de: "de-AT", en: "en-GB", fr: "fr-FR", it: "it-IT", es: "es-ES", nl: "nl-NL" }[l];
    const d = w.ankunft ? dayDate(w.ankunft).toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "", s = new Date(w.at).toLocaleDateString(loc);
    const nm = (w.namen || f.namen || (me && me.name) || "").trim();
    return { betreff: T.b + (w.betreff || ""), text: T.t(d, T.n(w.nights || 1), s, nm, w.text || ""), sprache: l };
  }
  function mailZeile(planId) {
    const w = watchFor(planId); if (!w) return "";
    return `<div class="card note"><div class="row"><div class="grow small"><b>${wStatus(w)}</b></div><button class="btn sm" data-act="asMail" data-a="${w.id}">📬 Ansehen</button></div></div>`;
  }
  async function mailWatch(planId, k) {
    const p = S.plan.find(x => x.id === planId); if (!p || !p.bt || !p.bt[k] || !p.spot) return;
    const f = fz(), s = p.spot, x = p.bt[k];
    try {
      const r = mailSet(await call("mailwatch", { plan: p.id, platz: s.name, addr: s.email && s.email.wert, betreff: x.betreff, text: x.text, sprache: p.bt.sprache, ankunft: p.d, nights: p.nights, uhrzeit: p.bt.uhrzeit, personen: f.personen, namen: f.namen, au: me && me.id, an: me && me.name }));
      toast(r.mail && r.mail.on ? "📬 Der Heimserver schaut alle 10 Minuten nach der Antwort und meldet sich." : "📬 Anfrage gemerkt. Das Postfach ist am Heimserver noch nicht eingerichtet – die Antwort kannst du über „Teilen“ übernehmen.", 6000);
    } catch (e) {}
  }
  async function mailOpen(id) { S.tab = "plan"; S.planSeg = "buch"; render(); await mailsLaden(); mailSheet(id); }
  function mailSheet(id) {
    const w = mailsLS().anfragen.find(x => x.id === id); if (!w) return toast("Diese Anfrage gibt es nicht mehr");
    const ms = (w.mails || []).slice().reverse();
    const mailHTML = m => { const k = m.ki;
      return `<div class="card"><div class="mut small">${m.quelle === "geteilt" ? "📋 von Hand übernommen" : "📩 aus dem Postfach"} · ${esc(m.from || "")} · ${fmtDT(m.date || m.at)}</div>
        ${m.subject ? `<div><b>${esc(m.subject)}</b></div>` : ""}
        ${k ? `<div style="margin-top:8px"><b>${FREI_TXT[k.frei] || ""}</b>${k.kurz ? ` – ${esc(k.kurz)}` : ""}</div>
          ${k.fakten.length ? `<ul class="small" style="margin:6px 0 0 18px;padding:0">${k.fakten.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
          ${k.fragen.length ? `<div class="small" style="margin-top:6px"><b>Der Platz fragt:</b></div><ul class="small" style="margin:2px 0 0 18px;padding:0">${k.fragen.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
          <details ${k.sprache === "de" ? "" : "open"} style="margin-top:8px"><summary class="small">🇩🇪 Auf Deutsch</summary><div class="small" style="white-space:pre-line;margin-top:6px">${esc(k.deutsch)}</div></details>` : ""}
        <details style="margin-top:6px" ${k ? "" : "open"}><summary class="small">Original</summary><div class="small" style="white-space:pre-line;margin-top:6px">${esc(m.neu)}</div>${m.alt ? `<details><summary class="small mut">zitierter Verlauf</summary><div class="small mut" style="white-space:pre-line">${esc(m.alt)}</div></details>` : ""}</details>
        ${k ? `<div class="mut small" style="margin-top:6px">Übersetzung &amp; Stichpunkte: KI (Haiku) am ${fmtDT(k.at)} – im Zweifel gilt das Original.</div>`
          : `${m.kiFehler ? `<div class="small note" style="margin-top:6px">⚠️ ${esc(m.kiFehler)}</div>` : ""}<button class="btn" style="margin-top:8px" data-act="asMailKi" data-a="${w.id}" data-b="${m.i}">🤖 Übersetzen &amp; Antwort vorschlagen (ca. ${usd((A.status && A.status.est && A.status.est.mail) || 0.004)})</button>`}
      </div>
      ${k ? k.antworten.map((a, j) => `<div class="card"><h3>✍️ ${esc(a.titel)}</h3><div class="mut small">Betreff</div><input id="asMS_${m.i}_${j}" value="${esc(a.betreff)}">
        <textarea class="astext" id="asMT_${m.i}_${j}">${esc(a.text)}</textarea>
        <details><summary class="small">Auf Deutsch (zum Verstehen)</summary><div class="small" style="white-space:pre-line;margin-top:6px">${esc(a.deutsch)}</div></details>
        ${/\[[^\]]+\]/.test(a.text) ? `<div class="small note" style="margin-top:6px">✏️ Bitte die Lücken in [eckigen Klammern] selbst ausfüllen.</div>` : ""}
        <div class="row" style="margin-top:10px"><button class="btn sm" data-act="asMailCopy" data-a="${m.i}_${j}">📋 Kopieren</button>${m.addr || w.addr ? `<button class="btn sm sec" data-act="asMailSend" data-a="${m.i}_${j}" data-b="${esc(m.addr || w.addr)}">✉️ ${HANDY ? "Im Mailprogramm öffnen" : "In Gmail öffnen"}</button>` : ""}</div></div>`).join("") : ""}`; };
    openSheet("📬 " + w.platz, `<div class="card"><div><b>${wStatus(w)}</b></div>
      <div class="mut small">${w.addr ? "Adresse: " + esc(w.addr) + " · " : ""}${w.ankunft ? fmtShort(w.ankunft) + (w.nights > 1 ? `, ${w.nights} Nächte` : "") : ""}</div>
      ${w.text ? `<details style="margin-top:6px"><summary class="small">Unsere Anfrage</summary><div class="small" style="white-space:pre-line;margin-top:6px"><b>${esc(w.betreff || "")}</b>\n${esc(w.text)}</div></details>` : ""}
      <div class="row" style="margin-top:10px;flex-wrap:wrap;gap:6px">${w.status !== "erledigt" && w.addr ? `<button class="btn sm sec" data-act="asMailCheck" data-a="${w.id}">🔄 Jetzt nachsehen</button>` : ""}
        <button class="btn sm sec" data-act="asMailPaste" data-a="${w.id}">📋 Antwort einfügen</button>
        ${w.status === "erledigt" ? `<button class="btn sm sec" data-act="asMailSt" data-a="${w.id}" data-b="wartet">↩️ Wieder beobachten</button>` : `<button class="btn sm sec" data-act="asMailSt" data-a="${w.id}" data-b="erledigt">✅ Erledigt</button>`}
        <button class="btn sm sec" data-act="asMailWeg" data-a="${w.id}">🗑️ Entfernen</button></div>
      <div class="mut small" style="margin-top:8px">Die App schickt nichts selbst ab – du kopierst die Antwort oder öffnest sie im Mailprogramm und sendest selbst.</div></div>
      ${w.status === "wartet" && w.erinnert && w.addr ? (() => { const nf = nachfrage(w); return `<div class="card"><h3>📨 Freundlich nachfragen</h3><div class="mut small">Seit 5 Tagen keine Antwort. Fertige Nachfrage in der Sprache deiner Anfrage – bei Bedarf anpassen, dann selbst senden. Kommt bis ${fmtShort(ymd(w.erinnert + 5 * 864e5))} wieder nichts, bekommst du Bescheid und die Anfrage verschwindet aus der Liste.</div>
        <div class="mut small" style="margin-top:8px">Betreff</div><input id="asMS_nf_0" value="${esc(nf.betreff)}"><textarea class="astext" id="asMT_nf_0">${esc(nf.text)}</textarea>
        <div class="row" style="margin-top:10px"><button class="btn sm" data-act="asMailCopy" data-a="nf_0">📋 Kopieren</button><button class="btn sm sec" data-act="asMailSend" data-a="nf_0" data-b="${esc(w.addr)}">✉️ ${HANDY ? "Im Mailprogramm öffnen" : "In Gmail öffnen"}</button></div></div>`; })() : ""}
      ${ms.map(mailHTML).join("") || `<div class="card mut small">Noch keine Antwort.${mailsLS().mail && mailsLS().mail.on ? " Der Heimserver schaut alle 10 Minuten nach. Kommt 5 Tage nichts, erinnert dich die App mit einer fertigen Nachfrage; kommt danach weitere 5 Tage nichts, bekommst du Bescheid und die Anfrage wird aus der Liste entfernt." : " Kommt die Antwort, in Gmail auf „Teilen“ → Reisetagebuch tippen oder oben „Antwort einfügen“."}</div>`}`);
  }
  // Antwort von Hand: aus „Teilen“ oder eingefügt
  function mailPasteSheet(text, wid) {
    const ws = mailsLS().anfragen, buch = S.plan.filter(p => p.k === "buch" && p.spot && !p.del).sort((a, b) => (a.d || "").localeCompare(b.d || ""));
    A._mp = { text: text || "" };
    openSheet("📩 Antwort übernehmen", `<div class="card"><div class="mut small">Die KI übersetzt die Antwort und schlägt eine Antwort in der Landessprache vor. Gesendet wird nichts.</div>
      <label>Von welchem Platz?</label><select id="asMpW">${wid ? "" : `<option value="">– bitte wählen –</option>`}${ws.filter(w => !wid || w.id === wid).map(w => `<option value="w:${w.id}" ${w.addr && String(text || "").toLowerCase().includes(w.addr.split("@")[1]) ? "selected" : ""}>${esc(w.platz)}${w.ankunft ? " · " + fmtShort(w.ankunft) : ""}</option>`).join("")}${wid ? "" : buch.filter(p => !ws.some(w => w.plan === p.id)).map(p => `<option value="p:${p.id}">${esc(p.spot.name || p.ti)}${p.d ? " · " + fmtShort(p.d) : ""}</option>`).join("")}</select>
      <label>Text der Antwort</label><textarea class="astext" id="asMpT" placeholder="Hier die Mail des Platzes einfügen">${esc(text || "")}</textarea>
      <div class="row" style="margin-top:6px"><button class="btn sm sec" data-act="asMpPaste">📋 Aus Zwischenablage</button></div>
      <button class="btn big" style="margin-top:12px" data-act="asMpGo">🤖 Übersetzen &amp; Antwort vorschlagen</button></div>`);
  }
  async function mailPasteGo() {
    const v = $("#asMpW").value, text = $("#asMpT").value.trim(); if (!v) return toast("Bitte den Platz wählen"); if (text.length < 10) return toast("Bitte den Text der Antwort einfügen");
    const b = { text, au: me && me.id, an: me && me.name };
    if (v.startsWith("w:")) b.id = v.slice(2); else { const p = S.plan.find(x => x.id === v.slice(2)); if (!p) return; Object.assign(b, { plan: p.id, platz: p.spot.name || p.ti, ankunft: p.d, nights: p.nights }); }
    try { const r = mailSet(await withProg("📩 Antwort", "Die KI übersetzt und schreibt Antwortvorschläge …", () => call("mailtext", b), 10, "dauert meist 5 bis 15 Sekunden")); mailSheet(r.id); }
    catch (e) { toast(e.message, 6000); }
  }
  function mailBoxHTML() { return SRV ? `<div class="card" id="asMailBox"><h3>📬 Anfragen &amp; Antworten</h3><div class="mut small">lädt …</div></div>` : ""; }
  async function mountMailBox() {
    const el = document.getElementById("asMailBox"); if (!el) return;
    const draw = r => { const e = document.getElementById("asMailBox"); if (!e) return; const l = (r && r.anfragen) || [], m = r && r.mail;
      e.innerHTML = `<h3>📬 Anfragen &amp; Antworten</h3>${l.map(w => `<div class="it"><div class="grow"><b>${esc(w.platz)}</b><div class="small">${wStatus(w)}</div></div><button class="btn sm ${w.status === "antwort" ? "" : "sec"}" data-act="asMail" data-a="${w.id}">Öffnen</button></div>`).join("") || `<div class="mut small">Noch keine Anfrage. Schick beim Buchungstext eine E-Mail über den Knopf „✉️ E-Mail“ – dann wartet die App auf die Antwort.</div>`}
        <div class="mut small" style="margin-top:8px">${m && m.on ? (m.ok === false ? "⚠️ Postfach: " + esc(m.fehler || "Fehler") : "Der Heimserver schaut alle 10 Minuten im Postfach nach – nur nach Mails dieser Plätze.") : "Postfach am Heimserver nicht eingerichtet: Antwort in Gmail über „Teilen“ → Reisetagebuch übernehmen."}</div>
        <button class="btn sm sec" style="margin-top:6px" data-act="asMailPaste">📋 Antwort von Hand einfügen</button>`; };
    draw(mailsLS()); draw(await mailsLaden());
  }
  const mailVal = a => { const [i, j] = String(a).split("_"); return { s: ($("#asMS_" + i + "_" + j) || {}).value || "", t: ($("#asMT_" + i + "_" + j) || {}).value || "" }; };
  document.addEventListener("click", ev => { const a = ev.target.closest && ev.target.closest("[data-asmail][data-asplan]"); if (a) mailWatch(a.dataset.asplan, a.dataset.asmail); });

  async function textGo(planId) {
    const p = S.plan.find(x => x.id === planId); if (!p) return;
    const f = fz(); const d = $("#asTD").value, n = +$("#asTN").value || 1, u = $("#asTU").value, pers = +$("#asTP").value || f.personen;
    const btn = document.querySelector('[data-act="asTextGo"]'); if (btn) { btn.disabled = true; btn.textContent = "⏳ Text wird geschrieben …"; }
    try {
      const r = await withProg("✉️ Buchungstext", "Die KI schreibt den Text (Landessprache + Deutsch) …", () => call("text", { spot: p.spot, ankunft: d, naechte: n, uhrzeit: u, personen: pers, namen: pers === 1 && me && me.name ? [me.name, (String(f.namen || "").trim().split(/\s+/).pop() || "")].filter((x, i, a) => x && (i === 0 || !a[0].includes(x))).join(" ") : f.namen, strom: f.strom !== "nein", fahrzeug: { art: f.art, laenge: f.laenge ? Math.round(+f.laenge * 100) / 100 : null, hoehe: f.hoehe ? Math.round(+f.hoehe * 100) / 100 : null, kennzeichen: f.kennzeichen } }), 15, "dauert meist 5 bis 15 Sekunden");
      p.d = d; p.nights = n; p.bt = { normal: r.normal, spaet: r.spaet, sprache: r.sprache, ausnahme: r.ausnahme, at: Date.now(), uhrzeit: u };
      await put("plan", p);
      if (r.cached) toast("Aus dem Zwischenspeicher – keine neuen Kosten");
      textSheet(p.id);
    } catch (e) { toast(e.message, 6000); if (btn) { btn.disabled = false; btn.textContent = "✍️ Text erstellen (KI)"; } }
  }

  // Standardtext ohne KI (sofort, kostenlos, auch offline): Deutsch oder Englisch, nur mit deinen Angaben gefüllt
  async function textVorlage(planId, lang) {
    const p = S.plan.find(x => x.id === planId); if (!p) return;
    const f = fz(), d = $("#asTD").value, n = Math.max(1, +$("#asTN").value || 1), u = $("#asTU").value, pers = Math.max(1, +$("#asTP").value || +f.personen || 2), allein = pers === 1;
    const sur = String(f.namen || "").trim().split(/\s+/).pop() || "", namen = allein && me && me.name ? [me.name, sur].filter((x, i, a) => x && (i === 0 || !a[0].includes(x))).join(" ") : (f.namen || (me && me.name) || "");
    const strom = f.strom !== "nein", dt = dayDate(d), m = x => x ? String(Math.round(+x * 100) / 100).replace(".", lang === "de" ? "," : ".") : "";
    const datum = lang === "de" ? dt.toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : dt.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const fzg = lang === "de" ? [`einem ${f.art || "Campervan"}`, f.laenge && `${m(f.laenge)} m lang`, f.hoehe && `${m(f.hoehe)} m hoch`, f.kennzeichen && `Kennzeichen ${f.kennzeichen}`].filter(Boolean).join(", ")
      : [`a ${f.art || "campervan"}`, f.laenge && `${m(f.laenge)} m long`, f.hoehe && `${m(f.hoehe)} m high`, f.kennzeichen && `registration ${f.kennzeichen}`].filter(Boolean).join(", ");
    const T = lang === "de" ? {
      betreff: `Anfrage Stellplatz ${dt.toLocaleDateString("de-AT")}${n > 1 ? ` (${n} Nächte)` : ""}`,
      anrede: "Guten Tag,", gruss: "Mit freundlichen Grüßen",
      satz: allein ? `ich möchte gerne anfragen, ob für ${datum} ${n > 1 ? `für ${n} Nächte` : "für eine Nacht"} ein Stellplatz frei ist. Ich reise allein mit ${fzg}.` : `wir möchten gerne anfragen, ob für ${datum} ${n > 1 ? `für ${n} Nächte` : "für eine Nacht"} ein Stellplatz frei ist. Wir sind ${pers} Personen mit ${fzg}.`,
      strom: strom ? (allein ? " Ich hätte gerne einen Platz mit Stromanschluss." : " Wir hätten gerne einen Platz mit Stromanschluss.") : "",
      zeit: u ? (allein ? ` Ich komme voraussichtlich gegen ${u} Uhr an.` : ` Wir kommen voraussichtlich gegen ${u} Uhr an.`) : "",
      frage: allein ? "Könnten Sie mir bitte mitteilen, ob ein Platz frei ist und wie ich buchen kann?" : "Könnten Sie uns bitte mitteilen, ob ein Platz frei ist und wie wir buchen können?",
      spaet: allein ? "Da ich erst spät am Abend ankomme: Gibt es einen Self-Check-in oder eine Möglichkeit für eine späte Anreise?" : "Da wir erst spät am Abend ankommen: Gibt es einen Self-Check-in oder eine Möglichkeit für eine späte Anreise?",
      danke: allein ? "Vielen Dank, ich freue mich auf Ihre Antwort." : "Vielen Dank, wir freuen uns auf Ihre Antwort." }
    : {
      betreff: `Pitch enquiry ${dt.toLocaleDateString("en-GB")}${n > 1 ? ` (${n} nights)` : ""}`,
      anrede: "Dear Sir or Madam,", gruss: "Kind regards",
      satz: allein ? `I would like to enquire whether you have a pitch available on ${datum} for ${n > 1 ? `${n} nights` : "one night"}. I am travelling alone in ${fzg}.` : `We would like to enquire whether you have a pitch available on ${datum} for ${n > 1 ? `${n} nights` : "one night"}. We are ${pers} people travelling in ${fzg}.`,
      strom: strom ? (allein ? " I would like a pitch with electric hook-up." : " We would like a pitch with electric hook-up.") : "",
      zeit: u ? (allein ? ` I expect to arrive at around ${u}.` : ` We expect to arrive at around ${u}.`) : "",
      frage: allein ? "Could you please let me know whether a pitch is available and how I can book?" : "Could you please let us know whether a pitch is available and how we can book?",
      spaet: allein ? "As I will arrive late in the evening: is self check-in or a late arrival possible?" : "As we will arrive late in the evening: is self check-in or a late arrival possible?",
      danke: allein ? "Thank you very much, I look forward to hearing from you." : "Thank you very much, we look forward to hearing from you." };
    // Wohnmobilstellplatz: meist von der Gemeinde verwaltet, wechselnde Ansprechpartner → genau sagen, um welchen Platz es geht und was wir wissen wollen
    if (p.spot.art === "stellplatz") {
      const ort = (p.spot.osm && (p.spot.osm["addr:city"] || p.spot.osm["addr:place"])) || "", adr = p.spot.adresse || "";
      const platz = `„${p.spot.name}“${adr ? ` (${adr})` : ort && !p.spot.name.toLowerCase().includes(ort.toLowerCase()) ? ` in ${ort}` : ""}`;
      if (lang === "de") Object.assign(T, {
        betreff: `Anfrage Wohnmobilstellplatz ${p.spot.name}${ort && !p.spot.name.includes(ort) ? ", " + ort : ""} – ${dt.toLocaleDateString("de-AT")}`,
        satz: `${allein ? "ich wende mich" : "wir wenden uns"} an Sie wegen des Wohnmobilstellplatzes ${platz}. ${allein ? "Ich möchte" : "Wir möchten"} dort am ${datum} ${n > 1 ? `für ${n} Nächte` : "eine Nacht"} mit ${allein ? "meinem" : "unserem"} Wohnmobil übernachten (${allein ? "1 Person" : pers + " Personen"}, ${fzg.replace(/^einem /, "")}).`,
        frage: `${allein ? "Könnten Sie mir" : "Könnten Sie uns"} bitte kurz mitteilen:\n– ob man einen Platz vorab reservieren kann oder ob die Plätze bei Ankunft frei vergeben werden,\n– wie und wo die Gebühr bezahlt wird (z. B. Automat, App oder vor Ort)?`, strom: "" });
      else Object.assign(T, {
        betreff: `Enquiry motorhome parking area ${p.spot.name}${ort && !p.spot.name.includes(ort) ? ", " + ort : ""} – ${dt.toLocaleDateString("en-GB")}`,
        satz: `I am writing to you about the motorhome parking area (aire) ${platz}. ${allein ? "I would" : "We would"} like to stay there overnight on ${datum} for ${n > 1 ? `${n} nights` : "one night"} with ${allein ? "my" : "our"} motorhome (${allein ? "1 person" : pers + " people"}, ${fzg.replace(/^a /, "")}).`,
        frage: `Could you please let ${allein ? "me" : "us"} know:\n– whether a pitch can be reserved in advance or whether pitches are allocated on arrival,\n– how and where the fee is paid (e.g. machine, app or on site)?`, strom: "" });
    }
    const brief = extra => `${T.anrede}\n\n${T.satz}${T.strom}${T.zeit}\n\n${extra ? extra + "\n\n" : ""}${T.frage}\n\n${T.danke}\n\n${T.gruss}\n${namen}`.trim();
    const normal = { betreff: T.betreff, text: brief(""), deutsch: "" }, spaet = { betreff: T.betreff + (lang === "de" ? " – späte Anreise" : " – late arrival"), text: brief(T.spaet), deutsch: "" };
    if (lang !== "de") { normal.deutsch = "Standardtext auf Englisch: Anfrage, ob ein Stellplatz frei ist (Datum, Nächte, Personen, Fahrzeug" + (strom ? ", Stromanschluss" : "") + (u ? ", Ankunftszeit" : "") + ") und wie man bucht."; spaet.deutsch = normal.deutsch + " Zusätzlich: Frage nach Self-Check-in bzw. später Anreise."; }
    else { normal.deutsch = normal.text; spaet.deutsch = spaet.text; }
    p.d = d; p.nights = n; p.bt = { normal, spaet, sprache: lang, vorlage: true, at: Date.now(), uhrzeit: u };
    await put("plan", p); toast(lang === "de" ? "📝 Standardtext auf Deutsch erstellt" : "📝 Standardtext auf Englisch erstellt"); textSheet(p.id);
  }
  /* ---------- Funktion 4: Ankunftswarnung ---------- */
  A.arr = {};
  function lastPos() { const tp = S.track.filter(p => !p.stop && Date.now() - p.t < 3 * 3600e3); return tp.length ? tp[tp.length - 1] : null; }
  async function legTimes(pts, ohneFaehre) {
    const key = "legs_v" + (fz().vmax || 115) + (ohneFaehre ? "_of" : "") + "_" + pts.map(p => (+p.lat).toFixed(4) + "," + (+p.lon).toFixed(4)).join(";");
    const hit = await ADB.get("kv", key).catch(() => null); if (hit) return hit.v;
    const r = await call("times", ohneFaehre ? { pts, ohneFaehre: true } : { pts });
    if (r.off) return null;
    if (r.legs.every(Boolean)) await ADB.put("kv", { id: key, v: r.legs, at: Date.now() });
    return r.legs;
  }
  // Tagesausflug: Zuhause (oder heute: Standort) → Ziele → Zuhause
  async function heimkehr(d) {
    const h = zuhause(), isToday = d === today(); if (!h) return { heim: true, state: "unknown", why: "Zuhause noch nicht eingetragen (Fahrzeugprofil)" };
    const sights = S.plan.filter(p => p.k === "ort" && p.d === d && p.lat != null && !p.del && !(isToday && p.done)).sort((a, b) => ordCmp(a, b));
    const aus = S.trip.typ === "ausflug", pn = aus ? null : nachtP(prevDay(d));
    if (!sights.length && aus) return null;
    const start = (isToday && lastPos()) || (pn && pn.spot) || h;
    let legs; try { legs = await legTimes([start, ...sights.map(navPt), h]); } catch (e) { return { heim: true, state: "unknown", why: e.message }; }
    if (!legs || legs.some(x => !x)) return { heim: true, state: "unknown", why: "Fahrzeit unbekannt (Fahrzeitdienst nicht eingerichtet oder Strecke nicht berechenbar)" };
    const visit = Math.max(0, +fz().besuch || 0); let t0 = toMin(LS.get(`rt_as_abf_${S.trip.id}_${d}`, "09:30")) || 570;
    if (isToday) { const n = new Date(); t0 = Math.max(t0, n.getHours() * 60 + n.getMinutes()); }
    const drive = legs.reduce((a, x) => a + x.min, 0), pz = pausen(drive);
    const walk = sights.reduce((a, p) => a + 2 * fussMin(p), 0);
    return { heim: true, state: "ok", d, at: t0 + drive + pz + visit * sights.length + walk, drive, pz, n: sights.length, visit, walk };
  }
  async function arrival(d) {
    if (S.trip.typ === "ausflug") return heimkehr(d);
    const spotP = nachtP(d);
    if (!spotP) return heimEnde(d) ? heimkehr(d) : null;
    const bleib = spotP.d !== d; // Tag mitten im Aufenthalt: zurück zum selben Platz, keine Rezeption nötig
    const s = spotP.spot, bis = bleib ? null : s.rezeption_bis, isToday = d === today();
    let sights = S.plan.filter(p => p.k === "ort" && p.d === d && p.lat != null && !p.del && !(isToday && p.done)).sort((a, b) => ordCmp(a, b));
    const prev = nachtP(prevDay(d));
    let an = ferryAn(d);
    const ft = ferryTag(d); if (ft && ft.an) { an = ft.f; sights = sights.filter(p => nachFaehre(ft, p)); } // Fähre am selben Tag: Ankunft am Platz zählt ab dem Ankunftshafen
    let start = ft && ft.an ? an.ziel : isToday ? lastPos() : null; if (!start && prev) start = prev.spot; if (!start && an) start = an.ziel; if (!start) { const e = entryOf(d); if (e && e.pl && e.pl.lat != null) start = e.pl; } if (!start) start = heimStart(d);
    const base = { planId: spotP.id, name: s.name, bis, d, bleib };
    if (!start) return { ...base, state: "unknown", why: d === S.trip.start ? "Startpunkt unbekannt – „🏠 Zuhause“ im Fahrzeugprofil eintragen oder einen Platz für die Nacht davor" : "Startpunkt unbekannt (kein Platz für die Nacht davor eingetragen)" };
    let legs; try { legs = await legTimes([start, ...sights.map(navPt), s], !!(ft && ft.an)); } catch (e) { return { ...base, state: "unknown", why: e.message }; }
    if (!legs || legs.some(x => !x)) return { ...base, state: "unknown", why: "Fahrzeit unbekannt (Fahrzeitdienst nicht eingerichtet oder Strecke nicht berechenbar)" };
    const f = fz(), visit = Math.max(0, +f.besuch || 0);
    let t0 = toMin(LS.get(`rt_as_abf_${S.trip.id}_${d}`, "09:30")) || 570;
    if (an && start === an.ziel && toMin(an.ankunftZeit) != null) t0 = Math.max(t0, toMin(an.ankunftZeit) + 30); // nach der Fähre: Ankunft + 30 Min zum Ausschiffen
    if (isToday) { const n = new Date(); t0 = Math.max(t0, n.getHours() * 60 + n.getMinutes()); }
    const walk = sights.reduce((a, p) => a + 2 * fussMin(p), 0);
    const drive = legs.reduce((a, x) => a + x.min, 0), pz = pausen(drive), at = t0 + drive + pz + visit * sights.length + walk;
    const res = { ...base, at, drive, pz, n: sights.length, visit, walk };
    if (bleib) return sights.length ? { ...res, state: "bleib" } : null;
    if (bis == null) return { ...res, state: "nobis" };
    return { ...res, state: at > toMin(bis) ? "warn" : "ok" };
  }
  function arrHTML(r, big) {
    if (!r) return "";
    if (r.heim) { if (r.state === "unknown") return `<div class="aline mut">🏠 Zurück zu Hause: unbekannt – ${esc(r.why)}</div>`; return `<div class="aline">🏠 <b>Zurück zu Hause ca. ${hm(r.at)}</b> <span class="asrc">(${fmtMin(r.drive)} Fahrt${r.pz ? ` + ${r.pz} Min Pausen` : ""}${r.n ? ` + ${r.n} × ${r.visit} Min Besuch` : ""}${r.walk ? ` + ${r.walk} Min zu Fuß vom Parkplatz` : ""}, Fahrzeiten openrouteservice, höchstens ${fz().vmax || 115} km/h)</span></div>`; }
    if (r.state === "unknown") return `<div class="aline mut">🕐 Ankunft am Platz: unbekannt – ${esc(r.why)}</div>`;
    const how = `<span class="asrc">(${fmtMin(r.drive)} Fahrt${r.pz ? ` + ${r.pz} Min Pausen` : ""}${r.n ? ` + ${r.n} × ${r.visit} Min Besuch` : ""}${r.walk ? ` + ${r.walk} Min zu Fuß vom Parkplatz` : ""}, Fahrzeiten openrouteservice, höchstens ${fz().vmax || 115} km/h)</span>`;
    if (r.state === "bleib") return `<div class="aline">🏕️ Zurück am Platz ca. ${hm(r.at)} ${how}</div>`;
    if (r.state === "nobis") return `<div class="aline">🕐 Ankunft am Platz ca. ${hm(r.at)} ${how} · <span class="mut">Rezeptionsschluss unbekannt</span></div>`;
    if (r.state === "ok") return `<div class="aline">🕐 Ankunft ca. ${hm(r.at)}, Rezeption bis ${r.bis} ✓ ${how}</div>`;
    return `<div class="${big ? "card note" : "aline aswarn"}">⚠️ <b>Ankunft ca. ${hm(r.at)} – Rezeption ${esc(r.name)} nur bis ${r.bis}.</b> ${how}<div class="row" style="margin-top:6px"><button class="btn sm warn" data-act="asLate" data-a="${r.planId}">🌙 Spätankunfts-Text</button></div></div>`;
  }
  // Tag mitten in einem mehrtägigen Aufenthalt: Zeile in der Tagesliste
  function nachtZeile(d) { const np = S.trip && S.trip.typ !== "ausflug" ? nachtP(d) : null; return np && np.d !== d ? `<div class="it"><div class="grow">🏕️ <b>${esc(np.spot.name)}</b><div class="mut small">Nacht ${diffDays(np.d, d) + 1} von ${np.nights} · gebucht ab ${fmtShort(np.d)}</div></div></div>` : ""; }
  function dayHTML(d) {
    const np = S.trip.typ === "ausflug" ? null : nachtP(d), has = !!np || S.trip.typ === "ausflug" || !!heimEnde(d), fs = ferryOn(d), sec = sectionOn(d);
    let h = sec ? `<div class="small mut" style="margin-top:6px">📍 Gebiet: ${esc(sec.ti)}</div>` : "";
    for (const f of fs) h += `<div class="aline">⛴️ <b>${esc(f.strecke || f.ti)}</b> ${esc(f.zeit || "")} <span class="akat">fix</span>${(f.tk || []).length ? ` <button class="btn sm" data-act="asShowTk" data-a="${f.id}">🎫</button>` : ""}<div id="asFD_${f.id}" class="small"></div></div>`;
    const an = ferryAn(d); if (an && an.d !== d) h += `<div class="aline">⛴️ Ankunft mit ${esc(an.strecke || "der Fähre")} in <b>${esc(an.ziel.name)}</b>${an.ankunftZeit ? " um " + esc(an.ankunftZeit) : ""} – von dort geht es weiter.</div>`;
    if (has || fs.length) h += `<div class="row small" style="margin-top:8px"><span class="mut">Abfahrt</span><input type="time" data-asabf="${d}" value="${esc(LS.get(`rt_as_abf_${S.trip.id}_${d}`, "09:30"))}"></div>`;
    if (has) h += `<div id="asArr_${d}">${arrHTML(A.arr[d]) || '<div class="aline mut">🕐 Ankunft wird berechnet …</div>'}</div>`;
    h += `<div id="asWx_${d}" class="small"></div>`;
    if (has || fs.length || (an && an.d !== d) || S.plan.some(p => p.k === "ort" && p.d === d && p.lat != null && !p.del)) h += `<div style="margin-top:6px">${has || ferryTag(d) ? `<button class="btn sm" data-act="asTagPlan" data-a="${d}">${S.trip.typ === "ausflug" ? "🚗 Ausflug planen" : "🗺️ Tag planen"}</button> ` : ""}${has && d === today() ? `<button class="btn sm" data-act="asWeiter" data-a="${d}">🧭 Weiter in Google Maps</button> ` : ""}<button class="btn sm sec" data-act="asRC" data-a="${d}">🛣️ Route prüfen</button><div id="asRC_${d}" class="small"></div></div>`;
    return h;
  }
  async function fillArrivals(list) {
    mountRoute(); let neuPark = false;
    for (const d of list) {
      if (await parkAuto(d).catch(() => false)) neuPark = true;
      for (const f of ferryOn(d)) { const r = await ferryCheck(f).catch(() => null); const w = f.hafen && f.hafen.lat != null ? await wxGet(f.hafen.lat, f.hafen.lon, d) : null; const e = document.getElementById("asFD_" + f.id); if (e) e.innerHTML = ferryHTML(r) + ferryWindHTML(f, w); }
      { const loc = dayLoc(d); if (loc && document.getElementById("asWx_" + d)) { const w = await wxGet(loc.lat, loc.lon, d); const e2 = document.getElementById("asWx_" + d); if (e2) e2.innerHTML = wxHTML(w, "bei " + loc.name) + (loc.stadt ? uzHTML(uzCheck(loc.stadt, loc.cc), loc.stadt) : ""); } }
      const el = () => document.getElementById("asArr_" + d);
      if (!el()) continue;
      try { A.arr[d] = await arrival(d); } catch (e) { A.arr[d] = null; }
      const x = el(); if (x) x.innerHTML = arrHTML(A.arr[d]) || "";
    }
    if (neuPark && !busy()) render(); // neue Parkplatz-Vorschläge in der Liste zeigen
  }
  function tageHTML() { return S.trip && phase() === "waehrend" ? `<div id="asTop"></div>` : ""; }
  async function mountTage() {
    if (!S.trip || phase() !== "waehrend") return;
    const d0 = today(), ds = [d0, ymd(new Date(Date.now() + 864e5))];
    let html = "";
    // Schnellzugriff: Tickets für heute ganz oben
    for (const p of S.plan.filter(x => x.k === "buch" && x.d === d0 && (x.tk || []).length && !x.del)) html += `<button class="btn big" style="margin-bottom:10px" data-act="asShowTk" data-a="${p.id}">🎫 Ticket: ${esc(p.ti)}</button>`;
    for (const d of ds) {
      for (const f of ferryOn(d)) { const r = await ferryCheck(f).catch(() => null); if (r && r.state === "ok" && (r.knapp || r.zuSpaet || r.planZuSpaet || d === d0)) html += `<div class="card ${r.knapp || r.zuSpaet || r.planZuSpaet ? "note" : ""} small">⛴️ <b>${d === d0 ? "Heute" : "Morgen"}: ${esc(f.strecke || f.ti)} um ${esc(f.zeit)}</b><br>${ferryHTML(r)}</div>`; }
      if (!nachtP(d)) continue;
      try { A.arr[d] = await arrival(d); } catch (e) { continue; }
      const r = A.arr[d]; if (r && r.state === "warn") html += `<div class="mut small" style="margin:0 0 4px 4px">${d === d0 ? "Heute" : "Morgen"}</div>` + arrHTML(r, true);
    }
    // Stufe 3: Land erkennen (Länder-Info), Vignetten-Ablauf, Wetter heute/morgen
    const e0 = entryOf(d0), cc = e0 && e0.pl && e0.pl.cc ? e0.pl.cc.toLowerCase() : "";
    if (cc) {
      const c = landOf(cc), lastCc = LS.get("rt_as_cc_last_" + S.trip.id, "");
      if (lastCc !== cc) { LS.set("rt_as_cc_last_" + S.trip.id, cc); if (lastCc) toast(`${flag(cc)} Willkommen in ${landName(cc)} – Länder-Info oben bei „Tage“`, 6000); }
      html += `<div class="card small ${lastCc !== cc && lastCc ? "note" : ""}"><div class="row"><span class="grow">${flag(cc)} <b>${esc(landName(cc))}</b>${c ? ` · Maut: ${c.maut_pflicht && c.maut_pflicht.wert ? esc(c.maut_pflicht.wert) : "nicht gefunden"}${c.notruf && c.notruf.wert ? ` · 🆘 ${esc(c.notruf.wert)}` : ""}` : " · noch keine Länder-Info (Maut, Umweltzonen: unbekannt)"}</span><button class="btn sm sec" data-act="asLandShow" data-a="${cc}">🌍 Länder-Info</button></div></div>`;
    }
    html += vignWarnings() ? `<div class="card small">${vignWarnings()}</div>` : "";
    { const mo = ymd(new Date(Date.now() + 864e5)); if (nachtP(mo) || ferryTag(mo)) html += `<button class="btn big sec" style="margin-bottom:10px" data-act="asTagPlan" data-a="${mo}">🗺️ Morgen planen: Route &amp; Ziele</button>`; }
    html += `<div class="card small" id="asWxTop"><div class="row"><span class="grow"><b>🌦️ Wetter</b></span><button class="btn sm sec" data-act="asMerkHier">📌 Hier merken</button></div><div class="mut">lädt …</div></div>`;
    html += versHTML();
    const el = $("#asTop"); if (el) el.innerHTML = html;
    ensureTickets();
    let wx = "";
    for (const d of ds) {
      const loc = dayLoc(d) || (d === d0 ? (lastPos() || (e0 && e0.pl)) : null); if (!loc) continue;
      const w = await wxGet(loc.lat, loc.lon, d); wx += wxHTML(w, `${d === d0 ? "heute" : "morgen"}${loc.name ? " bei " + loc.name : ""}`);
      for (const f of ferryOn(d)) if (f.hafen && f.hafen.lat != null) wx += ferryWindHTML(f, await wxGet(f.hafen.lat, f.hafen.lon, d));
    }
    const wt = $("#asWxTop"); if (wt) wt.innerHTML = `<div class="row"><span class="grow"><b>🌦️ Wetter</b></span><button class="btn sm sec" data-act="asMerkHier">📌 Hier merken</button></div>` + (wx || '<div class="mut">Kein Ort für heute bekannt (Platz, Ziel oder GPS).</div>');
    mautWatch();
  }
  // Mautwarnung am Tag selbst: ca. 20 km vor einer Mautstrecke (aus „Route prüfen“ für heute), solange noch Zeit für eine andere Route ist
  let mautTimer = null;
  function mautWatch() {
    clearInterval(mautTimer);
    const chk = () => {
      const m = LS.get("rt_as_maut_heute", null); if (!m || m.d !== today() || !m.maut || !m.maut.length) return;
      const pos = (typeof lastFix !== "undefined" && lastFix && Date.now() - lastFix.t < 10 * 60e3) ? lastFix : lastPos(); if (!pos) return;
      for (const [i, t] of m.maut.entries()) {
        if (m.warned.includes(i)) continue;
        const c = landOf(t.cc), paid = vignFor(t.cc, today()).length, sonder = c && c.maut_sonder && c.maut_sonder.wert;
        if (paid && !sonder) continue; // von der eingetragenen Vignette gedeckt
        const km = dist(pos, t) / 1000;
        if (km < 20 && km > 0.5) {
          m.warned.push(i); LS.set("rt_as_maut_heute", m);
          toast(`🛣️ In ca. ${Math.round(km)} km beginnt eine Mautstrecke (${num(t.km, 1)} km, ${flag(t.cc)}). ${paid ? "Deine Vignette gilt – außer auf Strecken mit eigener Maut (meist Tunnel, Liste in der Länder-Info)." : c && c.maut_art && c.maut_art.wert ? "Bezahlung: " + c.maut_art.wert : "Wie bezahlt wird: siehe Länder-Info"}`, 12000);
          try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) {}
          break;
        }
      }
    };
    chk(); mautTimer = setInterval(chk, 60e3);
  }

  /* ---------- Mehr → Reiseassistent ---------- */
  function mehrHTML() { return SRV ? `<div class="card" id="asMehr"><h3>🤖 Reiseassistent</h3><div class="mut small">lädt …</div></div>` : ""; }
  function mehrInner() {
    const s = A.status, f = fz();
    const ok = (b, t, miss) => `<div class="small">${b ? "✅" : "⚪"} ${t}${b ? "" : ` – <span class="mut">${miss}</span>`}</div>`;
    const st = s ? ok(s.anthropic && s.sdk, "KI (Anthropic)", !s.anthropic ? "Schlüssel fehlt am Heimserver" : "Anthropic-Paket fehlt am Heimserver") + ok(s.ors, "Fahrzeiten (openrouteservice)", "nicht eingerichtet – es gibt nur Luftlinie") + ok(s.google, "Sterne (Google Maps)", "nicht eingerichtet – es steht „keine Bewertung“") + (s.mail ? ok(s.mail.on && s.mail.ok !== false, "Postfach (Antworten der Plätze)", s.mail.on ? "Fehler: " + esc(s.mail.fehler || "?") : "nicht eingerichtet – Antworten gehen über „Teilen“") + (s.mail.on ? `<div class="mut small" style="margin-left:22px">${s.mail.at ? "zuletzt nachgesehen " + fmtDT(s.mail.at) : "noch nicht nachgesehen"} · <a href="#" data-act="asMailTest">Verbindung testen</a></div>` : "") : "")
      : `<div class="note card small">⚠️ ${esc(A.err || "Heimserver nicht erreichbar")}</div>`;
    return `<h3>🤖 Reiseassistent</h3>${st}
      ${s ? `<div class="kpis" style="margin-top:10px"><div class="kpi"><b>${s.heute.n} / ${s.cfg.limit}</b><span>KI-Anfragen heute</span></div><div class="kpi"><b>${usd(s.heute.usd)}</b><span>Kosten heute</span></div><div class="kpi"><b>${usd(s.reise.usd)}</b><span>Kosten diese Reise</span></div></div>
      <div class="mut small" style="margin-top:6px">Geschätzt pro Suche: Sehenswürdigkeiten ca. ${usd(s.est.sights)}, Übernachtung ca. ${usd(s.est.spots)}, Buchungstext ca. ${usd(s.est.text)}. Google heute: ${s.heute.g} von ${s.cfg.gLimit} Abfragen.</div>
      <label>Höchstens so viele KI-Anfragen pro Tag</label><input id="asLim" type="number" min="0" max="100" value="${s.cfg.limit}" inputmode="numeric" style="width:110px">
      <label class="ck"><input type="checkbox" class="check" id="asTest" ${s.cfg.test ? "checked" : ""}> Testphase: vor jeder teuren Anfrage nachfragen</label>` : ""}
      <h3 style="margin-top:16px;font-size:16px">🚐 Fahrzeug</h3>
      <div class="small">${esc(f.art)}${f.marke ? " · " + esc(f.marke) + (f.modell ? " " + esc(f.modell) : "") : ""} · ${m2(f.laenge)} m lang · ${m2(f.breite)} m breit · ${m2(f.hoehe)} m hoch${f.gewicht ? " · " + num(f.gewicht) + " kg" : ""}${f.abgasnorm ? " · " + esc(f.kraftstoff || "") + " " + esc(f.abgasnorm) : ""}</div>
      <div class="mut small">Versorgung: ${m2(f.frischwasser)} l Frischwasser / ${m2(f.grauwasser)} l Abwasser, reicht ${m2(f.wasserTage)} Tage · Einkauf alle ${m2(f.einkaufTage)} Tage</div>
      <div class="row" style="margin-top:10px"><button class="btn sec" data-act="asFz">🚐 Fahrzeugprofil bearbeiten</button><button class="btn sec" data-act="asFrei">🌄 Freisteh-Regeln</button></div>
      ${(f.vign || []).length ? `<div class="small" style="margin-top:6px">🎫 Bezahlt: ${f.vign.map(v => `${flag(v.cc)} ${esc(v.art)}${v.bis ? " bis " + fmtDate(v.bis) : ""}`).join(" · ")}</div>` : ""}${vignWarnings()}
      <h3 style="margin-top:16px;font-size:16px">📦 Reisepakete</h3>
      <div class="mut small">Sehenswürdigkeiten, Supermärkte und Werkstätten einer Region vorab laden – danach offline und ohne KI-Kosten.</div>
      <button class="btn sec" style="margin-top:6px" data-act="asPaket">📦 Reisepakete öffnen</button>
      <h3 style="margin-top:16px;font-size:16px">💡 Ausflugsideen</h3>
      <div class="mut small">Ziele ohne Datum merken – beim nächsten freien Tag mit einem Klick einen Tagesausflug daraus machen. Gilt für alle Reisen und beide Handys.</div>
      <button class="btn sec" style="margin-top:6px" data-act="asIdeen">💡 Ausflugsideen öffnen${(LS.get("rt_as_ideen", null) || []).length ? ` (${LS.get("rt_as_ideen", []).length})` : ""}</button>
      <h3 style="margin-top:16px;font-size:16px">🌍 Länder-Infos</h3>
      <div class="mut small">Maut, Vignette, Umweltzonen, Verkehrsregeln und Notruf pro Land – am besten vor der Reise erstellen und prüfen.</div>
      <button class="btn sec" style="margin-top:6px" data-act="asLandSheet">🌍 Länder-Infos öffnen</button>
      <h3 style="margin-top:16px;font-size:16px">🚁 Drohne</h3>
      ${drohne() ? `<div class="small">${esc(drohne().modell || "Drohne")}${drohne().gewicht ? " · " + num(drohne().gewicht) + " g" : ""}${drohne().klasse ? " · Klasse " + esc(drohne().klasse) : ""}${drohne().versicherung_bis ? " · Versicherung bis " + fmtDate(drohne().versicherung_bis) : ""}</div>` : '<div class="mut small">Regeln je Land, Erinnerungen und „Hier fliegen?“ bei jedem Ort – zuerst das Drohnenprofil ausfüllen.</div>'}
      <div class="row" style="margin-top:6px"><button class="btn sec" data-act="asDrSheet">🚁 Drohnenprofil</button>${drohne() ? '<button class="btn sec" data-act="asDrHier">📍 Hier fliegen? (Standort)</button>' : ""}</div>
      <h3 style="margin-top:16px;font-size:16px">🌦️ Wetter-Warnung ab</h3>
      <div class="row"><div class="grow"><label>Böen (km/h)</label><input id="asWB" type="number" inputmode="numeric" value="${wxCfg().boe}"></div><div class="grow"><label>Regen (mm/Tag)</label><input id="asWR" type="number" inputmode="numeric" value="${wxCfg().regen}"></div><div class="grow"><label>Fähre: Böen (km/h)</label><input id="asWF" type="number" inputmode="numeric" value="${wxCfg().faehre}"></div></div>
      <button class="btn sm sec" style="margin-top:6px" data-act="asWxSave">💾 Schwellen speichern</button>
      <h3 style="margin-top:16px;font-size:16px">🔧 Panne?</h3>
      <button class="btn warn" data-act="asWerk">🔧 Nächstgelegene Werkstatt finden</button>`;
  }
  async function mountMehr() { if (!$("#asMehr")) return; await Promise.all([refreshStatus(), loadFz()]); const el = $("#asMehr"); if (el) el.innerHTML = mehrInner(); }

  /* ---------- Freisteh-Tabelle ---------- */
  let FREI = null;
  async function freiSheet() {
    FREI = LS.get("rt_as_frei", null);
    try { FREI = await withProg("🌄 Freisteh-Regeln", "Tabelle wird vom Heimserver geladen …", () => call("freistehen")); LS.set("rt_as_frei", FREI); } catch (e) { if (!FREI) return toast(e.message); toast("Offline – du siehst den zuletzt geladenen Stand"); }
    drawFrei();
  }
  function drawFrei() {
    const rows = FREI.rows;
    openSheet("🌄 Freisteh-Regeln", `<div class="card note small">Diese Tabelle pflegst und prüfst du selbst. Der Assistent schlägt nur dann Freisteh-Plätze vor, wenn bei einem Land „Freisteh-Plätze vorschlagen“ angehakt ist, und zeigt die Regel auf jeder Karte an. Die Texte sind ein Entwurf und noch ungeprüft.</div>
      ${rows.map((r, i) => `<div class="card"><div class="row"><input class="grow" data-asfr="${i}|land" value="${esc(r.land)}" style="font-weight:600"><input data-asfr="${i}|cc" value="${esc(r.cc)}" style="width:90px" title="Länderkürzel, z. B. de, gb-sct"></div>
        <label>Status</label><select data-asfr="${i}|status">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${r.status === k ? "selected" : ""}>${l}</option>`).join("")}</select>
        <label>Regel</label><textarea data-asfr="${i}|regel" style="min-height:110px;font:15px/1.45 system-ui">${esc(r.regel)}</textarea>
        <label>Quelle (Link)</label><input data-asfr="${i}|quelle" value="${esc(r.quelle)}" placeholder="https://…">
        <div class="row" style="margin-top:8px"><span class="grow small">${r.geprueft ? "✓ geprüft am " + fmtDate(r.geprueft) : "noch nicht geprüft"}</span><button class="btn sm sec" data-act="asFrCheck" data-a="${i}">✓ Heute geprüft</button></div>
        <label class="ck"><input type="checkbox" class="check" data-asfr="${i}|vorschlaege" ${r.vorschlaege ? "checked" : ""}> Freisteh-Plätze vorschlagen</label>
        <button class="x" data-act="asFrDel" data-a="${i}">Land entfernen</button></div>`).join("")}
      <button class="btn sec" data-act="asFrAdd">＋ Land hinzufügen</button>
      <button class="btn big" style="margin-top:12px" data-act="asFrSave">💾 Speichern</button>
      <div class="mut small" style="margin-top:8px">Kürzel: Schottland gb-sct, England gb-eng, Wales gb-wls, sonst das zweistellige Länderkürzel (de, fr, …).</div>`);
  }
  function freiRead() { document.querySelectorAll("[data-asfr]").forEach(el => { const [i, k] = el.dataset.asfr.split("|"); const r = FREI.rows[+i]; if (!r) return; r[k] = el.type === "checkbox" ? el.checked : el.value; }); }

  /* ================= Stufe 2 ================= */

  /* ---------- Funktion 5: Fahrzeugprofil ---------- */
  function fzSheet() {
    const f = fz(), inp = (k, label, ph, type = "text", extra = "") => `<div class="grow"><label>${label}</label><input data-fzf="${k}" type="text" ${type === "number" ? 'inputmode="decimal"' : ""} value="${esc(f[k] ?? "")}" placeholder="${esc(ph || "")}" ${extra}></div>`;
    const sel = (k, label, opts) => `<div class="grow"><label>${label}</label><select data-fzf="${k}">${["", ...opts].map(o => `<option ${String(f[k] || "") === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>`;
    A._fz = { vign: (f.vign || []).map(v => ({ ...v })), zuhause: f.zuhause || null };
    openSheet("🚐 Fahrzeugprofil", `<div class="card note small">Einmal eintragen – gilt für alle Reisen und beide Handys. Die Maße bitte <b>mit Anbauten</b> (Fahrradträger, Dachluke, Antenne). Fehlt eine Angabe, sagt die App „unbekannt“ statt „passt“.</div>
      <div class="card"><h3>Fahrzeug</h3><div class="row">${inp("art", "Art", "Kastenwagen")}</div><div class="row">${inp("marke", "Marke", "z. B. Ford")}${inp("modell", "Modell", "z. B. Transit Custom")}</div>
        <div class="row">${inp("kennzeichen", "Kennzeichen", "")}${inp("zulassung", "Zulassungsland", "z. B. Österreich")}</div></div>
      <div class="card"><h3>Maße mit Anbauten</h3><div class="row">${inp("laenge", "Länge (m)", "5,99", "number")}${inp("breite", "Breite (m, mit Spiegeln)", "2,30", "number")}</div>
        <div class="row">${inp("hoehe", "Höhe (m)", "2,54", "number")}${inp("gewicht", "Zul. Gesamtgewicht (kg)", "3500", "number")}</div>
        <div class="row">${inp("leergewicht", "Leergewicht (kg)", "z. B. 2422", "number")}<div class="grow"></div></div>
        <div class="mut small">Das Leergewicht entscheidet z. B. in Großbritannien über das Tempolimit (unter 3,05 t wie ein Pkw).</div>
        <div class="mut small" style="margin-top:6px">Routen werden mit diesen Maßen gerechnet: Strecken mit zu niedrigen Brücken, zu schmalen oder zu schwachen Stellen (soweit in OpenStreetMap eingetragen) werden gemieden.</div>
        <h3 style="margin-top:14px">Fahrzeit</h3>
        <div class="row">${inp("vmax", "Höchstens (km/h)", "115", "number")}${inp("pauseMin", "Pause (Min)", "15", "number")}${inp("pauseAlle", "alle … Std Fahrt", "2", "number")}</div>
        <div class="mut small">Für Ankunftszeit und „spätestens losfahren“ zur Fähre. Fährst du am Stück: Pause 0. openrouteservice rechnet mit 80 bis 130 km/h.</div></div>
      <div class="card"><h3>Antrieb</h3><div class="row">${sel("kraftstoff", "Kraftstoff", ["Diesel", "Benzin", "Elektro", "Hybrid", "Gas"])}${sel("abgasnorm", "Abgasnorm", ["Euro 3", "Euro 4", "Euro 5", "Euro 6", "Euro 6c", "Euro 6d", "Euro 6d-TEMP", "Euro 6e"])}</div>
        <div class="row">${inp("tank", "Tank (l)", "70", "number")}${inp("verbrauch", "Verbrauch (l/100 km)", "9", "number")}</div></div>
      <div class="card"><h3>Wasser und Versorgung</h3><div class="row">${inp("frischwasser", "Frischwasser (l)", "22", "number")}${inp("grauwasser", "Abwasser (l)", "15", "number")}</div>
        <div class="row">${inp("wasserTage", "Wasser reicht (Tage)", "3", "number")}${inp("einkaufTage", "Einkauf alle (Tage)", "2", "number")}</div>
        <div class="mut small">Die App zählt die Tage seit „Aufgefüllt“ / „Abwasser geleert“ und warnt, wenn die Tage erreicht sind. Nach einer Freisteh-Nacht schlägt sie nur Plätze mit Dusche vor.</div></div>
      <div class="card"><h3>Für Buchungen</h3><div class="row">${inp("personen", "Personen", "2", "number")}${inp("besuch", "Besuchsdauer pro Ziel (Min)", "90", "number")}</div>
        <div class="row">${inp("namen", "Namen für die Unterschrift", "z. B. Anna und Max Muster")}</div>
        <label>Stromanschluss</label><select data-fzf="strom"><option value="ja" ${f.strom !== "nein" ? "selected" : ""}>⚡ immer gewünscht – Buchungstext fragt danach</option><option value="nein" ${f.strom === "nein" ? "selected" : ""}>nicht nötig</option></select></div>
      <div class="card"><h3>🏠 Zuhause</h3><div class="mut small">Start und Ziel für Tagesausflüge. Bleibt am Heimserver, wird nie geteilt.</div>
        <div class="row" style="margin-top:6px"><input class="grow" id="asZhQ" placeholder="Adresse, z. B. Hauptstraße 1, Pulkau"><button class="btn sm" data-act="asZhFind">Suchen</button><button class="btn sm sec" data-act="asZhHier">📍 Standort</button></div>
        <div id="asZhR" class="small" style="margin-top:6px">${f.zuhause ? `✓ ${esc(f.zuhause.name)}` : '<span class="mut">Noch nicht eingetragen.</span>'}</div></div>
      <div class="card"><h3>Schon bezahlte Maut, Vignetten, Registrierungen</h3><div class="mut small">Für gedeckte Strecken kommt keine Mautwarnung mehr – nur noch, wenn etwas bald abläuft oder eine Strecke eigene Maut hat.</div><div id="asVign"></div>
        <button class="btn sm sec" style="margin-top:8px" data-act="asVignAdd">＋ Eintrag</button></div>
      <button class="btn big" data-act="asFzSave">💾 Speichern</button>`, () => drawVign());
  }
  const VIGN_ART = ["Jahresvignette", "2-Monats-Vignette", "Monatsvignette", "10-Tages-Vignette", "Wochenvignette", "Tagesvignette", "Streckenmaut (Abo/Konto)", "Registrierung Umweltzone", "Umweltplakette", "Sonstiges"];
  function drawVign() {
    const el = $("#asVign"); if (!el || !A._fz) return;
    el.innerHTML = A._fz.vign.map((v, i) => `<div class="it" style="flex-wrap:wrap;gap:6px"><select data-vg="${i}|cc" style="width:auto">${Object.entries(NAMEN).sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<option value="${k}" ${v.cc === k ? "selected" : ""}>${flag(k)} ${n}</option>`).join("")}</select>
      <select data-vg="${i}|art" style="width:auto">${VIGN_ART.map(a => `<option ${v.art === a ? "selected" : ""}>${a}</option>`).join("")}</select>
      <span class="small">von</span><input type="date" data-vg="${i}|von" value="${esc(v.von || "")}" style="width:auto"><span class="small">bis</span><input type="date" data-vg="${i}|bis" value="${esc(v.bis || "")}" style="width:auto"><button class="x" data-act="asVignDel" data-a="${i}">✕</button></div>`).join("") || '<div class="mut small" style="margin-top:6px">Noch nichts eingetragen.</div>';
  }
  /* ---------- Parkplatz beim Ziel (aus den Reisepaketen) ---------- */
  const PARK_ART = { s: "Parkplatz", m: "Parkhaus", u: "Tiefgarage", r: "Parken am Straßenrand" };
  // passt der Parkplatz für das Fahrzeug? "ja" (Höhe eingetragen und passt), "wohl" (offen, keine Höhe eingetragen), "nein"
  function parkOk(x) { const h = +fz().hoehe || 0;
    if (x.wm === 0) return "nein"; if (x.mh && h && x.mh < h + 0.05) return "nein";
    if (x.art === "m" || x.art === "u") return x.mh && h && x.mh >= h + 0.05 ? "ja" : "nein";
    return x.mh && h ? "ja" : "wohl"; }
  async function parksNah(lat, lon, R = 1000) {
    const out = [], c = { lat: +lat, lon: +lon };
    for (const p of await paketeHandy()) { if (!p.park || (p.bbox && !inBox(c, p.bbox, 0.05))) continue;
      for (const a of p.park) { const m = dist(c, { lat: a[0], lon: a[1] }); if (m <= R) out.push({ la: a[0], lo: a[1], art: a[2], mh: a[3], wm: a[4], fee: a[5], cap: a[6], n: a[7], ku: a[8] === 1 ? 1 : 0, m: Math.round(m) }); } }
    for (const x of out) x.ok = parkOk(x);
    return out.sort((a, b) => a.m - b.m);
  }
  // Besucher-/Kundenparkplätze gehören meist zum Ziel daneben: bis 400 m bevorzugt, weiter weg nicht automatisch
  const parkScore = x => x.m + (x.art === "r" ? 150 : 0) - (x.wm === 1 ? 200 : 0) - (x.cap >= 20 ? 60 : 0) + (x.ok === "wohl" ? 40 : 0) - (x.ku ? 150 : 0);
  const parkBest = l => l.filter(x => x.ok !== "nein" && x.m <= 800 && !(x.ku && x.m > 400)).sort((a, b) => parkScore(a) - parkScore(b))[0] || null;
  const parkKurz = x => ({ la: x.la, lo: x.lo, n: x.n, art: x.art, mh: x.mh, wm: x.wm, fee: x.fee, cap: x.cap, m: x.m, ok: x.ok, ku: x.ku });
  // Navigationspunkt eines Stopps: der gewählte Parkplatz, sonst das Ziel selbst
  const navPt = p => p.park ? { lat: p.park.la, lon: p.park.lo, ti: p.ti } : p;
  const fussMin = p => p.park ? Math.round(p.park.m / 75) : 0; // ca. 4,5 km/h, eine Richtung
  // fehlende Parkplätze für die Stopps eines Tages automatisch vorschlagen (nur wenn ein Reisepaket da ist)
  async function parkAuto(d) {
    const pk = (await paketeHandy()).filter(x => x.park && x.park.length), dabei = p => pk.filter(x => !x.bbox || inBox({ lat: p.lat, lon: p.lon }, x.bbox, 0.02)).map(x => x.id + "@" + x.abruf + "@" + (x.parkAt || 0)).join(",");
    const stops = S.plan.filter(p => p.k === "ort" && p.d === d && p.lat != null && !p.del && !p.parkAus && (p.park === undefined || (p.parkPk !== "hand" && p.parkPk !== dabei(p))) && dabei(p));
    if (!stops.length) return false;
    for (const p of stops) { const b = parkBest(await parksNah(p.lat, p.lon)); p.park = b ? parkKurz(b) : null; p.parkPk = dabei(p); await put("plan", p); }
    return true;
  }
  function parkZeile(p) {
    if (p.parkAus) return `<div class="small mut">🅿️ ohne Parkplatz – Navigation direkt zum Ziel <button class="btn sm sec" data-act="asPark" data-a="${p.id}">🅿️ Parkplatz wählen</button></div>`;
    if (p.park === undefined) return "";
    if (!p.park) return `<div class="small mut">🅿️ kein passender Parkplatz bis 800 m in OpenStreetMap <button class="btn sm sec" data-act="asPark" data-a="${p.id}">Karte ansehen</button></div>`;
    const x = p.park; return `<div class="small">🅿️ <b>${esc(x.n || PARK_ART[x.art])}</b> · ${x.m} m (${Math.max(1, fussMin(p))} Min zu Fuß)${x.ku ? " · für Besucher" : ""}${x.fee === 1 ? " · kostenpflichtig" : x.fee === 0 ? " · kostenlos" : ""}${x.ok === "wohl" ? ' · <span class="mut">Höhe nicht eingetragen</span>' : x.mh ? ` · bis ${num(x.mh, 2)} m ✓` : ""}${x.wm === 1 ? " · 🚐 Wohnmobile erlaubt" : ""} <button class="btn sm sec" data-act="asPark" data-a="${p.id}">Anderen wählen</button></div>`;
  }
  async function parkSheet(id, back) {
    const p = S.plan.find(x => x.id === id); if (!p || p.lat == null) return;
    const l = await parksNah(p.lat, p.lon, 1200), h = +fz().hoehe || 0, farbe = { ja: "#2e8b57", wohl: "#7a8a99", nein: "#c0392b" };
    A._pk2 = { id, l, back };
    openSheet("🅿️ Parken bei " + esc(p.ti), `<div class="small mut" style="margin-bottom:6px">Parkplätze bis 1,2 km aus OpenStreetMap. <b style="color:#2e8b57">Grün</b> = passt (Höhe eingetragen), <b style="color:#7a8a99">grau</b> = offener Parkplatz, Höhe nicht eingetragen, <b style="color:#c0392b">rot</b> = zu niedrig, Parkhaus/Tiefgarage ohne passende Höhe oder Wohnmobile verboten (dein Bus: ${h ? num(h, 2) + " m" : "Höhe unbekannt"}).</div>
      <div id="asPkMap2" style="height:50vh;border-radius:14px"></div>
      <div class="list" style="margin-top:10px">${l.slice(0, 40).map((x, i) => `<div class="it"><b style="color:${farbe[x.ok]};font-size:20px">🅿️</b><div class="grow"><b>${esc(x.n || PARK_ART[x.art])}</b><div class="mut small">${PARK_ART[x.art]} · ${x.m} m${x.ku ? " · <b>für Besucher/Kunden</b>" : ""}${x.cap ? ` · ${x.cap} Plätze` : ""}${x.fee === 1 ? " · kostenpflichtig" : x.fee === 0 ? " · kostenlos" : ""}${x.mh ? ` · Höhe bis ${num(x.mh, 2)} m` : ""}${x.wm === 1 ? " · Wohnmobile erlaubt" : x.wm === 0 ? " · Wohnmobile verboten" : ""}</div></div>${x.ok !== "nein" ? `<button class="btn sm" data-act="asParkSet" data-a="${i}">Hier parken</button>` : '<span class="small asbad">passt nicht</span>'}</div>`).join("") || '<div class="mut small">Keine Parkplätze in OpenStreetMap bis 1,2 km (oder kein Reisepaket für diese Gegend am Handy).</div>'}</div>
      <button class="btn sec" style="margin-top:10px" data-act="asParkAus" data-a="${id}">Ohne Parkplatz – direkt zum Ziel navigieren</button>
      <div class="mut small" style="margin-top:6px">Quelle: OpenStreetMap. Gebühren, Höhen und Wohnmobil-Regeln nur, soweit eingetragen – vor Ort Schilder beachten.</div>`,
      () => setTimeout(() => { try { const m = L.map("asPkMap2"); L.tileLayer(TILE, { maxZoom: 19, attribution: OSM_ATTR }).addTo(m);
        m.on("popupopen", e => { const el = e.popup.getElement(); if (el) el.querySelectorAll("[data-act]").forEach(btn => { btn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); const f = ACTS[btn.dataset.act]; if (f) f(btn.dataset.a, btn.dataset.b); }; }); });
        L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "asmk", html: "📍", iconSize: [30, 30], iconAnchor: [15, 28] }) }).addTo(m).bindPopup(`<b>${esc(p.ti)}</b>`);
        const b = [[p.lat, p.lon]];
        l.slice(0, 120).forEach((x, i) => { L.circleMarker([x.la, x.lo], { radius: 9, color: "#fff", weight: 2, fillColor: farbe[x.ok], fillOpacity: 0.95 }).addTo(m).bindPopup(`<b>${esc(x.n || PARK_ART[x.art])}</b><div class="small">${PARK_ART[x.art]} · ${x.m} m${x.mh ? ` · bis ${num(x.mh, 2)} m` : ""}${x.fee === 1 ? " · kostenpflichtig" : x.fee === 0 ? " · kostenlos" : ""}</div>${x.ok !== "nein" ? `<div style="margin-top:6px"><button class="btn sm" data-act="asParkSet" data-a="${i}">Hier parken</button></div>` : '<div class="small asbad">passt nicht für deinen Bus</div>'}`); if (i < 15) b.push([x.la, x.lo]); });
        if (p.park) L.circleMarker([p.park.la, p.park.lo], { radius: 14, color: "#0e7c7b", weight: 3, fill: false }).addTo(m);
        m.fitBounds(b, { padding: [30, 30], maxZoom: 17 }); } catch (e) {} }, 60), back || null);
  }
  async function parkSet(i) { const t = A._pk2, p = t && S.plan.find(x => x.id === t.id), x = t && t.l[+i]; if (!p || !x) return; p.park = parkKurz(x); p.parkPk = "hand"; delete p.parkAus; await put("plan", p); A.arr = {}; toast(`🅿️ ${x.n || PARK_ART[x.art]} – Navigation führt jetzt dorthin`); if (t.back) t.back(); else closeSheet(); }
  async function parkAus(id) { const p = S.plan.find(x => x.id === id); if (!p) return; p.park = null; p.parkAus = true; await put("plan", p); A.arr = {}; const t = A._pk2; if (t && t.back) t.back(); else closeSheet(); }

  /* ---------- Tagesausflug: Gegend wählen ---------- */
  function gegendSheet(d) {
    const ideen = LS.get("rt_as_ideen", []);
    openSheet("📍 Wohin ungefähr?", `<div class="card"><div class="mut small">Ort oder Gegend des Ausflugs, z. B. „Wachau“, „Retz“ oder „Neusiedler See“. Vorgeschlagen werden dann Ziele rundherum und entlang der Hinfahrt.</div>
      <div class="row" style="margin-top:8px"><input class="grow" id="asGgQ" placeholder="z. B. Wachau"><button class="btn sm" data-act="asGgFind" data-a="${d}">Suchen</button></div><div id="asGgR" class="list"></div></div>
      ${ideen.length ? `<div class="card"><h3 style="font-size:16px">💡 Oder eine Ausflugsidee als Mitte</h3><div class="list">${ideen.slice(0, 15).map(x => `<div class="it"><div class="grow">${esc(x.n)}<div class="mut small">${esc(KAT[x.k] ? KAT[x.k][1] : "")}</div></div><button class="btn sm sec" data-act="asGgIdee" data-a="${d}" data-b="${esc(x.id)}">Hierhin</button></div>`).join("")}</div></div>` : ""}`,
      () => { const q = $("#asGgQ"); if (q) { q.focus(); q.onkeydown = e => { if (e.key === "Enter") ggFind(d); }; } });
  }
  async function ggFind(d) {
    const q = ($("#asGgQ").value || "").trim(), box = $("#asGgR"); if (!q) return; box.innerHTML = '<div class="mut small">Suche …</div>';
    try { const l = await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=de&q=${encodeURIComponent(q)}`)).json(); A._gg = l;
      box.innerHTML = l.map((x, i) => `<div class="it"><div class="grow"><b>${esc(x.name || x.display_name.split(",")[0])}</b><div class="mut small">${esc(x.display_name)}</div></div><button class="btn sm" data-act="asGgSet" data-a="${d}" data-b="${i}">Hierhin</button></div>`).join("") || '<div class="mut small">Nichts gefunden.</div>'; }
    catch (e) { box.innerHTML = '<div class="mut small">Suche braucht Netz.</div>'; }
  }
  async function ggSet(d, g) { S.trip.gegend = g; await put("trips", S.trip); toast(`📍 Gegend: ${g.name}`); tagPlan(d); }

  /* ---------- Ausflugsideen (Merkliste ohne Datum, am Heimserver für beide Handys) ---------- */
  const IDB = () => `${SRV}/db/reiseideen/e`;
  async function ideenLoad() {
    try { const e = await (await fetch(IDB() + ".json")).json(); const l = Object.values(e || {}).filter(x => x && x.id).sort((a, b) => (a.n || "").localeCompare(b.n || "", "de")); LS.set("rt_as_ideen", l); return l; }
    catch (e) { return LS.get("rt_as_ideen", []); }
  }
  async function ideeAdd(x) {
    const l = LS.get("rt_as_ideen", []); if (l.some(y => (x.aid && y.aid === x.aid) || (y.n === x.n && Math.abs(y.la - x.la) < 0.001))) return toast("💡 Ist schon bei den Ausflugsideen");
    const o = { id: uid(12), n: x.n, la: +(+x.la).toFixed(5), lo: +(+x.lo).toFixed(5), k: x.k || "", tx: (x.tx || "").slice(0, 400), w: x.w || "", wp: x.wp || "", aid: x.aid || "", an: (me && me.name) || "", at: Date.now() };
    try { const r = await fetch(`${IDB()}/${o.id}.json`, { method: "PUT", body: JSON.stringify(o) }); if (!r.ok) throw new Error(r.status); } catch (e) { return toast("Ausflugsideen brauchen den Heimserver (Netz)", 5000); }
    l.push(o); LS.set("rt_as_ideen", l); toast(`💡 „${o.n}“ bei den Ausflugsideen gemerkt`);
  }
  async function ideeDel(id) {
    const l = LS.get("rt_as_ideen", []), x = l.find(y => y.id === id); if (!x || !confirm(`„${x.n}“ aus den Ausflugsideen nehmen?`)) return;
    try { await fetch(`${IDB()}/${id}.json`, { method: "DELETE" }); } catch (e) {}
    LS.set("rt_as_ideen", l.filter(y => y.id !== id)); ideenSheet(true);
  }
  async function ideenSheet(lokal) {
    const l = lokal ? LS.get("rt_as_ideen", []) : await ideenLoad(), sel = A._iSel = A._iSel || new Set();
    const wp = x => { if (!x.wp) return ""; const [lg, ...r] = x.wp.split(":"); const u = `https://${lg}.wikipedia.org/wiki/${encodeURIComponent(r.join(":").replace(/ /g, "_"))}`; return ` · <a href="${esc(lg === "de" ? u : tr(u))}" target="_blank" rel="noopener">📖 Wikipedia</a>`; };
    openSheet("💡 Ausflugsideen", `<div class="card"><h3 style="font-size:16px">🗺️ In einer Gegend stöbern</h3><div class="mut small">Gegend eingeben, z. B. „Wachau“ oder „Retz“ – dann zeigt eine Karte alle Ziele rundherum aus den Reisepaketen. Antippen → „💡 Merken“.</div>
        <div class="row" style="margin-top:8px"><input class="grow" id="asStQ" placeholder="z. B. Wachau"><button class="btn sm" data-act="asStFind">Suchen</button>${zuhause() ? `<button class="btn sm sec" data-act="asStHeim">🏠 Rund um Zuhause</button>` : ""}</div><div id="asStR" class="list"></div></div>
      <div class="card"><h3 style="font-size:16px">＋ Idee merken</h3><div class="mut small">Sucht zuerst in den Reisepaketen am Handy (mit Kurzinfo), sonst im Internet.</div>
        <div class="row" style="margin-top:8px"><input class="grow" id="asIdQ" placeholder="z. B. Burg Kreuzenstein"><button class="btn sm" data-act="asIdFind">Suchen</button></div><div id="asIdR" class="list"></div></div>
      ${l.length ? `<div id="asIdMap" style="height:300px;border-radius:12px;margin-bottom:10px"></div>` : ""}
      <div class="card"><h3 style="font-size:16px">Gemerkte Ideen (${l.length})</h3><div class="list">${l.map(x => `<div class="it"><input type="checkbox" class="check" data-idsel="${esc(x.id)}" ${sel.has(x.id) ? "checked" : ""}><div class="grow"><b>${esc(x.n)}</b><div class="mut small">${esc(KAT[x.k] ? KAT[x.k][0] + " " + KAT[x.k][1] : "")}${x.geplant ? ` · 🚗 eingeplant am ${fmtShort(x.geplant)}` : ""}${x.an ? ` · gemerkt von ${esc(x.an)}` : ""}</div>${x.tx ? `<div class="small">${esc(x.tx.length > 160 ? x.tx.slice(0, 157) + " …" : x.tx)}</div>` : ""}<div class="small"><a href="${gmaps(x.la, x.lo)}" target="_blank" rel="noopener">🗺️ Google Maps</a>${x.w ? ` · <a href="${esc(x.w)}" target="_blank" rel="noopener">🔗 Webseite</a>` : ""}${wp(x)}</div></div><button class="x" data-act="asIdDel" data-a="${esc(x.id)}">✕</button></div>`).join("") || '<div class="mut small">Noch keine Ideen. Oben suchen, oder beim Planen auf einer Karte bei einem Ziel „💡 Idee“ tippen.</div>'}</div></div>
      ${l.length ? `<div class="card"><h3 style="font-size:16px">🚗 Tagesausflug daraus machen</h3><div class="mut small">Oben die Ziele anhaken, Datum wählen – die App legt einen Tagesausflug an (Start und Ende zu Hause) und trägt die Ziele ein.</div>
        <div class="row" style="margin-top:8px;align-items:flex-end"><div class="grow"><label>Datum</label><input type="date" id="asIdDat" value="${ymd(Date.now() + 864e5)}"></div><button class="btn" data-act="asIdAusflug">🚗 Ausflug anlegen</button></div></div>` : ""}
      <div class="mut small">Daten: OpenStreetMap, Wikipedia. Gespeichert am Heimserver, sichtbar für euch beide, nie für Freunde.</div>`, () => {
        document.querySelectorAll("[data-idsel]").forEach(c => c.onchange = () => { if (c.checked) sel.add(c.dataset.idsel); else sel.delete(c.dataset.idsel); });
        const q = $("#asIdQ"); if (q) q.onkeydown = e => { if (e.key === "Enter") idFind(); };
        const sq = $("#asStQ"); if (sq) sq.onkeydown = e => { if (e.key === "Enter") stFind(); };
        if (l.length && $("#asIdMap")) setTimeout(() => { try { const m = L.map("asIdMap", { scrollWheelZoom: false }); L.tileLayer(TILE, { maxZoom: 19, attribution: OSM_ATTR }).addTo(m); const b = [];
          for (const x of l) { L.marker([x.la, x.lo], { icon: L.divIcon({ className: "asmk", html: KAT[x.k] ? KAT[x.k][0] : "💡", iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(m).bindPopup(`<b>${esc(x.n)}</b>`); b.push([x.la, x.lo]); }
          const h = zuhause(); if (h) { L.marker([h.lat, h.lon], { icon: L.divIcon({ className: "asmk", html: "🏠", iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(m).bindPopup("Zuhause"); b.push([h.lat, h.lon]); }
          m.fitBounds(b, { padding: [24, 24], maxZoom: 12 }); } catch (e) {} }, 60);
      });
  }
  // Stöbern: Karte mit allen Paket-Zielen rund um eine Gegend, antippen → als Idee merken
  async function stFind() {
    const q = ($("#asStQ").value || "").trim(), box = $("#asStR"); if (!q) return; box.innerHTML = '<div class="mut small">Suche …</div>';
    try { const l = await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=de&q=${encodeURIComponent(q)}`)).json(); A._stR = l;
      box.innerHTML = l.map((x, i) => `<div class="it"><div class="grow"><b>${esc(x.name || x.display_name.split(",")[0])}</b><div class="mut small">${esc(x.display_name)}</div></div><button class="btn sm" data-act="asStGo" data-a="${i}">🗺️ Stöbern</button></div>`).join("") || '<div class="mut small">Nichts gefunden.</div>'; }
    catch (e) { box.innerHTML = '<div class="mut small">Suche braucht Netz.</div>'; }
  }
  // Filter „nur mit Wikipedia“ / „nur mit Webseite“ (Supermärkte bleiben immer sichtbar)
  const qF = () => Object.assign({ wp: false, w: false }, LS.get("rt_as_qf", {}));
  const qOk = (c, q) => c.k === "markt" || ((!q.wp || c.wp) && (!q.w || (c.w && !totIst(c.w))));

  /* ---------- Tote Webseiten-Links: bei uns ausblenden, bei OpenStreetMap melden (Hinweis schreibt der Nutzer selbst ab) ---------- */
  const TOTDB = () => `${SRV}/db/reisetot`;
  const totKey = u => { let h = 0; for (const ch of String(u)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return "u" + h.toString(36); };
  const totIst = u => !!LS.get("rt_as_tot", {})[totKey(u)];
  async function totLaden() { try { const e = await (await fetch(TOTDB() + ".json")).json(); const m = {}; for (const [k, v] of Object.entries(e || {})) if (v && v.u) m[k] = v; LS.set("rt_as_tot", m); } catch (e) {} }
  function webLink(c, wo) {
    if (totIst(c.w)) return `<a href="https://www.google.com/search?q=${encodeURIComponent(c.n)}" target="_blank" rel="noopener">🔎 Suchen</a> <span class="mut">(Webseite geht nicht)</span>`;
    return `<a href="${esc(c.w)}" target="_blank" rel="noopener">🔗 Webseite</a>${/^http:/i.test(c.w) ? ' <span title="Seite ohne Verschlüsselung – der Browser warnt, zum Lesen unbedenklich, dort nichts eingeben">🔓</span>' : ""} <a href="#" data-act="asTot" data-a="${esc(c.i)}" data-b="${wo}" title="Link geht nicht">⚠️ geht nicht</a>`;
  }
  const TOT_TXT = {
    de: (n, u, d) => `Hallo! Die eingetragene Webseite von „${n}“ funktioniert leider nicht mehr: ${u} (geprüft am ${d}). Vielleicht kann jemand mit Ortskenntnis die richtige Adresse eintragen oder den Link entfernen. Danke!`,
    en: (n, u, d) => `Hello! The website listed for "${n}" no longer seems to work: ${u} (checked on ${d}). Perhaps someone with local knowledge could add the correct address or remove the link. Thank you!`,
    fr: (n, u, d) => `Bonjour ! Le site web indiqué pour « ${n} » ne semble plus fonctionner : ${u} (vérifié le ${d}). Quelqu'un qui connaît l'endroit pourrait peut-être indiquer la bonne adresse ou supprimer le lien. Merci !`,
    it: (n, u, d) => `Ciao! Il sito web indicato per «${n}» non sembra più funzionare: ${u} (controllato il ${d}). Forse qualcuno che conosce il posto può inserire l'indirizzo corretto o rimuovere il link. Grazie!`,
    es: (n, u, d) => `¡Hola! La página web indicada para «${n}» ya no parece funcionar: ${u} (comprobado el ${d}). Quizás alguien que conozca el lugar pueda añadir la dirección correcta o eliminar el enlace. ¡Gracias!`,
    nl: (n, u, d) => `Hallo! De vermelde website van '${n}' lijkt niet meer te werken: ${u} (gecontroleerd op ${d}). Misschien kan iemand met lokale kennis het juiste adres invullen of de link verwijderen. Bedankt!`,
  };
  const TOT_SPR = { de: "de", at: "de", ch: "de", li: "de", lu: "fr", fr: "fr", be: "fr", mc: "fr", it: "it", sm: "it", es: "es", nl: "nl" };
  const SPR_NAME = { de: "Deutsch", en: "Englisch", fr: "Französisch", it: "Italienisch", es: "Spanisch", nl: "Niederländisch" };
  async function totMelden(id, wo) {
    const c = ((wo === "st" ? A._st : A._tp) || {}).cands?.find(x => x.i === id); if (!c || !c.w) return;
    const o = { u: c.w, n: c.n, la: c.la, lo: c.lo, an: (me && me.name) || "", at: Date.now() }, k = totKey(c.w);
    const m = LS.get("rt_as_tot", {}); m[k] = o; LS.set("rt_as_tot", m);
    fetch(`${TOTDB()}/${k}.json`, { method: "PUT", body: JSON.stringify(o) }).catch(() => {});
    const back = wo === "st" ? () => stoebern(A._st.c) : () => tagPlan(A._tp.d);
    let cc = ""; try { cc = String((await call(`land?lat=${c.la}&lon=${c.lo}`)).cc || "").toLowerCase(); } catch (e) {}
    const lang = TOT_SPR[cc] || "en", datum = new Date().toLocaleDateString(lang === "en" ? "en-GB" : lang), txt = TOT_TXT[lang](c.n, c.w, datum);
    const osmEl = /^osm:([nwr])(\d+)$/.exec(c.i), elUrl = osmEl ? `https://www.openstreetmap.org/${{ n: "node", w: "way", r: "relation" }[osmEl[1]]}/${osmEl[2]}` : null;
    openSheet("⚠️ Link geht nicht", `<div class="card"><h3 style="font-size:16px">${esc(c.n)}</h3>
      <div class="aline asok">✓ Die Webseite wird bei euch ab jetzt ausgeblendet (Handy und PC) – statt dessen gibt es „🔎 Suchen“.</div>
      <div class="mut small" style="margin:4px 0 10px">${esc(c.w)}</div>
      <h3 style="font-size:16px">Bei OpenStreetMap melden (freiwillig)</h3>
      <div class="small">Der Link stammt aus OpenStreetMap, einer freien Karte, die Freiwillige pflegen. Mit einem Kartenhinweis an dieser Stelle können Leute vor Ort den Link korrigieren oder entfernen – ohne Konto.</div>
      <label>Text (${SPR_NAME[lang]}${cc ? "" : ", Land nicht erkannt"})</label><textarea id="asTotT" rows="5">${esc(txt)}</textarea>
      ${lang !== "de" ? `<details class="small"><summary>Auf Deutsch (zum Verstehen)</summary>${esc(TOT_TXT.de(c.n, c.w, new Date().toLocaleDateString("de-AT")))}</details>` : ""}
      <a class="btn big" style="margin-top:10px" id="asTotGo" href="https://www.openstreetmap.org/note/new#map=19/${c.la}/${c.lo}" target="_blank" rel="noopener">📋 Text kopieren und OpenStreetMap öffnen</a>
      <div class="mut small" style="margin-top:6px">Dort ist die Karte schon an der richtigen Stelle: Text ins Feld einfügen (lange tippen → Einfügen) und selbst auf „Hinweis hinzufügen“ tippen. Die App schickt nichts selbst ab.${elUrl ? ` · <a href="${elUrl}" target="_blank" rel="noopener">Eintrag bei OpenStreetMap ansehen</a>` : ""}</div>
      <button class="btn sec" style="margin-top:12px" data-act="asTotUndo" data-a="${k}">↩️ Doch nicht – Link wieder anzeigen</button></div>`,
      () => { const a = $("#asTotGo"); if (a) a.onclick = () => { const t = $("#asTotT").value; try { navigator.clipboard.writeText(t); toast("📋 Text kopiert – bei OpenStreetMap einfügen"); } catch (e) {} }; }, back);
  }
  async function totUndo(k) {
    const m = LS.get("rt_as_tot", {}); delete m[k]; LS.set("rt_as_tot", m);
    fetch(`${TOTDB()}/${k}.json`, { method: "DELETE" }).catch(() => {});
    toast("↩️ Link wird wieder angezeigt"); if (SHEET_BACK) SHEET_BACK(); else history.back();
  }
  const qChips = q => `<button class="chip ${q.wp ? "on" : ""}" data-act="asQF" data-a="wp">📖 nur mit Wikipedia</button><button class="chip ${q.w ? "on" : ""}" data-act="asQF" data-a="w">🔗 nur mit Webseite</button>`;
  async function stoebern(c) {
    await Promise.race([totLaden(), new Promise(r => setTimeout(r, 1500))]);
    A._st = Object.assign(A._st || { km: 20, filt: "" }, { c });
    const pk = await paketeHandy(), t = A._st, M = t.km * 1000, out = [];
    for (const p of pk) { if (p.bbox && !inBox(c, p.bbox, t.km / 80 + 0.1)) continue; for (const x of p.items) { const m = dist(c, { lat: x.la, lon: x.lo }); if (m <= M) out.push({ ...x, km: m / 1000 }); } }
    const q = qF(); t.cands = out.filter(x => qOk(x, q)).sort((a, b) => a.km - b.km); t.pakete = pk.filter(p => !p.bbox || inBox(c, p.bbox, 0.3)).map(p => p.name);
    const gem = new Set(LS.get("rt_as_ideen", []).map(x => x.aid).filter(Boolean)), kats = [...new Set(t.cands.map(x => x.k))];
    const zeig = t.cands.filter(x => !t.filt || x.k === t.filt).slice(0, 700);
    openSheet("🗺️ Stöbern: " + esc(c.name), `<div class="chips"><span class="mut small" style="align-self:center">Umkreis:</span>${[5, 10, 20, 30, 50].map(k => `<button class="chip ${t.km === k ? "on" : ""}" data-act="asStKm" data-a="${k}">${k} km</button>`).join("")}</div>
      <div class="chips" style="margin-top:4px"><button class="chip ${t.filt ? "" : "on"}" data-act="asStF" data-a="">Alle (${t.cands.length})</button>${kats.map(k => `<button class="chip ${t.filt === k ? "on" : ""}" data-act="asStF" data-a="${k}">${KAT[k] ? KAT[k][0] + " " + KAT[k][1] : k} (${t.cands.filter(x => x.k === k).length})</button>`).join("")}</div>
      <div class="chips" style="margin-top:4px">${qChips(q)}</div>
      <div id="asStMap" style="height:60vh;border-radius:14px;margin:8px 0"></div>
      <div class="small mut">${!t.pakete.length ? "⚠️ Für diese Gegend ist kein Reisepaket am Handy – Mehr → Reiseassistent → Reisepakete." : `${num(t.cands.length)} Ziele bis ${t.km} km aus „${esc(t.pakete.join(", "))}“${zeig.length < t.cands.filter(x => !t.filt || x.k === t.filt).length ? ` – die nächsten ${zeig.length} sind auf der Karte, Filter oder kleineren Umkreis wählen` : ""}. Grün umrandet = schon gemerkt.`}</div>`,
      () => setTimeout(() => { try {
        const m = L.map("asStMap"); L.tileLayer(TILE, { maxZoom: 19, attribution: OSM_ATTR }).addTo(m);
        m.on("popupopen", e => { const el = e.popup.getElement(); if (el) el.querySelectorAll("[data-act]").forEach(btn => { btn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); const f = ACTS[btn.dataset.act]; if (f) f(btn.dataset.a, btn.dataset.b); }; }); });
        const kreis = L.circle([c.lat, c.lon], { radius: M, color: "#0e7c7b", weight: 1, fillOpacity: 0.04 }).addTo(m);
        const h = zuhause(); if (h) L.marker([h.lat, h.lon], { icon: L.divIcon({ className: "asmk", html: "🏠", iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(m).bindPopup("Zuhause");
        for (const x of zeig) {
          const wp = x.wp ? (() => { const [lg, ...r] = x.wp.split(":"); const u = `https://${lg}.wikipedia.org/wiki/${encodeURIComponent(r.join(":").replace(/ /g, "_"))}`; return ` · <a href="${esc(lg === "de" ? u : tr(u))}" target="_blank" rel="noopener">📖 Wikipedia</a>`; })() : "";
          L.marker([x.la, x.lo], { icon: L.divIcon({ className: "asmk", html: gem.has(x.i) ? `<span style="outline:2px solid #2e8b57;border-radius:50%">${KAT[x.k] ? KAT[x.k][0] : "📍"}</span>` : (KAT[x.k] ? KAT[x.k][0] : "📍"), iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(m)
            .bindPopup(`<b>${esc(x.n)}</b><div class="small">${esc(KAT[x.k] ? KAT[x.k][1] : "")} · ${num(x.km, 1)} km von ${esc(c.name)}</div>${x.tx ? `<div class="small" style="margin-top:4px">${esc(x.tx.length > 180 ? x.tx.slice(0, 177) + " …" : x.tx)}</div>` : ""}<div class="small" style="margin-top:6px"><a href="${gmaps(x.la, x.lo)}" target="_blank" rel="noopener">🗺️ Google Maps</a>${x.w ? " · " + webLink(x, "st") : ""}${wp}</div><div style="margin-top:8px">${gem.has(x.i) ? '<span class="small asok">✓ schon bei den Ausflugsideen</span>' : `<button class="btn sm" data-act="asStMerk" data-a="${esc(x.i)}">💡 Merken</button>`}</div>`, { maxWidth: 270 });
        }
        m.fitBounds(kreis.getBounds(), { padding: [10, 10] });
      } catch (e) {} }, 60), () => ideenSheet(true));
  }
  async function idFind() {
    const q = ($("#asIdQ").value || "").trim().toLowerCase(), box = $("#asIdR"); if (q.length < 3) return toast("Mindestens 3 Buchstaben");
    const treffer = []; for (const p of await paketeHandy()) for (const x of p.items) if ((x.n || "").toLowerCase().includes(q) || (x.no || "").toLowerCase().includes(q)) { treffer.push({ n: x.n, la: x.la, lo: x.lo, k: x.k, tx: x.tx, w: x.w, wp: x.wp, aid: x.i, wo: p.name }); if (treffer.length >= 15) break; }
    A._idR = treffer;
    const zeile = (x, i, src) => `<div class="it"><div class="grow"><b>${esc(x.n)}</b><div class="mut small">${esc(KAT[x.k] ? KAT[x.k][1] : "")} · ${esc(x.wo || "")}</div>${x.tx ? `<div class="small">${esc(x.tx.slice(0, 120))}${x.tx.length > 120 ? " …" : ""}</div>` : ""}</div><button class="btn sm" data-act="asIdNeu" data-a="${src}${i}">💡 Merken</button></div>`;
    box.innerHTML = treffer.map((x, i) => zeile(x, i, "p")).join("") + `<button class="btn sm sec" style="margin-top:6px" data-act="asIdWeb">🌐 Im Internet suchen</button>`;
  }
  async function idWeb() {
    const q = ($("#asIdQ").value || "").trim(), box = $("#asIdR"); if (!q) return;
    try { const l = await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=de&q=${encodeURIComponent(q)}`)).json();
      A._idW = l.map(x => ({ n: x.name || x.display_name.split(",")[0], la: +x.lat, lo: +x.lon, k: "", tx: "", wo: x.display_name.split(",").slice(1, 3).join(",") }));
      box.innerHTML = A._idW.map((x, i) => `<div class="it"><div class="grow"><b>${esc(x.n)}</b><div class="mut small">${esc(x.wo)}</div></div><button class="btn sm" data-act="asIdNeu" data-a="w${i}">💡 Merken</button></div>`).join("") || '<div class="mut small">Nichts gefunden.</div>'; }
    catch (e) { box.innerHTML = '<div class="mut small">Suche braucht Netz.</div>'; }
  }
  // aus den angehakten Ideen einen Tagesausflug machen
  async function idAusflug() {
    const l = LS.get("rt_as_ideen", []), pick = l.filter(x => A._iSel && A._iSel.has(x.id)), d = $("#asIdDat").value;
    if (!pick.length) return toast("Zuerst oben Ziele anhaken"); if (!d) return toast("Datum wählen");
    const la = pick.reduce((a, x) => a + x.la, 0) / pick.length, lo = pick.reduce((a, x) => a + x.lo, 0) / pick.length;
    const t = { id: uid(), key: uid(24), title: "🚗 Ausflug " + pick[0].n + (pick.length > 1 ? ` + ${pick.length - 1}` : ""), start: d, end: d, budget: 0, typ: "ausflug", gegend: { lat: +la.toFixed(5), lon: +lo.toFixed(5), name: pick.length === 1 ? pick[0].n : "Gegend " + pick[0].n }, created: Date.now() };
    await put("trips", t); await loadTrips(); await loadTrip(t.id);
    for (const x of pick) { await addPlan({ k: "ort", ti: x.n, note: [KAT[x.k] ? KAT[x.k][1] : "", x.tx || ""].filter(Boolean).join(" – ").slice(0, 300), lat: x.la, lon: x.lo, d, t: Date.now(), src: "idee", aid: x.aid || "idee:" + x.id, url: x.w || null });
      x.geplant = d; try { await fetch(`${IDB()}/${x.id}.json`, { method: "PUT", body: JSON.stringify(x) }); } catch (e) {} }
    LS.set("rt_as_ideen", l); A._iSel = new Set(); closeSheet(); S.tab = "plan"; S.planSeg = "tag"; render(); sync();
    toast(`🚗 Ausflug am ${fmtShort(d)} angelegt mit ${pick.length} Zielen – jetzt „🚗 Ausflug planen“ für Route und Rückkehrzeit.`, 7000);
  }
  // Zuhause suchen (Adresse) oder Standort übernehmen
  async function zhFind() {
    const q = ($("#asZhQ").value || "").trim(), box = $("#asZhR"); if (!q) return;
    box.innerHTML = '<span class="mut">Suche …</span>';
    try { const l = await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=de&q=${encodeURIComponent(q)}`)).json(); A._zh = l;
      box.innerHTML = l.map((x, i) => `<div class="it"><div class="grow small">${esc(x.display_name)}</div><button class="btn sm" data-act="asZhSet" data-a="${i}">Übernehmen</button></div>`).join("") || '<span class="mut">Nichts gefunden – Ort und Straße probieren.</span>'; }
    catch (e) { box.innerHTML = '<span class="mut">Suche braucht Netz.</span>'; }
  }
  function zhSet(i) { const x = A._zh && A._zh[+i]; if (!x) return; A._fz.zuhause = { lat: +x.lat, lon: +x.lon, name: x.display_name.split(",").slice(0, 3).join(",").trim() }; $("#asZhR").innerHTML = `✓ ${esc(A._fz.zuhause.name)} <span class="mut">– unten speichern</span>`; }
  async function zhHier() {
    const box = $("#asZhR"); box.innerHTML = '<span class="mut">📍 Standort wird bestimmt …</span>';
    try { const p = await getPos(); let name = "Zuhause";
      try { const j = await (await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${p.lat}&lon=${p.lon}&accept-language=de`)).json(); if (j && j.display_name) name = j.display_name.split(",").slice(0, 3).join(",").trim(); } catch (e) {}
      A._fz.zuhause = { lat: +(+p.lat).toFixed(6), lon: +(+p.lon).toFixed(6), name }; box.innerHTML = `✓ ${esc(name)} <span class="mut">– unten speichern</span>`; }
    catch (e) { box.innerHTML = '<span class="mut">Standort nicht verfügbar – GPS einschalten oder Adresse suchen.</span>'; }
  }
  const zuhause = () => { const z = fz().zuhause; return z && z.lat != null ? { lat: +z.lat, lon: +z.lon, name: "🏠 " + (z.name || "Zuhause") } : null; };
  function fzRead() { if (!A._fz) A._fz = { vign: [] }; document.querySelectorAll("[data-vg]").forEach(el => { const [i, k] = el.dataset.vg.split("|"); if (A._fz.vign[+i]) A._fz.vign[+i][k] = el.value; }); }
  async function fzSave() {
    const o = {}; document.querySelectorAll("[data-fzf]").forEach(el => { o[el.dataset.fzf] = el.value.trim(); });
    fzRead(); o.vign = A._fz.vign; if (A._fz.zuhause) o.zuhause = A._fz.zuhause; if (fz().drohne) o.drohne = fz().drohne;
    try { LS.set("rt_as_fz2", await call("fahrzeug", o, "PUT")); A.arr = {}; toast("💾 Fahrzeugprofil gespeichert"); history.back(); }
    catch (e) { toast(e.message, 5000); }
  }
  // Höhe/Länge aus einem Quelltext lesen ("2,1 m", "6'6\"", "max. 7 m") und mit dem Fahrzeug vergleichen
  function meterAus(s) {
    s = String(s || "").toLowerCase();
    const ft = s.match(/(\d+)\s*(?:'|ft|feet)\s*(\d+)?\s*(?:"|in)?/); if (ft) return Math.round((+ft[1] * 0.3048 + (+ft[2] || 0) * 0.0254) * 100) / 100;
    const m = s.replace(",", ".").match(/(\d+(?:\.\d+)?)\s*(m\b|meter)/); return m ? +m[1] : null;
  }
  function passtHTML(grenze, eigen, was) {
    if (grenze == null) return "";
    if (!eigen) return ` <span class="aswarn">(dein Fahrzeug: ${was} unbekannt – Fahrzeugprofil ausfüllen)</span>`;
    if (grenze < eigen) return ` <b class="asbad">❌ passt nicht – dein Fahrzeug ${m2(eigen)} m</b>`;
    if (grenze < eigen + 0.1) return ` <b class="aswarn">⚠️ knapp – dein Fahrzeug ${m2(eigen)} m</b>`;
    return ` <span class="asok">✓ passt laut Quelle (${m2(eigen)} m)</span>`;
  }

  /* ---------- Funktion 6: Versorgung und Rhythmus ---------- */
  const VERS = { wasser: ["💧", "Wasser aufgefüllt", "Aufgefüllt"], abwasser: ["🚽", "Abwasser geleert", "Geleert"], einkauf: ["🛒", "Eingekauft", "Eingekauft"] };
  const versLast = typ => S.plan.filter(p => p.k === "vers" && p.typ === typ && !p.del).map(p => p.am).sort().pop() || null;
  function rhythm(d) {
    const prev = nachtP(prevDay(d));
    const wild = !!(prev && prev.spot.art === "frei"), f = fz(), le = versLast("einkauf");
    return { keinFrei: wild, brauchtDusche: wild, einkauf: !le || diffDays(le, d) >= (+f.einkaufTage || 2), prev, lastEinkauf: le };
  }
  function versHTML() {
    const f = fz(), d0 = today();
    const row = typ => { const last = versLast(typ), n = last ? diffDays(last, d0) : null, lim = typ === "einkauf" ? (+f.einkaufTage || 2) : (+f.wasserTage || 3), [ic, , btn] = VERS[typ];
      const txt = n == null ? "noch nicht bestätigt" : n === 0 ? "heute" : n === 1 ? "gestern" : `vor ${n} Tagen`;
      const warn = n != null && n >= lim;
      return `<div class="row small" style="margin-top:6px"><span class="grow ${warn ? "aswarn" : ""}">${ic} ${typ === "wasser" ? "Frischwasser" : typ === "abwasser" ? "Abwasser" : "Einkauf"}: ${txt}${warn ? " – fällig!" : ""}</span><button class="btn sm ${warn ? "warn" : "sec"}" data-act="asVers" data-a="${typ}">${ic} ${btn}</button></div>`; };
    return `<div class="card"><h3 style="font-size:16px">🚐 Versorgung</h3>${row("wasser")}${row("abwasser")}${row("einkauf")}</div>`;
  }
  async function versSet(typ) { await addPlan({ k: "vers", typ, am: today(), t: Date.now(), ti: VERS[typ][0] + " " + VERS[typ][1] }); toast(VERS[typ][0] + " " + VERS[typ][1] + " – gemerkt"); render(); }
  function marktHTML(set) {
    if (!set.markt) return "";
    const so = set.day && dayDate(set.day).getDay() === 0;
    return `<div class="card"><h3 style="font-size:16px">🛒 Einkauf fällig – Supermärkte in der Nähe</h3>${so ? `<div class="aswarn small">⚠️ ${fmtShort(set.day)} ist ein Sonntag – Öffnungszeiten genau prüfen.</div>` : ""}
      ${set.markt.length ? set.markt.map(m => `<div class="aline">🛒 <b>${esc(m.name)}</b>${m.marke && m.marke !== m.name ? " (" + esc(m.marke) + ")" : ""} · Luftlinie ${num(m.luft, 1)} km<br><span class="small">Öffnungszeiten: ${m.oeffnung ? esc(m.oeffnung) : '<span class="mut">nicht gefunden</span>'} <span class="asrc">(Quelle: OpenStreetMap, ${fmtDate(set.items[0] && set.items[0].abruf)}; Feiertage beachten)</span></span> · <a href="${gmaps(m.lat, m.lon)}" target="_blank" rel="noopener">🗺️ Google Maps</a></div>`).join("") : '<div class="mut small">Kein Supermarkt im Umkreis bei OpenStreetMap gefunden.</div>'}</div>`;
  }

  /* ---------- Funktion 8: Fähren und Ticket-Ablage ---------- */
  const ferries = () => S.plan.filter(p => p.k === "buch" && p.typ === "faehre" && !p.del).sort((a, b) => (a.d || "").localeCompare(b.d || "") || (a.zeit || "").localeCompare(b.zeit || ""));
  const ferryOn = d => ferries().filter(f => f.d === d);
  // Ankunftstag: gespeicherter Tag, wenn er 0–2 Tage nach der Abfahrt liegt; sonst (Tippfehler, z. B. falsches Jahr) aus den Uhrzeiten: Ankunft früher als Abfahrt = nächster Tag
  const ankD = f => { const a = f.ankunftD, d = f.d; if (!d) return a || ""; if (a && a >= d && diffDays(d, a) <= 2) return a; return f.ankunftZeit && f.zeit && f.ankunftZeit < f.zeit ? plusTage(d, 1) : d; };
  const ferryAn = d => ferries().find(f => f.ziel && f.ziel.lat != null && ankD(f) === d); // Fähre, die an diesem Tag ankommt (mit Ankunftshafen)
  function buchHTML() {
    const fs = ferries();
    return mailBoxHTML() + `<div class="card"><h3>⛴️ Fähren</h3>${fs.map(f => `<div class="it" style="align-items:flex-start"><div class="grow"><b>${esc(f.strecke || f.ti)}</b>
        <div class="small">${f.d ? fmtDay(f.d, { weekday: "short", day: "numeric", month: "short" }) : "kein Datum"} · Abfahrt ${esc(f.zeit || "?")}${f.checkin ? ` · Check-in bis ${hm(toMin(f.zeit) - f.checkin)}` : ""}${f.hafen ? " · ab " + esc(f.hafen.name) : ""}</div>
        <div id="asF_${f.id}" class="small mut">…</div>
        <div class="row" style="margin-top:6px">${(f.tk || []).length ? `<button class="btn sm" data-act="asShowTk" data-a="${f.id}">🎫 Ticket zeigen</button>` : ""}<button class="btn sm sec" data-act="asFerry" data-a="${f.id}">✏️ Bearbeiten</button>${f.hafen ? `<a class="btn sm sec" href="${gmaps(f.hafen.lat, f.hafen.lon)}" target="_blank" rel="noopener">🗺️ Zum Hafen</a>` : ""}</div></div></div>`).join("") || '<div class="mut small">Noch keine Fähre eingetragen.</div>'}
      <button class="btn sec" style="margin-top:8px" data-act="asFerry">＋ Fähre eintragen</button>
      <h3 style="margin-top:16px">🏕️ Platz selbst gefunden?</h3><div class="mut small">Z. B. in Campercontact: dort auf „Teilen“ → „Reisetagebuch“ – oder hier von Hand eintragen. Danach gibt es den Buchungstext.</div>
      <button class="btn sec" style="margin-top:8px" data-act="asHand">＋ Platz übernehmen</button>
      <div class="mut small" style="margin-top:6px">Bei jeder Buchung kannst du mit 📎 Tickets (Foto, Screenshot, PDF) anhängen – sie liegen im Handy und privat am Heimserver, nie bei Freunden.</div></div>`;
  }
  async function mountBuch() { ensureTickets(); mountMailBox(); for (const f of ferries()) { const el = document.getElementById("asF_" + f.id); if (!el) continue; const r = await ferryCheck(f).catch(() => null); const e2 = document.getElementById("asF_" + f.id); if (e2) e2.innerHTML = ferryHTML(r); } }
  function ferrySheet(id) {
    const f = id ? S.plan.find(p => p.id === id) : { checkin: 30, puffer: 15 }, v = fz();
    A._ferry = { hafen: f.hafen || null, start: f.start || null, ziel: f.ziel || null, id: id || null };
    const copy = (label, val) => val ? `<div class="row small" style="margin-top:4px"><span class="grow">${label}: <b>${esc(val)}</b></span><button class="btn sm sec" data-act="asCopyTxt" data-a="${esc(val)}">📋</button></div>` : "";
    openSheet(id ? "⛴️ Fähre bearbeiten" : "⛴️ Fähre eintragen", `<div class="card">
      <label>Strecke</label><input id="asFS" value="${esc(f.strecke || "")}" placeholder="z. B. Uig → Tarbert">
      <label>Fährgesellschaft</label><input id="asFB" value="${esc(f.betreiber || "")}" placeholder="z. B. CalMac">
      <div class="row"><div class="grow"><label>Datum</label><input id="asFD" type="date" value="${esc(f.d || "")}"></div><div><label>Abfahrt</label><input id="asFZ" type="time" style="width:130px;min-height:46px" value="${esc(f.zeit || "")}"></div></div>
      <label>Abfahrtshafen</label><div class="row"><input class="grow" id="asFH" value="${esc(f.hafen ? f.hafen.name : "")}" placeholder="z. B. Uig"><button class="btn sm" data-act="asFHafen">Suchen</button></div><div id="asFHR" class="list"></div>
      <label>Ankunftshafen</label><div class="row"><input class="grow" id="asFAz" value="${esc(f.ziel ? f.ziel.name : "")}" placeholder="z. B. Hull"><button class="btn sm" data-act="asFZiel">Suchen</button></div><div id="asFAzR" class="list"></div>
      <div class="row"><div class="grow"><label>Ankunft</label><select id="asFAd">${["am selben Tag", "am nächsten Tag (Nachtfähre)", "2 Tage später"].map((t, i) => `<option value="${i}" ${(f.d ? diffDays(f.d, ankD(f)) : 0) === i ? "selected" : ""}>${t}</option>`).join("")}</select></div><div><label>um</label><input id="asFAt" type="time" style="width:130px;min-height:46px" value="${esc(f.ankunftZeit || "")}"></div></div>
      <div class="mut small">Damit prüft die App auch die Strecke nach der Fähre (Länder, Maut, Engstellen) und rechnet die Ankunft am nächsten Platz ab dem Hafen. Nachtfähre: Ankunftstag ist der nächste Tag.</div>
      <label>Losfahren von (optional)</label><div class="row"><input class="grow" id="asFSt" value="${esc(f.start ? f.start.name : "")}" placeholder="z. B. Venlo"><button class="btn sm" data-act="asFStart">Suchen</button></div><div id="asFStR" class="list"></div>
      <div class="mut small">Für „spätestens losfahren“. Leer lassen, wenn ein Übernachtungsplatz für die Nacht davor eingetragen ist.</div>
      <div class="row"><div class="grow"><label>Check-in-Frist (Min vorher)</label><input id="asFC" type="number" inputmode="numeric" value="${esc(f.checkin ?? 30)}"></div><div class="grow"><label>Puffer (Min)</label><input id="asFP" type="number" inputmode="numeric" value="${esc(f.puffer ?? 15)}"></div></div>
      <div class="row"><div class="grow"><label>Preis (optional)</label><input id="asFPr" value="${esc(f.preis || "")}" placeholder="z. B. £58"></div><div class="grow"><label>Buchungsnummer</label><input id="asFN" value="${esc(f.nr || "")}"></div></div>
      <label>Webseite / Statusseite der Fährgesellschaft</label><input id="asFU" value="${esc(f.url || "")}" placeholder="https://…">
      <button class="btn big" style="margin-top:12px" data-act="asFerrySave">💾 Speichern</button>${id ? `<button class="x" style="margin-top:10px" data-act="asFerryDel" data-a="${id}">Fähre löschen</button>` : ""}</div>
      <div class="card"><h3>🚐 Für die Fährbuchung</h3><div class="mut small">Fährpreise hängen oft von der Länge ab – zum Einfügen auf der Seite der Fährgesellschaft:</div>
        ${copy("Länge", v.laenge ? m2(v.laenge) + " m" : "")}${copy("Höhe", v.hoehe ? m2(v.hoehe) + " m" : "")}${copy("Kennzeichen", v.kennzeichen)}${copy("Fahrzeug", [v.marke, v.modell].filter(Boolean).join(" ") || v.art)}
        ${!v.laenge || !v.hoehe ? '<div class="aswarn small">Länge oder Höhe fehlt im Fahrzeugprofil.</div>' : ""}</div>
      ${id ? tkCardHTML(f) : '<div class="mut small">Tickets kannst du nach dem Speichern anhängen.</div>'}`);
  }
  async function ferrySave() {
    const g = id => $("#" + id).value.trim(), id = A._ferry.id;
    const strecke = g("asFS"), d = g("asFD"), zeit = g("asFZ");
    if (!strecke || !d || !zeit) return toast("Strecke, Datum und Abfahrt bitte ausfüllen");
    const ds = days(); if (ds.length && !ds.includes(d) && !confirm(`Das Datum ${fmtDay(d)} liegt nicht in der Reise (${fmtDay(ds[0])} – ${fmtDay(ds[ds.length - 1])}). Trotzdem speichern?`)) return;
    const o = { strecke, betreiber: g("asFB"), d, zeit, hafen: A._ferry.hafen && A._ferry.hafen.name === g("asFH") ? A._ferry.hafen : (g("asFH") ? { name: g("asFH") } : null),
      ziel: A._ferry.ziel && A._ferry.ziel.name === g("asFAz") && A._ferry.ziel.lat != null ? A._ferry.ziel : (g("asFAz") ? { name: g("asFAz") } : null), ankunftD: plusTage(d, +g("asFAd") || 0), ankunftZeit: g("asFAt") || "",
      start: A._ferry.start && A._ferry.start.name === g("asFSt") && A._ferry.start.lat != null ? A._ferry.start : null,
      checkin: Math.max(0, +g("asFC") || 0), puffer: Math.max(0, +g("asFP") || 0), preis: g("asFPr"), nr: g("asFN"), url: /^https?:\/\//.test(g("asFU")) ? g("asFU") : "" };
    o.ti = "⛴️ " + strecke + " " + zeit; o.note = [o.betreiber, o.checkin ? `Check-in ${o.checkin} Min vorher` : "", o.nr ? "Nr. " + o.nr : "", o.preis].filter(Boolean).join(" · ");
    let p;
    if (id) { p = S.plan.find(x => x.id === id); Object.assign(p, o); await put("plan", p); } else p = await addPlan({ k: "buch", typ: "faehre", t: Date.now(), tk: [], ...o });
    if (o.hafen && o.hafen.lat == null) toast("Hafen ohne Position gespeichert – für die Fahrzeit bitte über „Suchen“ wählen", 5000); else toast("⛴️ Fähre gespeichert");
    ferrySheet(p.id);
  }

  // Tickets: Foto/Screenshot/PDF; PDFs werden beim Anhängen in Bilder umgewandelt, damit der QR-Code offline sicher angezeigt werden kann
  let PDFJS = null;
  async function pdfjs() {
    if (PDFJS) return PDFJS;
    const v = "4.10.38", m = await import(`https://cdn.jsdelivr.net/npm/pdfjs-dist@${v}/build/pdf.min.mjs`);
    m.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${v}/build/pdf.worker.min.mjs`;
    return PDFJS = m;
  }
  async function pdfPages(blob) {
    const lib = await pdfjs(), doc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise, out = [];
    for (let i = 1; i <= Math.min(doc.numPages, 4); i++) {
      const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 2.5 }), c = document.createElement("canvas");
      c.width = vp.width; c.height = vp.height; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      await pg.render({ canvasContext: g, viewport: vp }).promise; out.push(await new Promise(r => c.toBlob(r, "image/png")));
    }
    return out;
  }
  function tkCardHTML(p) {
    return `<div class="card"><h3>🎫 Tickets</h3><div class="list">${(p.tk || []).map(t => `<div class="it"><div class="grow" data-act="asShowTk" data-a="${p.id}" data-b="${t.id}" style="cursor:pointer">${t.mime === "application/pdf" ? "📄" : "🖼️"} ${esc(t.name || "Ticket")}<div class="mut small">${num((t.size || 0) / 1024)} KB · antippen zum Zeigen</div></div><button class="x" data-act="asTkDel" data-a="${p.id}" data-b="${t.id}">✕</button></div>`).join("") || '<div class="mut small">Noch kein Ticket angehängt.</div>'}</div>
      <label class="btn sec" style="margin-top:8px;display:inline-block;color:var(--ink)">📎 Ticket anhängen (Foto, Screenshot, PDF)<input type="file" accept="image/*,application/pdf" multiple hidden data-astk="${p.id}"></label>
      <div class="mut small" style="margin-top:6px">Liegt im Handy (ohne Netz verfügbar) und als Sicherung privat am Heimserver. Wird nie mit Freunden geteilt.</div></div>`;
  }
  function tkSheet(planId) { const p = S.plan.find(x => x.id === planId); if (!p) return; openSheet("🎫 Tickets", `<div class="mut small" style="margin-bottom:8px">${esc(p.ti)}</div>${tkCardHTML(p)}`); }
  async function tkAdd(planId, files) {
    const p = S.plan.find(x => x.id === planId); if (!p) return;
    p.tk = p.tk || [];
    for (const f of files) {
      if (!/^image\/|application\/pdf/.test(f.type)) { toast("Nur Fotos oder PDF"); continue; }
      if (f.size > 15 * 1024 * 1024) { toast("Datei zu groß (max. 15 MB)"); continue; }
      const id = uid(16), rec = { id, trip: S.trip.id, planId, name: f.name || "Ticket", mime: f.type, blob: f, pages: [], at: Date.now(), up: 0 };
      if (f.type === "application/pdf") { try { rec.pages = await withProg("📄 Ticket vorbereiten", "PDF wird für die Offline-Anzeige in Bilder umgewandelt …", () => pdfPages(f), 10, "dauert meist ein paar Sekunden"); } catch (e) { toast("PDF-Vorschau ging nicht (Netz nötig) – das Original ist gespeichert", 5000); } }
      await ADB.put("tickets", rec);
      p.tk.push({ id, name: rec.name, mime: rec.mime, size: f.size });
    }
    await put("plan", p);
    uploadTickets();
    if (A._ferry && A._ferry.id === planId) ferrySheet(planId); else tkSheet(planId);
    toast("🎫 Ticket gespeichert");
  }
  async function uploadTickets() {
    if (!SRV || !navigator.onLine) return;
    let list = []; try { list = await ADB.tx("tickets", "readonly", o => o.index("trip").getAll(S.trip.id)); } catch (e) { return; }
    for (const t of list.filter(x => !x.up)) {
      try {
        const r = await fetch(aurl(`ticket?id=${t.id}&mime=${encodeURIComponent(t.mime)}&name=${encodeURIComponent(t.name)}&plan=${t.planId}`), { method: "PUT", body: t.blob });
        if (r.ok) { t.up = 1; await ADB.put("tickets", t); }
      } catch (e) {}
    }
  }
  // Tickets vom anderen Handy holen (liegen dann auch hier offline)
  async function ensureTickets() {
    if (!SRV || !navigator.onLine || !S.trip) return;
    for (const p of S.plan.filter(x => x.k === "buch" && (x.tk || []).length && !x.del)) for (const t of p.tk) {
      const have = await ADB.get("tickets", t.id).catch(() => null); if (have) continue;
      try {
        const r = await fetch(aurl("ticket?id=" + t.id)); if (!r.ok) continue;
        const blob = await r.blob(), rec = { id: t.id, trip: S.trip.id, planId: p.id, name: t.name, mime: t.mime, blob, pages: [], at: Date.now(), up: 1 };
        if (t.mime === "application/pdf") try { rec.pages = await pdfPages(blob); } catch (e) {}
        await ADB.put("tickets", rec);
      } catch (e) {}
    }
    uploadTickets();
  }
  async function tkDel(planId, tid) {
    if (!confirm("Ticket entfernen? (Am Heimserver bleibt eine Sicherheitskopie im Ordner „geloescht“.)")) return;
    const p = S.plan.find(x => x.id === planId); p.tk = (p.tk || []).filter(t => t.id !== tid); await put("plan", p);
    await ADB.del("tickets", tid).catch(() => {}); call("ticket?id=" + tid, undefined, "DELETE").catch(() => {});
    if (A._ferry && A._ferry.id === planId) ferrySheet(planId); else tkSheet(planId);
  }
  // Herzeig-Ansicht: Vollbild, weiß, ohne Menüs, Bildschirm bleibt an
  let showLock = null;
  async function showTk(planId, tid) {
    const p = S.plan.find(x => x.id === planId); if (!p || !(p.tk || []).length) return toast("Kein Ticket angehängt");
    const ids = tid ? [tid] : p.tk.map(t => t.id), parts = [];
    for (const id of ids) {
      const t = await ADB.get("tickets", id).catch(() => null);
      if (!t) { parts.push(`<div class="asshowmsg">Ticket „${esc((p.tk.find(x => x.id === id) || {}).name || "")}“ liegt nicht auf diesem Handy – mit Netz wird es vom Heimserver geholt.</div>`); continue; }
      const imgs = t.mime === "application/pdf" ? t.pages : [t.blob];
      if (imgs.length) for (const b of imgs) parts.push(`<img src="${URL.createObjectURL(b)}" alt="Ticket">`);
      else parts.push(`<div class="asshowmsg">PDF ohne Vorschau.</div>`);
      if (t.mime === "application/pdf") parts.push(`<button class="btn sec" data-act="asTkOrig" data-a="${t.id}">📄 Original-PDF öffnen</button>`);
    }
    let el = document.getElementById("asShow"); if (!el) { el = document.createElement("div"); el.id = "asShow"; document.body.appendChild(el); }
    el.innerHTML = `<div class="asshowbar"><b>${esc(p.ti)}</b><button class="btn sm" data-act="asShowClose">✕ Schließen</button></div><div class="asshowbody">${parts.join("")}</div><div class="asshowhint">Tipp: Bildschirm-Helligkeit ganz hochdrehen – das kann die App nicht selbst.</div>`;
    el.style.display = "block"; history.pushState({ asShow: 1 }, "");
    try { await document.documentElement.requestFullscreen(); } catch (e) {}
    try { showLock = await navigator.wakeLock.request("screen"); } catch (e) {}
  }
  function showClose(fromPop) {
    const el = document.getElementById("asShow"); if (!el || el.style.display !== "block") return false;
    el.style.display = "none"; el.innerHTML = ""; if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (showLock) { showLock.release().catch(() => {}); showLock = null; }
    if (!fromPop && history.state && history.state.asShow) history.back();
    return true;
  }
  // Zurück-Taste schließt zuerst die Herzeig-Ansicht (dieser Hörer läuft vor dem der Haupt-App)
  window.addEventListener("popstate", ev => { if (showClose(true)) ev.stopImmediatePropagation(); });
  async function tkOrig(id) { const t = await ADB.get("tickets", id).catch(() => null); if (t) window.open(URL.createObjectURL(t.blob), "_blank"); }

  /* ---------- Funktion 14: Grobroute, Fixtermine, Rückwärtsrechnen ---------- */
  const sections = () => S.plan.filter(p => p.k === "abschn" && !p.del).sort((a, b) => (a.von || "").localeCompare(b.von || ""));
  const sectionOn = d => sections().find(s => s.von <= d && d <= s.bis);
  function routeHTML() {
    const t = S.trip, sec = sections(), fs = ferries().filter(f => f.d);
    const ev = [...sec.map(s => ({ d: s.von, s })), ...fs.map(f => ({ d: f.d, f }))].sort((a, b) => a.d.localeCompare(b.d) || (a.f ? -1 : 1));
    // freie Tage zwischen den Fixterminen
    const marks = [t.start, ...fs.map(f => f.d), ymd(new Date(dayDate(t.end).getTime() + 864e5))], gaps = [];
    for (let i = 0; i < marks.length - 1; i++) {
      const a = marks[i], b = marks[i + 1]; if (b <= a) continue; const total = diffDays(a, b);
      let used = 0; const names = [];
      for (const s of sec) { const from = s.von > a ? s.von : a, to = s.bis < b ? s.bis : ymd(new Date(dayDate(b).getTime() - 864e5)); if (to >= from) { const n = diffDays(from, to) + 1; used += n; names.push(`${s.ti} ${n}`); } }
      const label = (i === 0 ? "Reisebeginn" : "⛴️ " + (fs[i - 1].strecke || "Fähre")) + " → " + (i === marks.length - 2 ? "Reiseende" : "⛴️ " + (fs[i].strecke || "Fähre"));
      gaps.push(`<div class="small" style="margin-top:4px">${esc(label)}: <b>${total} Tage</b>${names.length ? " – verplant: " + esc(names.join(" + ")) : ""} → ${total - used > 0 ? `<b>${total - used} frei</b>` : total - used === 0 ? "alles verplant" : `<b class="aswarn">${used - total} Tag(e) zu viel</b>`}</div>`);
    }
    return `<div class="card"><h3>🗺️ Grobroute</h3>
      ${ev.map(e => e.s ? `<div class="it"><div class="grow" data-act="asSec" data-a="${e.s.id}" style="cursor:pointer"><b>📍 ${esc(e.s.ti)}</b><div class="mut small">${fmtShort(e.s.von)} – ${fmtShort(e.s.bis)} · ${diffDays(e.s.von, e.s.bis) + 1} Tage${e.s.note ? " · " + esc(e.s.note) : ""}</div></div><span class="aschev" data-act="asSec" data-a="${e.s.id}">›</span></div>`
        : `<div class="it"><div class="grow"><b>⛴️ ${esc(e.f.strecke || e.f.ti)}</b> <span class="akat">fix</span><div class="mut small">${fmtDay(e.f.d, { weekday: "short", day: "numeric", month: "short" })} · ${esc(e.f.zeit || "")}${e.f.hafen ? " · ab " + esc(e.f.hafen.name) : ""}${e.f.ziel ? " → " + esc(e.f.ziel.name) + (e.f.ankunftZeit ? " an " + (ankD(e.f) !== e.f.d ? fmtShort(ankD(e.f)) + " " : "") + esc(e.f.ankunftZeit) : "") : ""}</div><div id="asR_${e.f.id}" class="small mut"></div></div></div>`).join("") || '<div class="mut small">Teil die Reise in Gebiete mit Zeitraum ein (z. B. „Isle of Skye, 3 Tage“). Fähren aus „Buchung“ erscheinen hier als feste Termine.</div>'}
      ${gaps.length && (sec.length || fs.length) ? `<div style="margin-top:8px">${gaps.join("")}</div>` : ""}
      <div class="row" style="margin-top:8px"><button class="btn sec" data-act="asSec">＋ Abschnitt (Gebiet)</button><button class="btn sec" data-act="asKor">🌍 Länder &amp; Maut prüfen</button></div>
      ${korHTML()}${vignWarnings()}</div>`;
  }
  async function mountRoute() { for (const f of ferries().filter(f => f.d)) { const el = document.getElementById("asR_" + f.id); if (!el) continue; const r = await ferryCheck(f).catch(() => null); const e2 = document.getElementById("asR_" + f.id); if (e2) e2.innerHTML = ferryHTML(r); } }
  function secSheet(id) {
    const s = id ? S.plan.find(p => p.id === id) : { von: defaultDay(), bis: defaultDay() };
    A._sec = { id: id || null, ort: s.lat != null ? { name: s.ti, lat: s.lat, lon: s.lon, cc: s.cc } : null };
    const opts = sel => days().map(d => `<option value="${d}" ${d === sel ? "selected" : ""}>${fmtDay(d, { weekday: "short", day: "numeric", month: "short" })}</option>`).join("");
    openSheet(id ? "📍 Abschnitt bearbeiten" : "📍 Abschnitt eintragen", `<div class="card">
      <label>Gebiet (Ortsname)</label><div class="row"><input class="grow" id="asSO" value="${esc(s.ti || "")}" placeholder="z. B. Isle of Skye, Äußere Hebriden"><button class="btn sm" data-act="asSecFind">Suchen</button></div><div id="asSOR" class="list"></div>
      <div class="row"><div class="grow"><label>von</label><select id="asSV">${opts(s.von)}</select></div><div class="grow"><label>bis</label><select id="asSB">${opts(s.bis)}</select></div></div>
      <label>Notiz (optional)</label><input id="asSN" value="${esc(s.note || "")}">
      <button class="btn big" style="margin-top:12px" data-act="asSecSave">💾 Speichern</button>${id ? `<button class="x" style="margin-top:10px" data-act="asSecDel" data-a="${id}">Abschnitt löschen</button>` : ""}
      <div class="mut small" style="margin-top:8px">Vorschläge für einen Tag in diesem Zeitraum beziehen sich dann auf dieses Gebiet.</div></div>`);
  }
  async function secSave() {
    const ti = $("#asSO").value.trim(), von = $("#asSV").value, bis = $("#asSB").value;
    if (!ti) return toast("Gebiet eingeben"); if (bis < von) return toast("„bis“ liegt vor „von“");
    const o = A._sec.ort && A._sec.ort.name === ti ? A._sec.ort : null;
    const rec = { ti, von, bis, note: $("#asSN").value.trim(), lat: o ? o.lat : null, lon: o ? o.lon : null, cc: o ? o.cc : null };
    if (A._sec.id) { const p = S.plan.find(x => x.id === A._sec.id); Object.assign(p, rec); await put("plan", p); } else await addPlan({ k: "abschn", t: Date.now(), ...rec });
    if (!o) toast("Gespeichert – ohne Position (für Vorschläge bitte über „Suchen“ wählen)", 5000); else toast("📍 Abschnitt gespeichert");
    history.back();
  }
  // Rückwärts rechnen: späteste Abfahrt = Fähre − Check-in − Puffer − Fahrzeit zum Hafen; dazu Abgleich mit dem Tagesplan
  async function ferryCheck(f) {
    if (!f.hafen || f.hafen.lat == null) return { state: "nohafen" };
    const dep = toMin(f.zeit); if (dep == null || !f.d) return { state: "nozeit" };
    const isToday = f.d === today();
    const prev = nachtP(prevDay(f.d));
    let start = isToday ? lastPos() : null, from = isToday && start ? "deinem Standort" : null;
    if (!start && f.start && f.start.lat != null) { start = f.start; from = f.start.name; }
    if (!start && prev) { start = prev.spot; from = prev.spot.name; }
    if (!start) { const sec = S.plan.find(p => p.k === "abschn" && !p.del && p.lat != null && p.von <= prevDay(f.d) && p.bis >= prevDay(f.d)); if (sec) { start = sec; from = sec.ti + " (Abschnitt)"; } }
    if (!start) { const h = heimStart(f.d); if (h) { start = h; from = "Zuhause"; } }
    if (!start) return { state: "nostart", f };
    const sights = S.plan.filter(p => p.k === "ort" && p.d === f.d && p.lat != null && !p.del && !(isToday && p.done)).sort((a, b) => ordCmp(a, b));
    let direct, plan = null;
    try { direct = await legTimes([start, f.hafen], true); } catch (e) { return { state: "nozeit2", why: e.message }; }
    if (!direct || !direct[0]) return { state: "nozeit2", why: "Fahrzeit unbekannt" };
    const pz = pausen(direct[0].min), latest = dep - (f.checkin || 0) - (f.puffer || 0) - direct[0].min - pz;
    if (sights.length) { try { const legs = await legTimes([start, ...sights.filter(p => !nachFaehre(ferryTag(f.d), p)).map(navPt), f.hafen], true); if (legs && legs.every(Boolean)) { const t0 = toMin(LS.get(`rt_as_abf_${S.trip.id}_${f.d}`, "09:30")) || 570, visit = +fz().besuch || 90; plan = { at: t0 + legs.reduce((a, x) => a + x.min, 0) + pausen(legs.reduce((a, x) => a + x.min, 0)) + visit * sights.length, n: sights.length }; } } catch (e) {} }
    const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
    return { state: "ok", f, latest, drive: direct[0].min, pz, from, isToday, knapp: isToday && nowMin > latest - 30, zuSpaet: isToday && nowMin > latest, plan, planZuSpaet: plan && plan.at > dep - (f.checkin || 0) };
  }
  function ferryHTML(r) {
    if (!r) return "";
    if (r.state === "nohafen") return `<span class="mut">Späteste Abfahrt: unbekannt – Hafen über „Bearbeiten → Suchen“ wählen</span>`;
    if (r.state === "nostart") return `<span class="mut">Späteste Abfahrt: unbekannt – Startpunkt fehlt: bei der Fähre „Losfahren von“ eintragen (✏️) oder einen Platz für die Nacht davor buchen</span>`;
    if (r.state !== "ok") return `<span class="mut">Späteste Abfahrt: unbekannt (${esc(r.why || "Fahrzeit fehlt")})</span>`;
    const head = r.zuSpaet ? `<b class="asbad">⚠️ Eigentlich schon zu spät – sofort losfahren und bei der Fährgesellschaft melden!</b>` : r.knapp ? `<b class="aswarn">⚠️ Knapp – jetzt losfahren!</b> ` : "";
    return `${head}🕐 Spätestens um <b>${hm(Math.max(0, r.latest))}</b> losfahren <span class="asrc">(${fmtMin(r.drive)} Fahrt${r.pz ? ` + ${r.pz} Min Pausen` : ""} ab ${esc(r.from || "Start")}, höchstens ${fz().vmax || 115} km/h, Check-in ${r.f.checkin || 0} Min, Puffer ${r.f.puffer || 0} Min; Fahrzeit openrouteservice)</span>`
      + (r.plan ? (r.planZuSpaet ? `<div class="asbad">❌ Der Tagesplan (${r.plan.n} Ziel/e) passt nicht vor die Fähre – Ankunft am Hafen erst ca. ${hm(r.plan.at)}.</div>` : `<div class="asok">✓ Tagesplan passt: am Hafen ca. ${hm(r.plan.at)}</div>`) : "");
  }

  /* ---------- Funktion 13: Werkstatt in der Nähe ---------- */
  function ohOpen(s, now = new Date()) { // einfache Auswertung der OpenStreetMap-Öffnungszeiten; null = nicht sicher auswertbar
    if (!s) return null; s = s.trim(); if (s === "24/7") return true;
    const D = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"], wd = now.getDay(), cur = now.getHours() * 60 + now.getMinutes();
    let res = false, matched = false;
    for (const rule of s.split(/\s*;\s*/)) {
      if (!rule) continue; if (/PH|SH|week|easter|\d{4}|[A-Z][a-z]{2}\s\d/.test(rule)) return null;
      const m = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)?\s*(.*)$/); if (!m) return null;
      let daysOk = !m[1];
      if (m[1]) for (const part of m[1].split(",").filter(Boolean)) { const [a, b] = part.split("-"), ia = D.indexOf(a), ib = b ? D.indexOf(b) : ia; if (ia < 0 || ib < 0) return null; for (let i = ia; ; i = (i + 1) % 7) { if (i === wd) daysOk = true; if (i === ib) break; } }
      if (!daysOk) continue; matched = true;
      const times = m[2].trim(); if (times === "off" || times === "closed") { res = false; continue; }
      let any = false; for (const tr2 of times.split(",")) { const t = tr2.trim().match(/^(\d\d):(\d\d)-(\d\d):(\d\d)$/); if (!t) return null; const a = +t[1] * 60 + +t[2], b = +t[3] * 60 + +t[4]; if (cur >= a && cur < (b <= a ? b + 1440 : b)) any = true; }
      res = any;
    }
    return matched ? res : false;
  }
  async function werkSheet() {
    const f = fz(), last = LS.get("rt_as_werk", null);
    const hint = `<div class="card note small">🚐 Dein Fahrzeug: ${m2(f.hoehe)} m hoch, ${m2(f.laenge)} m lang${f.marke ? ", " + esc(f.marke) + " " + esc(f.modell || "") : ""} – beim Anruf sagen, damit die Hallentür passt.</div>`;
    openSheet("🔧 Werkstatt in der Nähe", hint + `<div id="asWerkL"><div class="card mut">📍 Standort wird bestimmt …</div></div>`);
    const draw = (r, offline) => { const el = $("#asWerkL"); if (!el) return; el.innerHTML = (offline ? `<div class="card note small">⚠️ ${esc(offline)}${r.paket ? ":" : ` – zuletzt gespeicherte Suche vom ${fmtDT(r.at)}:`}</div>` : "")
      + (r.items.length ? r.items.map(w => { const op = ohOpen(w.oeffnung); return `<div class="card ascard"><div class="row">${w.ford ? '<span class="akat">✅ Ford/Transit</span>' : w.lkw ? '<span class="akat">🚚 Transporter/LKW</span>' : '<span class="akat">🔧 Werkstatt</span>'}<span class="grow"></span><span data-sk="${esc(w.id)}" class="small mut">${starWerk(w)}</span></div>
        <h3 style="margin:6px 0 2px">${esc(w.name)}</h3>
        <div class="aline">📏 ${w.fahrt ? `${num(w.fahrt.km, 1)} km · 🚗 ${fmtMin(w.fahrt.min)}` : `Luftlinie ${num(w.luft, 1)} km · <span class="mut">Fahrzeit unbekannt</span>`}</div>
        <div class="aline">🕐 ${w.oeffnung ? `${op === true ? '<b class="asok">jetzt offen</b>' : op === false ? '<b class="asbad">jetzt geschlossen</b>' : '<span class="mut">offen/geschlossen unbekannt</span>'} · ${esc(w.oeffnung)}` : '<span class="mut">Öffnungszeiten nicht gefunden</span>'} <span class="asrc">(OpenStreetMap)</span></div>
        <div class="row" style="margin-top:8px">${w.telefon ? `<a class="btn sm" href="tel:${esc(w.telefon.replace(/[^\d+]/g, ""))}">📞 ${esc(w.telefon)}</a>` : '<span class="mut small">Telefon nicht gefunden</span>'}<a class="btn sm sec" href="${gmaps(w.lat, w.lon)}" target="_blank" rel="noopener">🗺️ Navigation</a>${w.web ? `<a class="btn sm sec" href="${esc(w.web)}" target="_blank" rel="noopener">🔗 Webseite</a>` : ""}</div></div>`; }).join("")
        : '<div class="card mut">Keine Werkstatt im Umkreis bei OpenStreetMap gefunden.</div>')
      + `<div class="mut small">Daten: OpenStreetMap${A.status && A.status.google ? ", Sterne: Google Maps (nur mit Netz)" : ""}. Die App ruft nicht selbst an.</div>`; };
    // ohne Netz: Werkstätten aus dem Reisepaket am Handy (GPS geht auch offline)
    const ausPaket = async (grund) => { try { const p = await getPos(); const r = await paketWerk(p); if (r && r.items.length) { draw(r, `${grund} – Werkstätten aus dem Reisepaket „${r.paket}“ (Luftlinie, ohne Fahrzeit)`); return true; } } catch (e) {} return false; };
    if (!navigator.onLine) { if (await ausPaket("Kein Netz")) return; const el = $("#asWerkL"); if (last) draw(last, "Werkstatt-Suche braucht Netz"); else if (el) el.innerHTML = '<div class="card note">⚠️ Werkstatt-Suche braucht Netz (oder ein Reisepaket für diese Gegend).</div>'; return; }
    // Fortschrittsanzeige wie bei der KI-Suche (Kreis, Schritt, Sekunden)
    const t0 = Date.now(); let schritt = "Standort wird bestimmt (GPS) …";
    const tick = () => prog("werk", Math.round((Date.now() - t0) / 1000), schritt); tick();
    const timer = setInterval(tick, 1000), fertig = () => { clearInterval(timer); progDone(); };
    let pos; try { pos = await getPos(); } catch (e) { fertig(); const el = $("#asWerkL"); if (last) draw(last, "Standort nicht verfügbar"); else if (el) el.innerHTML = '<div class="card note">⚠️ Standort nicht verfügbar – GPS einschalten.</div>'; return; }
    schritt = "Werkstätten werden bei OpenStreetMap gesucht …"; tick();
    const el = $("#asWerkL"); if (el) el.innerHTML = '<div class="card mut">🔧 Werkstätten werden gesucht …</div>';
    try {
      const r = await call("werkstatt", { lat: pos.lat, lon: pos.lon }); r.at = Date.now(); LS.set("rt_as_werk", r); fertig(); draw(r);
      toast(`🔧 ${r.items.length} Werkstätten gefunden`);
      if (A.status && A.status.google) { const st = await call("stars", { items: r.items.map(w => ({ key: w.id, name: w.name, lat: w.lat, lon: w.lon })) }).catch(() => ({})); for (const [k, v] of Object.entries(st)) if (!k.startsWith("_")) A.stars[k] = v; draw(r); }
    } catch (e) { fertig(); if (await ausPaket(e.message)) return; if (last) draw(last, e.message); else { const e2 = $("#asWerkL"); if (e2) e2.innerHTML = `<div class="card note">⚠️ ${esc(e.message)}</div>`; } }
  }
  function starWerk(w) { const s = A.stars[w.id]; if (!s) return A.status && A.status.google ? "" : "keine Bewertung"; if (s.r == null) return "keine Bewertung"; return `<a class="astar" href="${esc(s.url || gmaps(w.lat, w.lon))}" target="_blank" rel="noopener">★ ${num(s.r, 1)} (${num(s.n)}) · Google Maps</a>`; }

  /* ---------- Funktion 5: Route des Tages prüfen ---------- */
  function dayPts(d) {
    if (S.trip.typ === "ausflug") { const h = zuhause(); if (!h) return []; const st = (d === today() && lastPos()) || h; const s = S.plan.filter(p => p.k === "ort" && p.d === d && p.lat != null && !p.del).sort((a, b) => ordCmp(a, b)); return s.length ? [st, ...s.map(navPt), h] : []; }
    const spotP = nachtP(d), prev = nachtP(prevDay(d));
    const sights = S.plan.filter(p => p.k === "ort" && p.d === d && p.lat != null && !p.del).sort((a, b) => ordCmp(a, b));
    const fs = ferryOn(d).filter(f => f.hafen && f.hafen.lat != null);
    let start = d === today() ? lastPos() : null; if (!start && prev) start = prev.spot;
    const an = ferryAn(d); if (!start && an && !fs.includes(an)) start = an.ziel; if (!start) start = heimStart(d); // Ankunftstag nach einer Nachtfähre: Start am Ankunftshafen
    const ft = ferryTag(d);
    if (ft) { // Fährtag: bis zum Hafen, dann (bei Ankunft am selben Tag) ab dem Ankunftshafen weiter – .brk = Stelle der Überfahrt
      const vor = [start, ...sights.filter(p => !nachFaehre(ft, p)).map(navPt), ft.hafen].filter(Boolean);
      const ende = (spotP && spotP.spot) || heimEnde(d), nach = ft.an && ende ? [ft.an, ...sights.filter(p => nachFaehre(ft, p)).map(navPt), ende] : [];
      const pts = [...vor, ...nach]; pts.ft = true; if (nach.length) pts.brk = vor.length - 1; return start ? pts : [];
    }
    const pts = [start, ...sights.map(navPt), ...fs.map(f => f.hafen), (spotP && spotP.spot) || heimEnde(d)].filter(Boolean);
    return start ? pts : [];
  }
  // Google-Maps-Link mit Zwischenzielen; heute ohne Start, dann nimmt Google Maps den echten Standort
  function gmDir(pts, abHier) {
    const ll = p => `${(+p.lat).toFixed(6)},${(+p.lon).toFixed(6)}`, ziel = pts[pts.length - 1], mitte = pts.slice(1, -1).slice(0, 9);
    return `https://www.google.com/maps/dir/?api=1${abHier ? "" : "&origin=" + ll(pts[0])}&destination=${ll(ziel)}${mitte.length ? "&waypoints=" + encodeURIComponent(mitte.map(ll).join("|")) : ""}&travelmode=driving`;
  }
  // Teilstrecken vor und nach der Fähre zu einem Ergebnis zusammenfassen (Überfahrt zählt nicht als Fahrstrecke)
  function routeMerge(rs) {
    if (rs.some(x => x.off)) return { off: true };
    const ST = ["unter 1 %", "1–3 %", "4–6 %", "7–9 %", "10–15 %", "über 16 %"], lae = {};
    for (const x of rs) for (const l of x.laender || []) { const k = l.cc || l.name; lae[k] = lae[k] ? { ...lae[k], km: lae[k].km + l.km } : { ...l }; }
    const sum = k => rs.reduce((a, x) => a + (+x[k] || 0), 0), stg = rs.map(x => ST.indexOf(x.steigung)).reduce((a, b) => Math.max(a, b), -1);
    return { km: Math.round(sum("km") * 10) / 10, min: sum("min"), vmax: rs[0].vmax, steigung: stg >= 0 ? ST[stg] : null, faehre: rs.some(x => x.faehre), furt: rs.some(x => x.furt), massen: rs.every(x => x.massen) ? rs[0].massen : null, massenFehler: rs.some(x => x.massenFehler),
      linie: rs.every(x => x.linie) ? rs.flatMap(x => x.linie) : null, teile: rs.map(x => x.linie).filter(Boolean), laender: rs.every(x => x.laender) ? Object.values(lae) : null, maut: rs.every(x => x.maut) ? rs.flatMap(x => x.maut) : null,
      grenzen: rs.flatMap(x => x.grenzen || []), ausweichstellen: sum("ausweichstellen"), einspurig: sum("einspurig"), osmOk: rs.every(x => x.osmOk), abruf: rs[0].abruf, quelle: rs[0].quelle, geteilt: true };
  }
  async function routeCheckDay(d) {
    const el = document.getElementById("asRC_" + d); if (!el) return;
    const pts = dayPts(d); if (pts.length < 2) { el.innerHTML = '<span class="mut">Für die Routenprüfung braucht es einen Start (Platz der Nacht davor) und mindestens ein Ziel oder einen Platz.</span>'; return; }
    const key = "route5_" + (pts.ft ? "of_" : "") + pts.map(p => (+p.lat).toFixed(4) + "," + (+p.lon).toFixed(4)).join(";") + "_" + JSON.stringify([fz().hoehe, fz().breite, fz().laenge, fz().gewicht, fz().vmax || 115]);
    let r = await ADB.get("kv", key).then(x => x && x.v).catch(() => null);
    if (!r) { el.innerHTML = '<span class="mut">🛣️ Route wird geprüft …</span>'; try { const f = fz(), body = s => ({ pts: s.map(p => ({ lat: p.lat, lon: p.lon })), fz: { hoehe: +f.hoehe || null, breite: +f.breite || null, gewicht: +f.gewicht || null }, ...(pts.ft ? { ohneFaehre: true } : {}) });
        const segs = pts.brk != null ? [pts.slice(0, pts.brk + 1), pts.slice(pts.brk + 1)].filter(s => s.length >= 2) : [pts];
        r = await withProg("🛣️ Route prüfen", "Route, Steigungen und Engstellen werden geprüft (openrouteservice + OpenStreetMap) …", async () => { const rs = []; for (const s of segs) rs.push(await call("route", body(s))); return rs.length === 1 ? rs[0] : routeMerge(rs); }, 40, "dauert meist unter einer Minute"); if (!r.off && r.osmOk) await ADB.put("kv", { id: key, v: r, at: Date.now() }); } catch (e) { el.innerHTML = `<span class="aswarn">${esc(e.message)}</span>`; return; } }
    if (r.off) { el.innerHTML = '<span class="mut">Routenprüfung braucht den openrouteservice-Schlüssel am Heimserver.</span>'; return; }
    const lim = r.grenzen || [], bad = lim.filter(x => x.status === "passt nicht"), knapp = lim.filter(x => x.status === "knapp");
    const pz = pausen(r.min);
    el.innerHTML = `<div class="aline">🛣️ ${num(r.km, 1)} km · Fahrzeit ${fmtMin(r.min)}${r.vmax ? ` (höchstens ${r.vmax} km/h)` : ""}${pz ? ` + ${pz} Min Pausen = <b>${fmtMin(r.min + pz)}</b>` : ""}</div>`
      + (r.massenFehler ? `<div class="aline asbad">❌ Mit deinen Maßen findet openrouteservice keine Route – gezeigt ist die Pkw-Route. Sie hat vermutlich eine Engstelle (Höhe, Breite oder Gewicht)! Bitte Strecke prüfen.</div>`
        : r.massen ? `<div class="aline asok">✓ Route berechnet mit deinen Maßen (${[r.massen.height && m2(r.massen.height) + " m hoch", r.massen.width && m2(r.massen.width) + " m breit", r.massen.length && m2(r.massen.length) + " m lang", r.massen.weight && num(r.massen.weight, 1) + " t"].filter(Boolean).join(", ")}) – Google Maps kennt dein Fahrzeug nicht und fährt vielleicht anders.</div>` : "")
      + (r.steigung ? `<div class="aline">⛰️ Steigungen bis ${r.steigung}</div>` : "")
      + (r.ausweichstellen || r.einspurig ? `<div class="aline aswarn">↔️ Enge Straßen mit Gegenverkehr: ${r.ausweichstellen ? r.ausweichstellen + " Ausweichstellen" : ""}${r.ausweichstellen && r.einspurig ? ", " : ""}${r.einspurig ? r.einspurig + " einspurige Abschnitte" : ""} auf der Strecke (laut OpenStreetMap)</div>` : "")
      + (pts.brk != null ? `<div class="aline">⛴️ Mit deiner gebuchten Fähre: Fahrt bis zum Hafen und ab dem Ankunftshafen (km und Fahrzeit ohne Überfahrt)</div>` : "")
      + (r.faehre ? `<div class="aline">⛴️ Die Route enthält ${pts.brk != null ? "zusätzlich " : ""}eine Fährstrecke</div>` : "") + (r.furt ? `<div class="aline aswarn">🌊 Furt auf der Strecke</div>` : "")
      + (!r.osmOk ? `<div class="aline mut">Höhen-, Breiten- und Gewichtsgrenzen: unbekannt (OpenStreetMap war überlastet)</div>`
        : lim.length ? lim.map(x => `<div class="aline ${x.status === "passt nicht" ? "asbad" : x.status === "knapp" ? "aswarn" : ""}">${x.status === "passt nicht" ? "❌" : x.status === "knapp" ? "⚠️" : x.status === "passt" ? "✓" : "❔"} ${x.art}grenze ${esc(x.text)}${x.name ? " (" + esc(x.name) + ")" : ""} – ${x.status}${x.lat ? ` · <a href="https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lon}" target="_blank" rel="noopener">wo?</a>` : ""}</div>`).join("")
        : `<div class="aline mut">Keine Höhen-, Breiten- oder Gewichtsgrenzen in OpenStreetMap entlang der Strecke eingetragen (heißt nicht, dass es keine gibt).</div>`)
      + (bad.length ? `<div class="aline asbad">❌ ${bad.length} Engstelle(n) passen nicht – Google Maps kennt dein Fahrzeug nicht, bitte Umweg planen.</div>` : knapp.length ? `<div class="aline aswarn">⚠️ Knappe Stellen – langsam fahren.</div>` : "")
      + mautHTML(r, d)
      + `<div class="asrc">Quelle: openrouteservice (${r.massen ? "Route mit Fahrzeugmaßen" : "Pkw-Route"}) + OpenStreetMap, ${fmtDate(r.abruf)}</div>`
      + (r.linie ? `<div id="asRCMap_${d}" style="height:300px;border-radius:12px;margin-top:10px"></div>` : "")
      + (pts.brk != null ? `<div class="row" style="margin-top:8px"><a class="btn" href="${gmDir(pts.slice(0, pts.brk + 1), d === today())}" target="_blank" rel="noopener">🧭 1. Bis zum Fährhafen</a><a class="btn sec" href="${gmDir(pts.slice(pts.brk + 1), false)}" target="_blank" rel="noopener">🧭 2. Nach der Fähre</a></div>`
        : `<div class="row" style="margin-top:8px"><a class="btn" href="${gmDir(pts, d === today())}" target="_blank" rel="noopener">🧭 In Google Maps öffnen</a></div>`)
      + `<div class="mut small">${pts.length - 2 > 9 ? "Google Maps nimmt höchstens 9 Zwischenziele – die ersten 9 sind dabei. " : ""}${d === today() ? "Start ist dein Standort. " : ""}Google Maps berechnet die Strecke selbst und kennt deine Maße nicht – bei ❌-Stellen oben auf die Karte achten.</div>`;
    if (r.linie && typeof L !== "undefined") try {
      const m = L.map("asRCMap_" + d, { scrollWheelZoom: false }); L.tileLayer(TILE, { maxZoom: 19, attribution: OSM_ATTR }).addTo(m);
      for (const ln of r.teile || [r.linie]) L.polyline(ln, { color: "#0e7c7b", weight: 5, opacity: 0.85 }).addTo(m);
      if (pts.brk != null) L.polyline([[pts[pts.brk].lat, pts[pts.brk].lon], [pts[pts.brk + 1].lat, pts[pts.brk + 1].lon]], { color: "#1f5fa8", weight: 4, opacity: 0.9, dashArray: "8 10" }).addTo(m).bindPopup("⛴️ Fähre");
      const ic =(h, s = 28) => L.divIcon({ className: "asmk", html: h, iconSize: [s, s], iconAnchor: [s / 2, s / 2] });
      pts.forEach((p, i) => L.marker([p.lat, p.lon], { icon: ic(i === 0 ? "🚐" : i === pts.length - 1 ? "🏁" : `<span class="asnum">${i}</span>`, i && i < pts.length - 1 ? 30 : 28) }).addTo(m).bindPopup(esc(i === 0 ? "Start" : p.ti || p.name || (i === pts.length - 1 ? "Ziel" : "Stopp " + i))));
      lim.filter(x => x.lat && x.status !== "passt").forEach(x => L.marker([x.lat, x.lon], { icon: ic(x.status === "passt nicht" ? "❌" : "⚠️", 24) }).addTo(m).bindPopup(`${x.art}grenze ${esc(x.text)} – ${x.status}`));
      m.fitBounds(L.latLngBounds(r.linie), { padding: [20, 20] });
    } catch (e) {}
    if (r.maut && d === today()) { const old = LS.get("rt_as_maut_heute", {}); LS.set("rt_as_maut_heute", { d, maut: r.maut, warned: old.d === d ? old.warned || [] : [] }); }
  }

  /* ================= Stufe 3 (Teil A) ================= */

  /* ---------- Funktion 7: Wetter und Wind (Open-Meteo, wie das Tagebuch) ---------- */
  const wxCfg = () => Object.assign({ boe: 60, regen: 10, faehre: 50 }, LS.get("rt_as_wxcfg", {}));
  const wxKey = (lat, lon, d) => `${(+lat).toFixed(2)},${(+lon).toFixed(2)},${d}`;
  function wxCached(lat, lon, d) { const all = LS.get("rt_as_wx", {}); return all[wxKey(lat, lon, d)] || null; }
  async function wxGet(lat, lon, d) {
    const off = diffDays(today(), d); if (off < 0 || off > 15 || lat == null) return wxCached(lat, lon, d);
    const hit = wxCached(lat, lon, d); if (hit && (Date.now() - hit.at < 3 * 3600e3 || !navigator.onLine)) return hit;
    if (!navigator.onLine) return hit;
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${(+lat).toFixed(3)}&longitude=${(+lon).toFixed(3)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_hours,wind_speed_10m_max,wind_gusts_10m_max&hourly=wind_speed_10m,wind_gusts_10m,precipitation&wind_speed_unit=kmh&timezone=auto&start_date=${d}&end_date=${d}`);
      const j = await r.json(); if (!j.daily) return hit;
      const v = { c: j.daily.weather_code[0], max: Math.round(j.daily.temperature_2m_max[0]), min: Math.round(j.daily.temperature_2m_min[0]), regen: Math.round(j.daily.precipitation_sum[0] * 10) / 10, regenStd: j.daily.precipitation_hours[0], wind: Math.round(j.daily.wind_speed_10m_max[0]), boe: Math.round(j.daily.wind_gusts_10m_max[0]),
        hw: j.hourly.wind_speed_10m.map(Math.round), hb: j.hourly.wind_gusts_10m.map(Math.round), at: Date.now() };
      const all = LS.get("rt_as_wx", {}); all[wxKey(lat, lon, d)] = v; const ks = Object.keys(all); if (ks.length > 80) for (const k of ks.sort((a, b) => all[a].at - all[b].at).slice(0, ks.length - 80)) delete all[k];
      LS.set("rt_as_wx", all); return v;
    } catch (e) { return hit; }
  }
  const wxRain = w => !!w && (w.regen >= wxCfg().regen || w.regenStd >= 8);
  function wxHTML(w, wo) {
    if (!w) return "";
    const c = wxCfg(), sturm = w.boe >= c.boe, nass = wxRain(w);
    return `<div class="aline ${sturm || nass ? "aswarn" : ""}">${WMO(w.c)} Wetter ${esc(wo)}: ${w.min}–${w.max}° · Regen ${num(w.regen, 1)} mm${w.regenStd ? ` (${w.regenStd} Std)` : ""} · Wind ${w.wind} km/h, Böen ${w.boe} km/h <span class="asrc">(Open-Meteo, abgerufen ${fmtDT(w.at)})</span>
      ${sturm ? `<br>💨 <b>Starker Wind</b> (Böen ab ${c.boe} km/h) – Dachluke/Markise zu, auf Brücken und an der Küste vorsichtig.` : ""}${nass ? `<br>🌧️ <b>Viel Regen</b> – bei den Sehenswürdigkeiten kommen Ziele drinnen zuerst.` : ""}</div>`;
  }
  function ferryWindHTML(f, w) {
    if (!w || !w.hb) return "";
    const h = toMin(f.zeit), i = h == null ? -1 : Math.floor(h / 60), boe = i >= 0 ? Math.max(...w.hb.slice(Math.max(0, i - 1), i + 2)) : w.boe, wind = i >= 0 ? w.hw[i] : w.wind;
    const hoch = boe >= wxCfg().faehre;
    return `<div class="aline ${hoch ? "aswarn" : ""}">💨 Wind am Hafen um ${esc(f.zeit || "?")}: ${wind} km/h, Böen ${boe} km/h <span class="asrc">(Open-Meteo, ${fmtDT(w.at)})</span>${hoch ? `<br>⚠️ <b>Ausfallrisiko</b> – die App sagt keinen Ausfall voraus. Bitte die Statusseite der Fährgesellschaft prüfen${f.url ? `: <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(hostOf(f.url))}</a>` : " (Webseite bei der Fähre eintragen)"}.` : ""}</div>`;
  }
  // Ort eines Tages für Wetter und Umweltzone: Platz → Fährhafen → letztes Ziel → Gebiet
  function dayLoc(d) {
    if (S.trip.typ === "ausflug" && S.trip.gegend) { const ls = lastSight(d), g = S.trip.gegend; return ls ? { lat: ls.lat, lon: ls.lon, name: ls.ti, cc: "", stadt: "" } : { lat: +g.lat, lon: +g.lon, name: g.name, cc: "", stadt: "" }; }
    const sp = nachtP(d); if (sp) return { lat: sp.spot.lat, lon: sp.spot.lon, name: sp.spot.name, cc: sp.spot.cc || (sectionOn(d) || {}).cc || "", stadt: (sp.spot.osm && (sp.spot.osm["addr:city"] || sp.spot.osm["addr:place"])) || "" };
    const f = ferryOn(d).find(f => f.hafen && f.hafen.lat != null); if (f) return { lat: f.hafen.lat, lon: f.hafen.lon, name: f.hafen.name, cc: f.hafen.cc, stadt: f.hafen.name };
    const ls = lastSight(d); if (ls) return { lat: ls.lat, lon: ls.lon, name: ls.ti, cc: "", stadt: "" };
    const sec = sectionOn(d); if (sec && sec.lat != null) return { lat: sec.lat, lon: sec.lon, name: sec.ti, cc: sec.cc, stadt: sec.ti };
    return null;
  }

  /* ---------- Funktion 10: Länder-Infos ---------- */
  const NAMEN = { de: "Deutschland", at: "Österreich", ch: "Schweiz", gb: "Großbritannien", ie: "Irland", fr: "Frankreich", nl: "Niederlande", be: "Belgien", lu: "Luxemburg", it: "Italien", si: "Slowenien", hr: "Kroatien", hu: "Ungarn", cz: "Tschechien", sk: "Slowakei", pl: "Polen", dk: "Dänemark", se: "Schweden", no: "Norwegen", fi: "Finnland", es: "Spanien", pt: "Portugal", li: "Liechtenstein", ba: "Bosnien und Herzegowina", me: "Montenegro", rs: "Serbien", ro: "Rumänien", bg: "Bulgarien", gr: "Griechenland", al: "Albanien", mk: "Nordmazedonien" };
  const landName = cc => NAMEN[cc] || cc.toUpperCase();
  let LAENDER = null;
  const laender = () => LAENDER || (LAENDER = LS.get("rt_as_laender", []));
  const landOf = cc => laender().find(c => c.cc === String(cc || "").slice(0, 2).toLowerCase()) || null;
  async function loadLaender() { try { LAENDER = await call("laender"); LS.set("rt_as_laender", LAENDER); } catch (e) { laender(); } return LAENDER; }
  const korKey = () => "rt_as_kor_" + S.trip.id;
  function landListe() {
    const s = new Set(tripCountries().map(c => c.toLowerCase())), kor = LS.get(korKey(), null);
    if (kor) for (const sg of kor.segs || []) for (const l of sg.laender || []) if (l.cc) s.add(l.cc);
    return [...s];
  }
  function lval(v, c) { return v && v.wert ? `${esc(v.wert)} <span class="asrc">(Quelle: <a href="${esc(v.quelle)}" target="_blank" rel="noopener">${esc(hostOf(v.quelle))}</a>, ${fmtDate(c.abruf)})</span>` : '<span class="mut">nicht gefunden</span>'; }
  function vignFor(cc, d) { return (fz().vign || []).filter(v => v.cc === cc && (!v.von || v.von <= d) && (!v.bis || v.bis >= d)); }
  function vignWarnings() {
    const out = [], d0 = today(), end = S.trip ? S.trip.end : d0;
    for (const v of fz().vign || []) {
      if (!v.bis) continue; const n = diffDays(d0, v.bis);
      if (n < 0) continue;
      if (n <= 14 || (S.trip && v.bis < end && end >= d0)) out.push(`<div class="aline aswarn">🎫 ${flag(v.cc)} ${esc(v.art)} läuft ${n === 0 ? "heute" : n === 1 ? "morgen" : "in " + n + " Tagen"} ab (${fmtDate(v.bis)})${S.trip && v.bis < end ? " – noch vor Reiseende" : ""}.</div>`);
    }
    return out.join("") + drWarnings();
  }
  function kaufHilfeHTML(c) {
    const f = fz(), copy = (label, val) => val ? `<div class="row small" style="margin-top:4px"><span class="grow">${label}: <b>${esc(val)}</b></span><button class="btn sm sec" data-act="asCopyTxt" data-a="${esc(val)}">📋</button></div>` : "";
    if (!c.kauf) return `<div class="mut small">Offizielle Kaufseite: nicht sicher gefunden – bitte selbst beim staatlichen Anbieter suchen (keine Wiederverkäufer mit Aufpreis).</div>`;
    return `<div class="aline">🛒 Offizieller Anbieter: <a href="${esc(c.kauf.url)}" target="_blank" rel="noopener"><b>${esc(c.kauf.name)}</b></a> <span class="asrc">(${esc(hostOf(c.kauf.url))} – Zahlung machst du selbst auf der Seite)</span></div>
      <div class="small mut" style="margin-top:4px">Ausfüllhilfe aus dem Fahrzeugprofil:</div>${copy("Kennzeichen", f.kennzeichen)}${copy("Zulassungsland", f.zulassung)}${copy("Fahrzeugklasse", +f.gewicht > 3500 ? "über 3,5 t" : "bis 3,5 t (Pkw)")}${copy("Startdatum", fmtDate(S.trip ? (S.trip.start > today() ? S.trip.start : today()) : today()))}
      ${!f.kennzeichen ? '<div class="aswarn small">Kennzeichen fehlt im Fahrzeugprofil.</div>' : ""}`;
  }
  function landCardHTML(c, cc) {
    const fr = (LS.get("rt_as_frei", null) || { rows: [] }).rows.filter(r => String(r.cc || "").slice(0, 2) === cc);
    const paid = vignFor(cc, today()).concat((fz().vign || []).filter(v => v.cc === cc && v.von > today()));
    const head = `<div class="row"><h3 class="grow" style="margin:0">${flag(cc)} ${esc(c ? c.name : landName(cc))}</h3>${c ? `<span class="akat">${c.geprueft ? "✓ geprüft " + fmtDate(c.geprueft) : "ungeprüft"}</span>` : ""}</div>`;
    if (!c) return `<div class="card">${head}<div class="mut small" style="margin-top:6px">Noch keine Länder-Info. Maut, Vignette und Umweltzonen: <b>unbekannt</b>.</div>
      <button class="btn" style="margin-top:8px" data-act="asLand" data-a="${cc}">🤖 Länder-Info erstellen (ca. ${usd((A.status && A.status.est && A.status.est.land) || 0.3)})</button>${fr.length ? frHTML(fr) : ""}${drLandHTML(cc)}</div>`;
    const uz = (c.uz_staedte || []).map(s => `<div class="small" style="margin-top:3px">${s.erlaubt === "ja" ? "✅" : s.erlaubt === "nein" ? "⛔" : s.erlaubt === "registrierung" ? "📝" : "❔"} <b>${esc(s.stadt)}</b>: ${esc(s.regel)} <a class="asrc" href="${esc(s.quelle)}" target="_blank" rel="noopener">${esc(hostOf(s.quelle))}</a></div>`).join("");
    return `<div class="card">${head}
      <div class="mut small">Erstellt am ${fmtDate(c.abruf)} für ${esc([c.fz && c.fz.kraftstoff, c.fz && c.fz.abgasnorm].filter(Boolean).join(" ") || "dein Fahrzeug")} · Regeln ändern sich – bitte prüfen und dann „geprüft“ setzen.</div>
      <h3 style="font-size:16px;margin-top:12px">🛣️ Maut und Vignette</h3>
      <div class="aline"><b>Pflicht:</b> ${lval(c.maut_pflicht, c)}</div><div class="aline"><b>Wie:</b> ${lval(c.maut_art, c)}</div><div class="aline"><b>Kosten für dein Fahrzeug:</b> ${lval(c.maut_kosten, c)}</div>
      <div class="aline"><b>Fristen:</b> ${lval(c.maut_frist, c)}</div><div class="aline"><b>Einzelne Mautstrecken (Brücken, Tunnel, Städte – auch mit Vignette extra):</b> ${lval(c.maut_sonder, c)}</div>
      ${paid.length ? paid.map(v => `<div class="aline asok">✓ Schon bezahlt: ${esc(v.art)}${v.bis ? " bis " + fmtDate(v.bis) : ""}</div>`).join("") : ""}
      ${kaufHilfeHTML(c)}
      <h3 style="font-size:16px;margin-top:12px">🏙️ Umweltzonen</h3>
      <div class="aline"><b>Für dein Fahrzeug:</b> ${lval(c.uz_regel, c)}</div><div class="aline"><b>Registrierung/Plakette:</b> ${lval(c.uz_registrierung, c)}</div>
      ${uz || '<div class="mut small">Keine Städte mit Quelle gefunden.</div>'}
      <h3 style="font-size:16px;margin-top:12px">🚦 Verkehr</h3>
      <div class="aline"><b>Besonderheiten:</b> ${lval(c.verkehr, c)}</div><div class="aline"><b>Tempolimits:</b> ${lval(c.tempo, c)}</div><div class="aline"><b>Pflicht-Ausrüstung:</b> ${lval(c.pflicht, c)}</div>
      <div class="aline">🆘 <b>Notruf:</b> ${lval(c.notruf, c)}</div>
      ${fr.length ? frHTML(fr) : ""}
      ${drLandHTML(cc)}
      <div class="row" style="margin-top:12px"><button class="btn sm ${c.geprueft ? "sec" : ""}" data-act="asLandOk" data-a="${cc}">${c.geprueft ? "↩︎ Nicht mehr geprüft" : "✓ Geprüft"}</button><button class="btn sm sec" data-act="asLand" data-a="${cc}">🔄 Neu erstellen</button></div></div>`;
  }
  const frHTML = fr => `<h3 style="font-size:16px;margin-top:12px">🌄 Freistehen (deine Tabelle)</h3>` + fr.map(r => `<div class="small" style="margin-top:4px"><b>${esc(r.land)}</b> – ${esc(STATUS[r.status] || r.status)}${r.geprueft ? ", geprüft " + fmtDate(r.geprueft) : ", ungeprüft"}: ${esc(r.regel)}${r.quelle ? ` <a href="${esc(r.quelle)}" target="_blank" rel="noopener">Quelle</a>` : ""}</div>`).join("");
  async function landSheet(focus) {
    await withProg("🌍 Länder-Infos", "Gespeicherte Länder-Infos werden geladen …", () => Promise.all([loadLaender(), refreshStatus(), loadFz(), loadDrohne()]));
    if (!LS.get("rt_as_frei", null)) { try { LS.set("rt_as_frei", await call("freistehen")); } catch (e) {} }
    const list = landListe(), extra = laender().map(c => c.cc).filter(cc => !list.includes(cc));
    const order = focus ? [focus, ...list.filter(c => c !== focus)] : list;
    openSheet("🌍 Länder-Infos", `<div class="card note small">Pro Land eine Karte mit Maut, Vignette, Umweltzonen, Verkehrsregeln und Notruf – jede Angabe mit Quelle und Datum. Am besten zu Hause vor der Reise erstellen und prüfen; danach ohne Netz lesbar. Durchfahrtsländer kommen dazu, sobald du die Grobroute prüfst (Planen → Tage).</div>
      ${vignWarnings()}
      ${order.map(cc => landCardHTML(landOf(cc), cc)).join("") || '<div class="card mut">Noch keine Reiseländer bekannt.</div>'}
      ${extra.length ? `<div class="card"><h3 style="font-size:16px">Weitere gespeicherte Länder</h3>${extra.map(cc => `<button class="chip" data-act="asLandShow" data-a="${cc}">${flag(cc)} ${esc(landName(cc))}</button>`).join(" ")}</div>` : ""}
      <div class="card"><h3 style="font-size:16px">Land hinzufügen</h3><div class="row"><select id="asLandNeu">${Object.entries(NAMEN).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => `<option value="${k}">${flag(k)} ${v}</option>`).join("")}</select><button class="btn sm" data-act="asLandAdd">＋</button></div></div>`);
  }
  async function landMake(cc) {
    try {
      let j = await call("laender", { cc, name: landName(cc) });
      if (j.confirm) { if (!confirm(`Länder-Info für ${landName(cc)} erstellen?\n\nDie KI sucht Maut, Umweltzonen und Verkehrsregeln mit Websuche.\nGeschätzte Kosten: ca. ${usd(j.est)}\nHeute schon ${j.n} von ${j.limit} KI-Anfragen.`)) return; j = await call("laender", { cc, name: landName(cc), ok: 1 }); }
      const r = await pollJob(j.job, `🌍 Länder-Info ${landName(cc)}`, 150, "dauert meist 1 bis 3 Minuten");
      LAENDER = laender().filter(c => c.cc !== cc).concat(r.card); LS.set("rt_as_laender", LAENDER);
      toast(`✅ Länder-Info ${landName(cc)} fertig – bitte prüfen`, 4000); landSheet(cc);
    } catch (e) { progDone(); toast(e.message, 6000); }
  }
  /* ---------- Drohne: Profil, Regeln je Land, „Hier fliegen?“ (nie eine Freigabe – nur Hinweise mit Quelle + offizielle Karte) ---------- */
  // offizielle Karten der Flugverbotszonen (Geozonen) – fest hinterlegt, am 3.12.2026 erreichbar geprüft; andere Länder: aus der KI-Recherche (mit Quelle)
  const DR_KARTEN = { de: ["dipul Map Tool (DFS/BMDV)", "https://maptool-dipul.dfs.de/"], at: ["Dronespace-Karte (Austro Control)", "https://map.dronespace.at/"], ch: ["Drohnenkarte (BAZL, map.geo.admin.ch)", "https://map.geo.admin.ch/?topic=aviation&layers=ch.bazl.einschraenkungen-drohnen"],
    nl: ["GoDrone (LVNL)", "https://www.godrone.nl/"], be: ["Droneguide (skeyes)", "https://map.droneguide.be/"], fr: ["Géoportail – Restrictions UAS", "https://www.geoportail.gouv.fr/donnees/restrictions-uas-categorie-ouverte-et-aeromodelisme"],
    es: ["ENAIRE Drones", "https://drones.enaire.es/"], it: ["d-flight (ENAV)", "https://www.d-flight.it/"], dk: ["Droneluftrum", "https://www.droneluftrum.dk/"],
    gb: ["CAA Drohnen-Seite (UK hat keine eigene amtliche Karte – CAA nennt dort Karten-Apps)", "https://www.caa.co.uk/drones/"] };
  const DR_BEZ = { national_park: "Nationalpark", nature_reserve: "Naturschutzgebiet", site_of_special_scientific_interest: "SSSI (besonderes Schutzgebiet)", special_protection_area: "Vogelschutzgebiet (SPA)", special_area_of_conservation: "FFH-Gebiet (SAC)", area_of_outstanding_natural_beauty: "AONB (Landschaftsschutz)", national_nature_reserve: "Nationales Naturschutzgebiet", local_nature_reserve: "Örtliches Naturschutzgebiet", ramsar: "Ramsar-Feuchtgebiet" };
  const drBez = d => DR_BEZ[String(d).toLowerCase()] || String(d).replace(/_/g, " ");
  const DR_ART = { np: "🏞️ Nationalpark", nsg: "🌿 Naturschutzgebiet", schutz: "🛡️ Schutzgebiet", flug: "✈️ Flugplatz", heli: "🚁 Hubschrauberlandeplatz", mil: "🪖 Militärgelände" };
  const DR_FELD = [["registrierung", "Registrierung"], ["kompetenz", "Kompetenznachweis"], ["versicherung", "Versicherung"], ["hoehe", "Flughöhe"], ["abstand", "Abstände"], ["naturschutz", "Naturschutz"], ["flugplatz", "Flugplätze"], ["kennzeichnung", "Kennzeichnung"], ["besonder", "Besonderes"]];
  const drohne = () => fz().drohne || null;
  let DROHNEN = null;
  const drRegeln = () => DROHNEN || (DROHNEN = LS.get("rt_as_drohne", []));
  const drOf = cc => drRegeln().find(c => c.cc === String(cc || "").slice(0, 2).toLowerCase()) || null;
  async function loadDrohne() { try { DROHNEN = await call("drohne"); LS.set("rt_as_drohne", DROHNEN); } catch (e) { drRegeln(); } return DROHNEN; }
  function drKarte(cc) { cc = String(cc || "").slice(0, 2).toLowerCase(); const k = DR_KARTEN[cc]; if (k) return { name: k[0], url: k[1], fest: true }; const c = drOf(cc); return c && c.karte ? { ...c.karte, abruf: c.abruf } : null; }
  const drKarteBtn = cc => { const k = drKarte(cc); return k ? `<a class="btn sm" href="${esc(k.url)}" target="_blank" rel="noopener">🗺️ ${esc(k.name)}</a>` : `<span class="mut small">Offizielle Drohnenkarte für ${esc(landName(String(cc).slice(0, 2)))}: nicht gefunden${drOf(cc) ? "" : " – erst die Drohnen-Regeln recherchieren"}.</span>`; };
  function drWarnings() {
    const d = drohne(); if (!d) return ""; const out = [], d0 = today(), end = S.trip ? S.trip.end : d0, an = S.trip && end >= d0;
    const ab = (bis, was) => { if (!bis) return; const n = diffDays(d0, bis); if (n < 0) out.push(`<div class="aline asbad">🚁 ${was} ist abgelaufen (${fmtDate(bis)}).</div>`); else if (n <= 30 || (an && bis < end)) out.push(`<div class="aline aswarn">🚁 ${was} läuft ${n === 0 ? "heute" : n === 1 ? "morgen" : "in " + n + " Tagen"} ab (${fmtDate(bis)})${an && bis < end ? " – noch vor Reiseende" : ""}.</div>`); };
    ab(d.versicherung_bis, "Drohnen-Versicherung" + (d.versicherung ? " (" + esc(d.versicherung) + ")" : "")); ab(d.nachweis_bis, "Drohnen-Kompetenznachweis");
    for (const r of d.reg || []) ab(r.bis, `Drohnen-Registrierung ${flag(r.cc)} ${esc(r.art || "")}`);
    if (S.trip) { const fehlt = [...new Set(landListe().map(c => c.slice(0, 2)))].filter(cc => !drOf(cc)); if (fehlt.length) out.push(`<div class="aline mut">🚁 Drohnen-Regeln noch nicht recherchiert: ${fehlt.map(cc => `<a href="#" data-act="asLandShow" data-a="${cc}">${flag(cc)} ${esc(landName(cc))}</a>`).join(", ")}</div>`); }
    return out.join("");
  }
  function drLandHTML(cc) {
    if (!drohne()) return `<h3 style="font-size:16px;margin-top:12px">🚁 Drohne</h3><div class="mut small">Für Drohnen-Regeln zuerst Mehr → Reiseassistent → „🚁 Drohnenprofil“ ausfüllen.</div><div style="margin-top:6px">${drKarteBtn(cc)}</div>`;
    const c = drOf(cc), reg = (drohne().reg || []).filter(r => r.cc === cc);
    return `<h3 style="font-size:16px;margin-top:12px">🚁 Drohne</h3>${c ? `<div class="mut small">Recherchiert am ${fmtDate(c.abruf)} für ${esc([c.drohne && c.drohne.modell, c.drohne && c.drohne.gewicht ? c.drohne.gewicht + " g" : "", c.drohne && c.drohne.klasse].filter(Boolean).join(", ") || "deine Drohne")} – Regeln ändern sich, vor dem Flug die offizielle Seite prüfen.</div>
      ${DR_FELD.map(([k, l]) => `<div class="aline"><b>${l}:</b> ${lval(c[k], c)}</div>`).join("")}` : `<div class="mut small">Noch nicht recherchiert – Registrierung, Versicherung, Höhe und Naturschutz: <b>unbekannt</b>.</div>`}
      ${reg.map(r => `<div class="aline asok">✓ Eingetragen: ${esc(r.art || "Registrierung")}${r.nr ? " " + esc(r.nr) : ""}${r.bis ? " bis " + fmtDate(r.bis) : ""}</div>`).join("")}
      <div class="row" style="margin-top:8px">${drKarteBtn(cc)}<button class="btn sm sec" data-act="asDrLand" data-a="${cc}">🤖 ${c ? "Neu recherchieren" : "Drohnen-Regeln recherchieren"} (ca. ${usd((A.status && A.status.est && A.status.est.drohne) || 0.25)})</button></div>`;
  }
  async function drLandMake(cc) {
    try {
      let j = await call("drohne", { cc, name: landName(cc) });
      if (j.confirm) { if (!confirm(`Drohnen-Regeln für ${landName(cc)} recherchieren?\n\nDie KI sucht Registrierung, Versicherung, Höhe, Naturschutz und die offizielle Karte mit Websuche.\nGeschätzte Kosten: ca. ${usd(j.est)}\nHeute schon ${j.n} von ${j.limit} KI-Anfragen.`)) return; j = await call("drohne", { cc, name: landName(cc), ok: 1 }); }
      const r = await pollJob(j.job, `🚁 Drohnen-Regeln ${landName(cc)}`, 150, "dauert meist 1 bis 3 Minuten");
      DROHNEN = drRegeln().filter(c => c.cc !== cc).concat(r.card); LS.set("rt_as_drohne", DROHNEN);
      toast(`✅ Drohnen-Regeln ${landName(cc)} fertig – bitte prüfen`, 4000); landSheet(cc);
    } catch (e) { progDone(); toast(e.message, 6000); }
  }
  const DR_KLASSEN = ["C0", "C1", "C2", "C3", "C4", "ohne Klasse (vor 2024 gekauft)", "UK0", "UK1"];
  function drSheet() {
    const d = drohne() || {}, inp = (k, label, ph, type = "text") => `<div class="grow"><label>${label}</label><input data-drf="${k}" type="${type}" ${type === "number" ? 'inputmode="decimal"' : ""} value="${esc(d[k] ?? "")}" placeholder="${esc(ph || "")}"></div>`;
    A._dr = { reg: (d.reg || []).map(r => ({ ...r })) };
    openSheet("🚁 Drohnenprofil", `<div class="card note small">Gilt für alle Reisen und beide Handys, bleibt am Heimserver. Damit sucht die KI die passenden Regeln je Land, und die App erinnert dich an ablaufende Versicherung und Registrierungen. <b>Die App erteilt nie eine Fluggenehmigung</b> – maßgeblich ist immer die offizielle Karte des Landes.</div>
      <div class="card"><h3>Drohne</h3><div class="row">${inp("modell", "Modell", "z. B. DJI Mini 4 Pro")}${inp("gewicht", "Startgewicht (g)", "249", "number")}</div>
        <div class="row"><div class="grow"><label>Klasse (Aufkleber)</label><select data-drf="klasse">${["", ...DR_KLASSEN].map(o => `<option ${String(d.klasse || "") === o ? "selected" : ""}>${o}</option>`).join("")}</select></div>${inp("betreiber", "Betreibernummer (Registrierung)", "z. B. AUT…")}</div>
        <div class="mut small">Die Betreibernummer steht auf der Drohne. Sie ist keine geheime Angabe – trotzdem wird sie nie mit Freunden geteilt.</div></div>
      <div class="card"><h3>Versicherung und Nachweis</h3><div class="row">${inp("versicherung", "Haftpflicht-Versicherung", "z. B. Name der Versicherung")}${inp("versicherung_bis", "gültig bis", "", "date")}</div>
        <div class="row">${inp("nachweis", "Kompetenznachweis", "z. B. A1/A3 Austro Control")}${inp("nachweis_bis", "gültig bis", "", "date")}</div></div>
      <div class="card"><h3>Registrierungen in anderen Ländern</h3><div class="mut small">Z. B. Großbritannien (Operator ID / Flyer ID) – eintragen, sobald erledigt.</div><div id="asDrReg"></div>
        <button class="btn sm sec" style="margin-top:8px" data-act="asDrRegAdd">＋ Registrierung</button></div>
      <button class="btn big" data-act="asDrSave">💾 Speichern</button>${drohne() ? `<button class="x" style="margin-top:10px" data-act="asDrWeg">Drohnenprofil löschen</button>` : ""}`, () => drRegDraw());
  }
  function drRegDraw() {
    const el = $("#asDrReg"); if (!el || !A._dr) return;
    el.innerHTML = A._dr.reg.map((r, i) => `<div class="it" style="flex-wrap:wrap;gap:6px"><select data-drg="${i}|cc" style="width:auto">${Object.entries(NAMEN).sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<option value="${k}" ${r.cc === k ? "selected" : ""}>${flag(k)} ${n}</option>`).join("")}</select>
      <input data-drg="${i}|art" value="${esc(r.art || "")}" placeholder="Art, z. B. Operator ID" style="width:auto;flex:1"><input data-drg="${i}|nr" value="${esc(r.nr || "")}" placeholder="Nummer" style="width:auto;flex:1"><span class="small">bis</span><input type="date" data-drg="${i}|bis" value="${esc(r.bis || "")}" style="width:auto"><button class="x" data-act="asDrRegDel" data-a="${i}">✕</button></div>`).join("") || '<div class="mut small" style="margin-top:6px">Noch keine.</div>';
  }
  const drRegRead = () => document.querySelectorAll("[data-drg]").forEach(el => { const [i, k] = el.dataset.drg.split("|"); if (A._dr.reg[+i]) A._dr.reg[+i][k] = el.value.trim(); });
  async function drSave(weg) {
    let dr = null;
    if (!weg) { dr = {}; document.querySelectorAll("[data-drf]").forEach(el => { dr[el.dataset.drf] = el.value.trim(); }); drRegRead(); dr.reg = A._dr.reg; if (!dr.modell && !dr.betreiber && !dr.reg.length) return toast("Bitte zumindest das Modell eintragen"); }
    try { const o = { ...fz(), drohne: dr }; LS.set("rt_as_fz2", await call("fahrzeug", o, "PUT")); toast(weg ? "Drohnenprofil gelöscht" : "💾 Drohnenprofil gespeichert"); history.back(); }
    catch (e) { toast(e.message, 5000); }
  }
  // Punkt in Ring ([lat, lon]) und Abstand zum Rand (m)
  function inRing(lat, lon, r) { let inn = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [yi, xi] = r[i], [yj, xj] = r[j]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inn = !inn; } return inn; }
  function ringAbstand(lat, lon, r) { const k = Math.cos(lat * Math.PI / 180), X = q => q[1] * 111320 * k, Y = q => q[0] * 110540, px = lon * 111320 * k, py = lat * 110540; let best = Infinity;
    for (let i = 1; i < r.length; i++) { const ax = X(r[i - 1]), ay = Y(r[i - 1]), dx = X(r[i]) - ax, dy = Y(r[i]) - ay, L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0; best = Math.min(best, Math.hypot(ax + t * dx - px, ay + t * dy - py)); } return best; }
  async function drZonen(lat, lon) {
    const pk = (await paketeHandy()).filter(p => p.zonen && inBox({ lat, lon }, p.bbox, 0.1)); if (!pk.length) return null;
    const drin = [], nah = [], seen = new Set();
    for (const p of pk) for (const z of p.zonen) {
      const key = z.a + (z.n || "") + (z.p ? z.p.join() : z.b.join()); if (seen.has(key)) continue;
      const weit = z.a === "flug" || z.a === "heli" ? 10000 : z.a === "mil" ? 3000 : 1000;
      if (z.p) { const m = dist({ lat, lon }, { lat: z.p[0], lon: z.p[1] }); if (m <= weit) { seen.add(key); nah.push({ z, m }); } continue; }
      const pad = weit / 100000 * 1.8; if (lat < z.b[0] - pad || lat > z.b[2] + pad || lon < z.b[1] - pad || lon > z.b[3] + pad) continue;
      if (z.r.some(r => inRing(lat, lon, r))) { seen.add(key); drin.push({ z, m: 0 }); continue; }
      const m = Math.min(...z.r.map(r => ringAbstand(lat, lon, r))); if (m <= weit) { seen.add(key); nah.push({ z, m }); }
    }
    return { drin, nah: nah.sort((a, b) => a.m - b.m).slice(0, 8), abruf: pk.map(p => p.abruf).sort()[0], pakete: pk.map(p => p.name) };
  }
  async function drHier(lat, lon, name, cc) {
    if (lat == null) { try { const p = await withProg("🚁 Hier fliegen?", "GPS wird abgefragt …", () => getPos({ maximumAge: 60000 }), 15); lat = p.lat; lon = p.lon; name = "deinem Standort"; } catch (e) { return toast("Standort nicht gefunden – GPS einschalten."); } }
    lat = +lat; lon = +lon;
    if (!cc && navigator.onLine) { try { cc = (await call(`land?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`)).cc; } catch (e) {} }
    cc = String(cc || "").slice(0, 2).toLowerCase();
    const z = await drZonen(lat, lon), c = cc ? drOf(cc) : null, txt = x => `${DR_ART[x.z.a] || x.z.a}${x.z.n ? ` <b>${esc(x.z.n)}</b>` : " (ohne Namen)"}${x.z.d ? ` <span class="mut">· ${esc(drBez(x.z.d))}</span>` : ""}`;
    const zonen = !z ? `<div class="aline mut">Schutzgebiete und Flugplätze hier: <b>unbekannt</b> – für diese Gegend ist kein Reisepaket mit Drohnenzonen am Handy (Mehr → Reisepakete → „🚁 Drohnenzonen holen“, dann aufs Handy laden).</div>`
      : (z.drin.length ? z.drin.map(x => `<div class="aline asbad">⚠️ Du bist im Gebiet: ${txt(x)}</div>`).join("") : "")
        + (z.nah.length ? z.nah.map(x => `<div class="aline ${x.z.a === "flug" || x.z.a === "heli" ? (x.m < 5000 ? "aswarn" : "") : "aswarn"}">${txt(x)} – ${x.m < 1000 ? Math.round(x.m / 10) * 10 + " m" : num(x.m / 1000, 1) + " km"} entfernt</div>`).join("") : "")
        + (!z.drin.length && !z.nah.length ? `<div class="aline">Keine Schutzgebiete (bis 1 km), Flugplätze (bis 10 km) oder Militärgelände (bis 3 km) in OpenStreetMap eingetragen – <b>das heißt nicht, dass Fliegen erlaubt ist.</b></div>` : "")
        + `<div class="asrc">OpenStreetMap-Mitwirkende (ODbL), Reisepaket ${esc(z.pakete.join(", "))}, Stand ${fmtDate(z.abruf)} – nicht vollständig, keine amtlichen Geozonen.</div>`;
    const regeln = !cc ? '<div class="mut small">Land unbekannt (offline) – Regeln siehe Länder-Infos.</div>' : c ? ["registrierung", "naturschutz", "hoehe", "flugplatz"].map(k => `<div class="aline"><b>${DR_FELD.find(f => f[0] === k)[1]}:</b> ${lval(c[k], c)}</div>`).join("") : `<div class="aline mut">Drohnen-Regeln für ${esc(landName(cc))}: noch nicht recherchiert – <a href="#" data-act="asLandShow" data-a="${cc}">Länder-Info öffnen</a>.</div>`;
    openSheet("🚁 Hier fliegen?", `<div class="card"><div class="small mut">${esc(name || "Ort")} · ${lat.toFixed(5)}, ${lon.toFixed(5)}${cc ? " · " + flag(cc) + " " + esc(landName(cc)) : ""}</div>
      <h3 style="font-size:16px;margin-top:8px">In der Nähe (OpenStreetMap)</h3>${zonen}
      <h3 style="font-size:16px;margin-top:12px">Regeln${cc ? " in " + esc(landName(cc)) : ""}</h3>${regeln}
      <div class="card note small" style="margin-top:12px">Ob ihr hier fliegen dürft, sagt nur die <b>offizielle Karte</b> (Geozonen, Flughäfen, Sperrgebiete) – dort nachsehen. Dazu kommen Landbesitzer, Schilder vor Ort und Hausregeln (z. B. Campingplatz).</div>
      <div class="row" style="margin-top:8px">${cc ? drKarteBtn(cc) : ""}<a class="btn sm sec" href="${gmaps(lat, lon)}" target="_blank" rel="noopener">📍 Google Maps</a></div></div>`);
  }
  const drBtn = p => drohne() && (p.k === "ort" && p.lat != null || p.spot && p.spot.lat != null) ? `<button class="btn sm sec" data-act="asDrPlan" data-a="${p.id}" title="Drohne: hier fliegen?">🚁</button>` : "";
  // Auftrag am Heimserver abwarten (mit Fortschrittsanzeige)
  async function pollJob(id, titel, erwartet, dauerText) {
    const t0 = Date.now(); let fails = 0;
    progShow(titel, "wird gestartet …", 0, erwartet, dauerText);
    try {
      for (;;) {
        await new Promise(r => setTimeout(r, 3000));
        if (Date.now() - t0 > 8 * 60e3) throw new Error("Das dauert ungewöhnlich lange – bitte später nochmal öffnen.");
        let s; try { s = await call("job?id=" + encodeURIComponent(id)); fails = 0; } catch (e) { if (++fails > 10) throw e; continue; }
        if (s.state === "running") { progShow(titel, s.schritt, s.sek, erwartet, dauerText); continue; }
        if (s.error) throw new Error(s.error);
        return s;
      }
    } finally { progDone(); }
  }
  // Umweltzone für einen Ort (Stadtname) laut Länder-Info
  function uzCheck(stadt, cc) {
    cc = String(cc || "").slice(0, 2).toLowerCase(); if (!cc) return null;
    const c = landOf(cc); if (!c) return { state: "unknown", cc };
    const n = normTxt(stadt); if (!n) return null;
    const hit = (c.uz_staedte || []).find(s => { const m = normTxt(s.stadt); return m && (n.includes(m) || m.includes(n)); });
    return hit ? { state: hit.erlaubt, hit, c } : { state: "none", c };
  }
  const normTxt = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  function uzHTML(r, wo) {
    if (!r) return "";
    if (r.state === "unknown") return `<div class="aline mut">🏙️ Umweltzone ${esc(wo)}: unbekannt – <button class="chip" data-act="asLandShow" data-a="${r.cc}">${flag(r.cc)} Länder-Info anlegen</button></div>`;
    if (r.state === "none") return `<div class="aline mut">🏙️ ${esc(wo)}: keine Umweltzone in der Länder-Info gelistet <span class="asrc">(Stand ${fmtDate(r.c.abruf)}${r.c.geprueft ? "" : ", ungeprüft"})</span></div>`;
    const ic = r.state === "ja" ? "✅" : r.state === "nein" ? "⛔" : r.state === "registrierung" ? "📝" : "❔";
    return `<div class="aline ${r.state === "ja" ? "" : "aswarn"}">🏙️ Umweltzone ${esc(r.hit.stadt)}: ${ic} ${esc(r.hit.regel)} <span class="asrc">(<a href="${esc(r.hit.quelle)}" target="_blank" rel="noopener">${esc(hostOf(r.hit.quelle))}</a>, ${fmtDate(r.c.abruf)})</span></div>`;
  }
  // Maut auf einer Route (aus der Routenprüfung) mit Länder-Info und schon bezahlten Vignetten verbinden
  function mautHTML(r, d) {
    if (!r || !r.laender) return "";
    const out = [`<div class="aline">🌍 Länder: ${r.laender.map(l => `${flag(l.cc)} ${esc(l.name || landName(l.cc))} ${num(l.km)} km`).join(" · ")}</div>`];
    for (const l of r.laender) {
      if (!l.cc) continue; const c = landOf(l.cc), paid = vignFor(l.cc, d || today()), tolls = (r.maut || []).filter(t => t.cc === l.cc), km = tolls.reduce((a, t) => a + t.km, 0);
      const pfl = c && c.maut_pflicht && c.maut_pflicht.wert, ja = pfl && /^ja/i.test(pfl);
      let line = `${flag(l.cc)} `;
      if (paid.length) line += `<span class="asok">✓ ${esc(landName(l.cc))}: ${esc(paid.map(v => v.art).join(", "))} gültig${paid[0].bis ? " bis " + fmtDate(paid[0].bis) : ""}</span>${c && c.maut_sonder && c.maut_sonder.wert ? `<details class="small" style="margin-top:2px"><summary class="aswarn">Achtung: manche Strecken haben eigene Maut (meist Tunnel) – antippen für die Liste</summary>${esc(c.maut_sonder.wert)}</details>` : !c ? ` · <span class="mut">Strecken mit eigener Maut: unbekannt (keine Länder-Info)</span>` : ""}`;
      else if (!c) line += `Maut ${esc(landName(l.cc))}: <b>unbekannt</b> – <button class="chip" data-act="asLandShow" data-a="${l.cc}">Länder-Info anlegen</button>`;
      else if (ja) line += `<b class="aswarn">Maut/Vignette nötig:</b> ${esc(pfl)} <button class="chip" data-act="asLandShow" data-a="${l.cc}">🛒 Kaufen &amp; Ausfüllhilfe</button>`;
      else line += `${pfl ? esc(pfl) : "Maut: unbekannt"} <span class="asrc">(Länder-Info ${fmtDate(c.abruf)})</span>`;
      if (tolls.length) line += `<div class="small">🛣️ Mautstrecken laut OpenStreetMap: ${tolls.length} Abschnitt(e), ${num(km, 1)} km – erste ab <a href="https://www.google.com/maps/search/?api=1&query=${tolls[0].lat},${tolls[0].lon}" target="_blank" rel="noopener">hier</a></div>`;
      out.push(`<div class="aline">${line}</div>`);
    }
    out.push(`<div class="asrc">Mautstrecken: nur was in OpenStreetMap als mautpflichtig eingetragen ist – fehlt dort etwas, weiß die App es nicht. Kosten und Pflicht: Länder-Info.</div>`);
    return out.join("");
  }

  /* ---------- Funktion 14 + 10: Länder und Maut der ganzen Grobroute ---------- */
  function korSegs() {
    // Punkte in Reihenfolge: Start vor der Fähre, Fährhafen, Gebiete, gebuchte Plätze – an jeder Fähre wird die Strecke unterbrochen
    const ev = [];
    for (const s of sections()) if (s.lat != null) ev.push({ d: s.von, o: 2, p: { lat: s.lat, lon: s.lon, name: s.ti } });
    for (const p of S.plan) if (p.k === "buch" && p.spot && p.d && !p.del && p.spot.lat != null) ev.push({ d: p.d, o: 3, p: { lat: p.spot.lat, lon: p.spot.lon, name: p.spot.name } });
    for (const f of ferries()) { if (!f.d) continue; if (f.start && f.start.lat != null) ev.push({ d: f.d, o: 0, p: { lat: f.start.lat, lon: f.start.lon, name: f.start.name } }); if (f.hafen && f.hafen.lat != null) ev.push({ d: f.d, o: 1, p: { lat: f.hafen.lat, lon: f.hafen.lon, name: f.hafen.name }, brk: true });
      if (f.ziel && f.ziel.lat != null) { const ad = ankD(f); ev.push({ d: ad, o: ad > f.d ? -1 : 1.5, p: { lat: f.ziel.lat, lon: f.ziel.lon, name: f.ziel.name }, an: true }); } } // nach der Fähre geht es am Ankunftshafen weiter
    ev.sort((a, b) => a.d.localeCompare(b.d) || a.o - b.o);
    const segs = [[]];
    for (const e of ev) { const cur = segs[segs.length - 1]; const last = cur[cur.length - 1]; if (!last || Math.abs(last.lat - e.p.lat) + Math.abs(last.lon - e.p.lon) > 0.01) { if (e.an && !cur.length) cur.hafenStart = true; cur.push(e.p); } if (e.brk) { cur.hafenEnde = true; segs.push([]); } }
    return segs.filter(s => s.length >= 2);
  }
  function korHTML() {
    const kor = LS.get(korKey(), null);
    if (!kor) return `<div class="small mut" style="margin-top:8px">Länder, Maut und Vignetten entlang der Grobroute: noch nicht geprüft.</div>`;
    return `<div style="margin-top:8px">` + (kor.segs || []).map((s, i) => `<div class="small" style="margin-top:8px"><b>Teilstrecke ${i + 1}: ${esc(kor.namen[i] || "")}</b>${s.error ? ` – <span class="aswarn">${esc(s.error)}</span>` : ` · ${num(s.km)} km`}</div>${s.massenFehler ? `<div class="aline asbad">❌ Mit deinen Maßen keine Route gefunden – vermutlich eine Engstelle auf dieser Teilstrecke. Bitte die Tage einzeln mit „Route prüfen“ ansehen.</div>` : s.massen ? `<div class="asrc">✓ mit deinen Fahrzeugmaßen gerechnet</div>` : ""}${s.error ? "" : mautHTML(s, kor.tage[i])}`).join("")
      + (ferries().some(f => f.hafen && !(f.ziel && f.ziel.lat != null)) ? `<div class="aline aswarn small">⛴️ Bei einer Fähre fehlt der Ankunftshafen – die Strecke danach wird nicht geprüft (Fähre bearbeiten → „Ankunftshafen“).</div>` : "") + `<div class="asrc">Geprüft am ${fmtDT(kor.at)} · openrouteservice + OpenStreetMap</div></div>`;
  }
  async function korRun() {
    const segs = korSegs();
    if (!segs.length) return toast("Für die Routenprüfung braucht es mindestens zwei Punkte mit Position (Gebiet über „Suchen“, Fähre mit Hafen und „Losfahren von“, gebuchte Plätze).", 7000);
    try {
      await loadLaender();
      const j = await call("korridor", { segs: segs.map(s => ({ pts: s.map(p => ({ lat: p.lat, lon: p.lon })), hafenEnde: !!s.hafenEnde, hafenStart: !!s.hafenStart })) });
      const r = await pollJob(j.job, "🌍 Länder und Maut der Route", 30, "dauert meist unter einer Minute");
      if (r.off) return toast("Braucht den openrouteservice-Schlüssel am Heimserver.");
      const kor = { ...r, at: Date.now(), namen: segs.map(s => s[0].name + " → " + s[s.length - 1].name), tage: segs.map(() => null) };
      LS.set(korKey(), kor); render();
      const fehlt = landListe().filter(cc => !landOf(cc));
      toast(fehlt.length ? `Route geprüft. Für ${fehlt.map(landName).join(", ")} fehlt noch eine Länder-Info.` : "✅ Route geprüft", 6000);
    } catch (e) { progDone(); toast(e.message, 6000); }
  }

  /* ---------- Funktion 12: Merkliste „unterwegs entdeckt“ ---------- */
  function merkHierSheet() {
    A._mk = { ph: null };
    openSheet("📌 Hier merken", `<div class="card"><div class="mut small">Speichert deinen Standort – geht auch ohne Netz. Der Ort landet bei Planen → Orte als „unterwegs entdeckt“.</div>
      <label>Was ist hier? (optional)</label><input id="asMkT" placeholder="z. B. Schild Burgruine, Tipp vom Wirt">
      <label>Notiz (optional – 🎤 auf der Tastatur zum Diktieren)</label><textarea id="asMkN" style="min-height:80px"></textarea>
      <label>Foto (optional)</label><input type="file" accept="image/*" capture="environment" id="asMkP"><div id="asMkPv"></div>
      <button class="btn big" style="margin-top:12px" data-act="asMerkSave">📌 Standort merken</button></div>`, () => {
      $("#asMkP").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const bmp = await createImageBitmap(f); A._mk.ph = await resize(bmp, 480, 0.6, true); bmp.close && bmp.close(); $("#asMkPv").innerHTML = `<img src="${A._mk.ph}" style="max-width:160px;border-radius:8px;margin-top:6px">`; } catch (x) { toast("Foto konnte nicht gelesen werden"); } };
    });
  }
  async function merkHierSave() {
    let pos; try { pos = await withProg("📌 Hier merken", "GPS wird abgefragt …", () => getPos({ maximumAge: 30000 }), 15); } catch (e) { return toast("Standort nicht gefunden: " + (e.message || e)); }
    let ti = $("#asMkT").value.trim();
    if (!ti && navigator.onLine) { try { const g = await geoName(pos.lat, pos.lon); ti = g.name ? "Bei " + g.name : ""; } catch (e) {} }
    if (!ti) ti = "Gemerkter Ort " + new Date().toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" });
    await addPlan({ k: "ort", ti, note: $("#asMkN").value.trim(), lat: +pos.lat.toFixed(6), lon: +pos.lon.toFixed(6), d: null, t: Date.now(), src: "unterwegs", am: today(), ph: A._mk.ph || null });
    toast("📌 Gemerkt – steht bei Planen → Orte"); history.back();
  }
  function merkNear(c, km = 30) {
    if (!c) return [];
    return S.plan.filter(p => p.k === "ort" && !p.done && !p.del && p.lat != null && !p.aid).map(p => ({ p, km: dist(c, p) / 1000 })).filter(x => x.km <= km).sort((a, b) => (b.p.src === "unterwegs") - (a.p.src === "unterwegs") || a.km - b.km).slice(0, 8);
  }
  function merkNearHTML() {
    const l = merkNear(A.center); if (!l.length) return "";
    return `<div class="card"><h3 style="font-size:16px">📌 Eure gemerkten Orte in der Nähe</h3>${l.map(x => `<div class="it"><div class="grow"><b>${x.p.src === "unterwegs" ? "📌" : "📍"} ${esc(x.p.ti)}</b><div class="mut small">${x.p.src === "unterwegs" ? "unterwegs entdeckt" + (x.p.am ? " am " + fmtShort(x.p.am) : "") + " · " : ""}Luftlinie ${num(x.km, 1)} km${x.p.d ? " · geplant " + fmtShort(x.p.d) : ""}</div></div>${x.p.ph ? `<img src="${x.p.ph}" style="width:46px;height:46px;object-fit:cover;border-radius:6px">` : ""}</div>`).join("")}
      <button class="btn sec" style="margin-top:8px" data-act="asMerkInfo" ${A.busy ? "disabled" : ""}>🔎 Infos ergänzen (Eintritt, Kurzinfo, Fahrzeit)</button></div>`;
  }

  /* ================= Stufe 3 (Teil B) ================= */

  /* ---------- Funktion 9: Reisekasse mit Belegfoto ---------- */
  const rubName = c => String(c || "").split(" ").slice(1).join(" ") || String(c || "");
  const CUR = ["EUR", "GBP", "CHF", "DKK", "SEK", "NOK", "CZK", "HUF", "PLN", "USD"];
  const CUR_SYM = { "£": "GBP", "€": "EUR", "$": "USD", "CHF": "CHF", "kr": "DKK" };
  // Tageskurs: Frankfurter-API (Kurse der Europäischen Zentralbank, kostenlos, ohne Schlüssel)
  async function kursFuer(cur, d) {
    if (!cur || cur === "EUR") return { kurs: 1 };
    const key = `${cur}_${d}`, all = LS.get("rt_as_kurs", {});
    if (all[key]) return all[key];
    if (!navigator.onLine) return null;
    try {
      const day = d > today() ? today() : d;
      const j = await (await fetch(`https://api.frankfurter.dev/v1/${day}?base=${cur}&symbols=EUR`)).json();
      if (!j.rates || !j.rates.EUR) return null;
      const r = { kurs: j.rates.EUR, am: j.date, quelle: "EZB-Referenzkurs (frankfurter.dev)" }; all[key] = r; LS.set("rt_as_kurs", all); return r;
    } catch (e) { return null; }
  }
  async function belegList() { try { return (await ADB.byTrip("belege", S.trip.id)).sort((a, b) => b.t - a.t); } catch (e) { return []; } }
  function kasseHTML() { return `<div class="card" id="asKasse"><div class="row"><button class="btn grow" data-act="asBeleg">🧾 Beleg fotografieren</button><button class="btn sec" data-act="asAusw">📊 Auswertung</button><button class="btn sec" data-act="asRub" title="Rubriken ändern">🏷️</button></div><div id="asKQ" class="small"></div></div>`; }
  async function mountKasse() {
    const el = $("#asKQ"); if (!el) return;
    const bl = await belegList(), offen = bl.filter(b => b.status !== "fertig"), d0 = today();
    const ausBuch = buchungsPreise();
    el.innerHTML = (offen.length ? `<div style="margin-top:8px"><b>Belege in der Warteschlange</b>${offen.map(b => `<div class="it"><div class="grow">🧾 ${fmtDT(b.t)} · ${b.fotos.length} Foto(s)<div class="mut small">${b.status === "gelesen" ? "✅ gelesen – bitte bestätigen" : b.err ? "⚠️ " + esc(b.err) : navigator.onLine ? "⏳ wird gelesen …" : "⏳ wartet auf Netz"}</div></div>${b.status === "gelesen" ? `<button class="btn sm" data-act="asBelegOk" data-a="${b.id}">Prüfen</button>` : `<button class="btn sm sec" data-act="asBelegOk" data-a="${b.id}">Von Hand</button>`}<button class="x" data-act="asBelegDel" data-a="${b.id}">✕</button></div>`).join("")}</div>` : "")
      + (ausBuch.length ? `<div style="margin-top:8px"><b>Aus Buchungen eintragen</b>${ausBuch.map(x => `<div class="it"><div class="grow">${esc(x.ti)}<div class="mut small">${esc(x.preis)}${x.d ? " · " + fmtShort(x.d) : ""}</div></div><button class="btn sm sec" data-act="asAusBuch" data-a="${x.id}">＋ Eintragen</button></div>`).join("")}</div>` : "");
    if (offen.some(b => b.status === "wartet") && navigator.onLine) belegQueue();
  }
  // Platzpreis aus „Auswählen“ und Fährpreis: als Ausgabe vorschlagen (noch nicht eingetragene)
  function buchungsPreise() {
    const done = new Set(S.money.filter(m => m.aid).map(m => m.aid));
    return S.plan.filter(p => p.k === "buch" && !p.del && !done.has(p.id) && ((p.spot && p.spot.preis && p.spot.preis.wert) || (p.typ === "faehre" && p.preis)))
      .map(p => ({ id: p.id, ti: p.ti, d: p.d, preis: p.typ === "faehre" ? p.preis : p.spot.preis.wert + (p.nights > 1 ? ` · ${p.nights} Nächte` : "") }));
  }
  function parsePreis(s) {
    s = String(s || ""); const m = s.match(/(£|€|\$|EUR|GBP|CHF|USD)\s?(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s?(£|€|EUR|GBP|CHF|USD)/i);
    if (!m) return null; const sym = (m[1] || m[4]).toUpperCase(), n = parseFloat((m[2] || m[3]).replace(",", "."));
    return { betrag: n, cur: CUR_SYM[sym] || sym };
  }
  function belegSheet() {
    A._bl = { fotos: [] };
    openSheet("🧾 Beleg fotografieren", `<div class="card"><div class="mut small">Das Foto wird sofort im Handy gespeichert. Mit Netz liest der Assistent Betrag, Währung, Datum und Händler aus (Kosten unter 1 Cent) – ohne Netz später automatisch. Du prüfst alles, bevor es gespeichert wird.</div>
      <div id="asBlF" class="grid" style="margin-top:10px"></div>
      <input type="file" accept="image/*" capture="environment" id="asBlIn" style="display:none">
      <button class="btn big" style="margin-top:10px" data-act="asBlFoto" id="asBlBtn">📸 Foto aufnehmen</button>
      <div class="mut small" style="margin-top:6px">Langer Beleg? Mehrere Fotos von oben nach unten, sie dürfen sich überschneiden.</div>
      <button class="btn big sec" style="margin-top:10px" data-act="asBlSave" id="asBlSave" disabled>✅ Beleg speichern</button></div>`, () => {
      $("#asBlIn").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return;
        try { const bmp = await createImageBitmap(f); const blob = await resize(bmp, 1800, 0.82, false); bmp.close && bmp.close(); A._bl.fotos.push(blob); drawBl(); } catch (x) { toast("Foto konnte nicht gelesen werden"); } };
    });
  }
  function drawBl() {
    const el = $("#asBlF"); if (!el) return;
    el.innerHTML = A._bl.fotos.map((b, i) => `<div class="ph"><img src="${URL.createObjectURL(b)}" alt=""><span class="fav">${i + 1}</span></div>`).join("");
    $("#asBlBtn").textContent = A._bl.fotos.length ? "📸 Weiteres Foto (Beleg geht weiter)" : "📸 Foto aufnehmen"; $("#asBlSave").disabled = !A._bl.fotos.length;
  }
  async function belegSave() {
    const b = { id: uid(), trip: S.trip.id, t: Date.now(), fotos: A._bl.fotos, ids: A._bl.fotos.map(() => uid()), up: A._bl.fotos.map(() => false), status: "wartet" };
    await ADB.put("belege", b); toast(navigator.onLine ? "🧾 Gespeichert – wird gelesen …" : "🧾 Gespeichert – wird gelesen, sobald Netz da ist", 4000);
    history.back(); belegQueue(b.id);
  }
  let queueRuns = false;
  async function belegQueue(openId) {
    if (queueRuns || !navigator.onLine || !SRV || !S.trip) return; queueRuns = true;
    try {
      for (const b of (await belegList()).filter(x => x.status === "wartet").reverse()) {
        try {
          for (let i = 0; i < b.fotos.length; i++) if (!b.up[i]) {
            const r = await fetch(aurl(`beleg?id=${b.ids[i]}`), { method: "PUT", body: b.fotos[i] }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Hochladen fehlgeschlagen");
            b.up[i] = true; await ADB.put("belege", b);
          }
          const res = await call("beleglesen", { fotos: b.ids, rubriken: CATS.map(rubName) });
          b.res = res; b.status = "gelesen"; b.err = null; await ADB.put("belege", b);
          if (openId === b.id) belegOk(b.id); else toast("🧾 Beleg gelesen – bei Ausgaben bestätigen", 4000);
        } catch (e) { b.err = e.message; await ADB.put("belege", b); if (/Tageslimit|Schlüssel|nicht erreichbar|kein Netz/i.test(e.message)) break; }
      }
    } finally { queueRuns = false; }
    if ($("#asKQ")) mountKasse();
  }
  // Bestätigen (Beleg gelesen, von Hand oder aus Buchung) – nichts wird ohne diesen Schritt gespeichert
  async function belegOk(belegId, fromPlan) {
    let r = {}, b = null, p = null;
    if (belegId) { b = (await belegList()).find(x => x.id === belegId); if (!b) return; r = b.res || {}; }
    if (fromPlan) { p = S.plan.find(x => x.id === fromPlan); const pr = parsePreis(p && (p.typ === "faehre" ? p.preis : p.spot && p.spot.preis && p.spot.preis.wert)); r = { betrag: pr && pr.betrag * (p.typ === "faehre" ? 1 : (p.nights || 1)), waehrung: pr ? pr.cur : "", datum: p.d || "", haendler: (p.spot && p.spot.name) || p.betreiber || p.strecke || "", rubrik: p.typ === "faehre" ? "Fähre" : (p.spot && p.spot.art === "camping") ? "Campingplatz" : "Campingplatz", lesbar: !!pr, unsicher: pr ? (p.typ === "faehre" ? "" : "Preis von der Webseite × Nächte – bitte mit der Rechnung vergleichen.") : "Preis nicht eindeutig lesbar – bitte eintippen." }; }
    A._bk = { belegId, planId: fromPlan || null, cat: CATS.find(c => rubName(c) === r.rubrik) || CATS[CATS.length - 1], liter: r.liter || null, preis_l: r.preis_l || null, uhrzeit: r.uhrzeit || "" };
    const fotos = b ? b.fotos.map(f => `<img src="${URL.createObjectURL(f)}" style="width:100%;border-radius:8px;margin-top:6px">`).join("") : "";
    openSheet("💶 Ausgabe prüfen", `<div class="card">
      ${belegId && !r.lesbar && b && b.res ? '<div class="aswarn small">Der Beleg war nicht sicher lesbar – bitte die Felder selbst ausfüllen.</div>' : ""}${r.unsicher ? `<div class="aswarn small">❔ ${esc(r.unsicher)}</div>` : ""}
      <div class="row"><div class="grow"><label>Betrag</label><input id="asBkB" type="text" inputmode="decimal" value="${r.betrag != null ? (+r.betrag).toFixed(2).replace(".", ",") : ""}"></div><div><label>Währung</label><select id="asBkC" style="width:100px">${CUR.map(c => `<option ${c === (r.waehrung || (S.trip && tripCountries().includes("GB") ? "GBP" : "EUR")) ? "selected" : ""}>${c}</option>`).join("")}</select></div></div>
      <div id="asBkE" class="small mut"></div>
      <div class="row"><div class="grow"><label>Datum</label><input id="asBkD" type="date" value="${esc(r.datum || today())}"></div></div>
      <label>Händler / wofür</label><input id="asBkH" value="${esc(r.haendler || "")}">
      <label>Rubrik</label><div class="chips">${CATS.map(c => `<button class="chip ${c === A._bk.cat ? "on" : ""}" data-act="asBkCat" data-a="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <div id="asTb"></div>
      <label>Notiz (optional)</label><input id="asBkN">
      <button class="btn big" style="margin-top:12px" data-act="asBkSave">💾 Ausgabe speichern</button>
      ${b ? `<div class="mut small" style="margin-top:8px">Gelesen vom Assistenten – Kartennummern werden nie übernommen.</div>${fotos}` : ""}</div>`, () => {
      const upd = async () => { const v = parseFloat(($("#asBkB").value || "").replace(",", ".")), c = $("#asBkC").value, d = $("#asBkD").value || today(), el = $("#asBkE"); if (!el) return;
        const ausser = S.trip && (d < S.trip.start || d > S.trip.end) ? `<div class="aswarn">⚠️ Das Datum liegt außerhalb der Reise (${fmtDate(S.trip.start)} – ${fmtDate(S.trip.end)}) – bitte prüfen.</div>` : "";
        if (c === "EUR" || !v) { el.innerHTML = ausser; return; } el.textContent = "Kurs wird geholt …"; const k = await kursFuer(c, d);
        el.innerHTML = ausser + (k ? `= <b>${num(v * k.kurs, 2)} €</b> (1 ${c} = ${num(k.kurs, 4)} €, ${esc(k.quelle)}, ${fmtDate(k.am)})` : `<span class="aswarn">Kurs ohne Netz nicht verfügbar – wird beim Speichern mit Netz nachgeholt, sonst bitte Euro-Betrag in die Notiz.</span>`); };
      ["asBkB", "asBkC", "asBkD"].forEach(id => { const x = $("#" + id); x.oninput = x.onchange = upd; }); upd();
      drawTb();
    });
  }

  /* ---------- Tankbeleg auch ins Tankbuch (gleicher Heimserver, Datenbank tankbuch/daten) ---------- */
  const TB = () => `${SRV}/db/tankbuch/daten`;
  const MI = 1.609344;
  let TBV = null; // Fahrzeuge + letzter Stand aus dem Tankbuch
  async function tbLoad() {
    try {
      const [v, e] = await Promise.all([fetch(TB() + "/v.json").then(r => r.json()), fetch(TB() + "/e.json").then(r => r.json())]);
      const last = {}; for (const x of Object.values(e || {})) if (!last[x.v] || x.odo > last[x.v].odo) last[x.v] = x;
      TBV = Object.entries(v || {}).filter(([, x]) => x.typ === "km" && !x.archiv).map(([id, x]) => ({ id, name: x.name, last: last[id] || null }));
      LS.set("rt_as_tbv", TBV);
    } catch (e) { TBV = LS.get("rt_as_tbv", null); }
    return TBV;
  }
  async function drawTb() {
    const el = $("#asTb"); if (!el) return;
    if (rubName(A._bk.cat) !== "Sprit") { el.innerHTML = ""; return; }
    if (!TBV) { el.innerHTML = '<div class="mut small" style="margin-top:8px">Tankbuch wird geladen …</div>'; await tbLoad(); }
    if (!TBV || !TBV.length) { el.innerHTML = '<div class="mut small" style="margin-top:8px">⛽ Tankbuch nicht erreichbar – die Tankung bitte später dort eintragen.</div>'; return; }
    const vSel = LS.get("rt_as_tb_v", "") , u = LS.get("rt_as_tb_u", "km"), cur = TBV.find(x => x.id === vSel) || TBV.find(x => /transit/i.test(x.name)) || TBV[0];
    el.innerHTML = `<div class="card" style="margin:12px 0 0;background:#f6f1e7"><label class="ck" style="margin:0"><input type="checkbox" class="check" id="asTbOn" checked> <b>⛽ Auch ins Tankbuch eintragen</b></label>
      <div id="asTbF"><div class="row"><div class="grow"><label>Fahrzeug</label><select id="asTbV">${TBV.map(x => `<option value="${x.id}" ${x === cur ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div></div>
      <div class="row"><div class="grow"><label>Tachostand</label><input id="asTbO" type="text" inputmode="decimal"></div><div><label>&nbsp;</label><select id="asTbU" style="width:110px"><option value="km" ${u === "km" ? "selected" : ""}>km</option><option value="mi" ${u === "mi" ? "selected" : ""}>Meilen</option></select></div></div>
      <div id="asTbH" class="small mut"></div>
      <div class="row"><div class="grow"><label>Liter</label><input id="asTbL" type="text" inputmode="decimal" value="${A._bk.liter != null ? String(A._bk.liter).replace(".", ",") : ""}"></div><div class="grow"><label>Preis pro Liter</label><input id="asTbP" type="text" inputmode="decimal" value="${A._bk.preis_l != null ? String(A._bk.preis_l).replace(".", ",") : ""}"></div></div>
      <label class="ck"><input type="checkbox" class="check" id="asTbVoll" checked> Vollgetankt</label>
      <div class="mut small">Der Tachostand steht auf keinem Beleg – bitte ablesen. Preis pro Liter in der Währung oben.</div></div></div>`;
    const hint = () => { const t = TBV.find(x => x.id === $("#asTbV").value), mi = $("#asTbU").value === "mi", o = parseFloat(($("#asTbO").value || "").replace(/\s/g, "").replace(",", ".")), h = $("#asTbH"); if (!h) return;
      const last = t && t.last ? `zuletzt ${num(t.last.odo)} km${t.last.odoMi ? ` (${num(t.last.odoMi)} mi)` : ""} am ${fmtDate(String(t.last.d).slice(0, 10))}` : "noch keine Tankung";
      if (!isFinite(o)) { h.textContent = last; return; }
      const okm = mi ? o * MI : o, dkm = t && t.last ? okm - t.last.odo : null;
      h.innerHTML = `${mi ? `= ${num(okm)} km · ` : ""}${dkm == null ? last : dkm <= 0 ? `<span class="aswarn">⚠ kleiner als der letzte Stand (${last})${mi ? "" : " – Tacho auf Meilen? Dann „Meilen“ wählen."}</span>` : `+${num(dkm)} km seit der letzten Tankung`}`; };
    ["asTbV", "asTbU", "asTbO"].forEach(id => { const x = $("#" + id); x.oninput = x.onchange = () => { if (id === "asTbV") LS.set("rt_as_tb_v", x.value); if (id === "asTbU") LS.set("rt_as_tb_u", x.value); hint(); }; });
    $("#asTbOn").onchange = e => { $("#asTbF").style.display = e.target.checked ? "" : "none"; };
    hint();
  }
  // Tankung ins Tankbuch schreiben; ohne Verbindung im Handy merken und später nachschicken
  async function tbPut(id, val) {
    try { const r = await fetch(`${TB()}/e/${id}.json`, { method: "PUT", body: JSON.stringify(val) }); if (!r.ok) throw new Error(r.status); return true; }
    catch (e) { const q = LS.get("rt_as_tb_queue", {}); q[id] = val; LS.set("rt_as_tb_queue", q); return false; }
  }
  async function tbFlush() { const q = LS.get("rt_as_tb_queue", {}); for (const [id, val] of Object.entries(q)) { try { const r = await fetch(`${TB()}/e/${id}.json`, { method: "PUT", body: JSON.stringify(val) }); if (r.ok) { delete q[id]; LS.set("rt_as_tb_queue", q); } } catch (e) { return; } } }
  async function belegSaveMoney() {
    const v = parseFloat(($("#asBkB").value || "").replace(",", ".")); if (!v || v <= 0) return toast("Betrag eingeben");
    const cur = $("#asBkC").value, d = $("#asBkD").value || today(), h = $("#asBkH").value.trim(), n = $("#asBkN").value.trim();
    const k = await kursFuer(cur, d); if (!k) return toast("Für Fremdwährung braucht es einmal Netz für den Tageskurs.", 5000);
    // Tankbuch: Werte prüfen, bevor irgendetwas gespeichert wird
    let tb = null;
    if (rubName(A._bk.cat) === "Sprit" && $("#asTbOn") && $("#asTbOn").checked) {
      const pn = id => parseFloat(($("#" + id).value || "").replace(/\s/g, "").replace(",", "."));
      const o = pn("asTbO"), l = pn("asTbL"), mi = $("#asTbU").value === "mi"; let p = pn("asTbP");
      if (!isFinite(o) || o <= 0) return toast("Bitte den Tachostand eintragen – oder „Auch ins Tankbuch“ abhaken.", 5000);
      if (!isFinite(l) || l <= 0) return toast("Bitte die Liter eintragen.", 4000);
      if (!isFinite(p) || p <= 0) p = v / l;
      tb = { v: $("#asTbV").value, d: d + "T" + (A._bk.uhrzeit && /^\d{1,2}:\d\d$/.test(A._bk.uhrzeit) ? A._bk.uhrzeit.padStart(5, "0") : "12:00"), odo: mi ? Math.round(o * MI * 10) / 10 : o, l, ppl: Math.round(p * k.kurs * 1000) / 1000, voll: $("#asTbVoll").checked ? 1 : 0, note: [h, "aus dem Reisetagebuch"].filter(Boolean).join(" – ") };
      if (mi) tb.odoMi = o;
      if (cur !== "EUR") { tb.cur = cur; tb.pplOrig = Math.round(p * 1000) / 1000; tb.kurs = k.kurs; }
    }
    const b = A._bk.belegId ? (await belegList()).find(x => x.id === A._bk.belegId) : null;
    const m = { id: uid(), trip: S.trip.id, t: dayDate(d).getTime() + 12 * 3600e3, d, eur: Math.round(v * k.kurs * 100) / 100, cat: A._bk.cat, note: [h, n].filter(Boolean).join(" – "),
      betrag: v, cur, kurs: k.kurs, kursAm: k.am || null, haendler: h, beleg: b ? b.id : null, bfotos: b ? b.ids : null, aid: A._bk.planId || null, src: b ? "beleg" : A._bk.planId ? "buchung" : "hand" };
    S.money.push(m); await put("money", m);
    if (b) { b.status = "fertig"; b.moneyId = m.id; await ADB.put("belege", b); }
    if (tb) {
      const tid = "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); m.tank = tid; await put("money", m);
      const ok = await tbPut(tid, tb); TBV = null;
      toast(ok ? "💶 Ausgabe gespeichert · ⛽ auch im Tankbuch" : "💶 Ausgabe gespeichert · ⛽ Tankbuch wird nachgetragen, sobald Verbindung da ist", 5000);
    } else toast("💶 Ausgabe gespeichert");
    history.back(); setTimeout(() => { if (typeof moneySheet === "function" && $("#sheet").classList.contains("open")) moneySheet(); }, 200);
  }
  async function belegShow(moneyId) {
    const m = S.money.find(x => x.id === moneyId); if (!m || !m.bfotos) return;
    const loc = m.beleg ? (await belegList()).find(x => x.id === m.beleg) : null;
    const srcs = loc ? loc.fotos.map(f => URL.createObjectURL(f)) : m.bfotos.map(id => aurl(`beleg?id=${id}`));
    openSheet("🧾 Beleg", `<div class="card"><b>${esc(m.note || m.cat)}</b> · ${m.cur && m.cur !== "EUR" ? `${num(m.betrag, 2)} ${m.cur} = ` : ""}${num(m.eur, 2)} €<div class="mut small">${fmtDate(m.d)}${m.an ? " · " + esc(m.an) : ""}</div>${srcs.map(s => `<img src="${s}" style="width:100%;border-radius:8px;margin-top:8px" alt="Beleg (braucht ggf. Netz)">`).join("")}</div>`);
  }
  // Auswertung: pro Tag, Rubrik, Land, ganze Reise; Durchschnitt pro Tag und pro Übernachtung; Tabelle zum Herunterladen
  function moneyLand(m) {
    const e = S.entries.find(x => x.d === m.d); if (e && e.pl && e.pl.cc) return e.pl.cc.slice(0, 2).toUpperCase();
    if (e && e.pl && e.pl.country) { const hit = Object.entries(NAMEN).find(([, n]) => n.toLowerCase() === e.pl.country.toLowerCase()); if (hit) return hit[0].toUpperCase(); }
    const byCur = { GBP: "GB", CHF: "CH", DKK: "DK", SEK: "SE", NOK: "NO", CZK: "CZ", HUF: "HU", PLN: "PL" }[m.cur]; if (byCur) return byCur;
    const l = dayLoc(m.d); if (l && l.cc) return l.cc.slice(0, 2).toUpperCase();
    return "?";
  }
  function auswSheet() {
    const t = S.trip, L = S.money.filter(m => !m.del), tot = L.reduce((s, m) => s + (+m.eur || 0), 0);
    const nDays = Math.max(1, Math.min(diffDays(t.start, today()), diffDays(t.start, t.end)) + 1);
    const naechte = S.plan.filter(p => p.k === "buch" && p.spot && !p.del).reduce((s, p) => s + (p.nights || 1), 0) || Math.max(1, nDays - 1);
    const grp = f => { const o = {}; for (const m of L) { const k = f(m); o[k] = (o[k] || 0) + (+m.eur || 0); } return Object.entries(o); };
    const bars = (rows, lab) => rows.map(([k, v]) => `<div style="margin-top:6px"><div class="row small"><span class="grow">${lab(k)}</span><b>${num(v, 2)} €</b></div><div class="bar2"><i style="width:${tot ? v / tot * 100 : 0}%"></i></div></div>`).join("");
    openSheet("📊 Auswertung", `<div class="card"><div class="kpis"><div class="kpi"><b>${num(tot, 2)} €</b><span>ganze Reise</span></div><div class="kpi"><b>${num(tot / nDays, 2)} €</b><span>pro Tag (${nDays})</span></div><div class="kpi"><b>${num(tot / naechte, 2)} €</b><span>pro Übernachtung (${naechte})</span></div></div>
      ${L.some(m => m.cur && m.cur !== "EUR") ? '<div class="mut small" style="margin-top:6px">Fremdwährungen umgerechnet mit dem EZB-Kurs des Tages (frankfurter.dev).</div>' : ""}</div>
      <div class="card"><h3>Nach Rubrik</h3>${bars(grp(m => m.cat).sort((a, b) => b[1] - a[1]), k => esc(k))}</div>
      <div class="card"><h3>Nach Land</h3>${bars(grp(moneyLand).sort((a, b) => b[1] - a[1]), k => k === "?" ? "unbekannt" : `${flag(k)} ${esc(landName(k.toLowerCase()))}`)}</div>
      <div class="card"><h3>Nach Tag</h3>${bars(grp(m => m.d || ymd(new Date(m.t))).sort((a, b) => a[0].localeCompare(b[0])), k => esc(fmtShort(k)))}</div>
      <button class="btn big sec" data-act="asCsv">⬇️ Tabelle herunterladen (CSV für Excel)</button>`);
  }
  function csvSave() {
    const q = s => `"${String(s == null ? "" : s).replace(/"/g, '""')}"`;
    const rows = [["Datum", "Rubrik", "Händler/Notiz", "Betrag", "Währung", "Kurs", "Euro", "Land", "Wer", "Beleg"].map(q).join(";")]
      .concat(S.money.filter(m => !m.del).sort((a, b) => (a.d || "").localeCompare(b.d || "")).map(m => [m.d || ymd(new Date(m.t)), m.cat, m.note, num(m.betrag != null ? m.betrag : m.eur, 2), m.cur || "EUR", m.kurs ? num(m.kurs, 4) : "", num(m.eur, 2), moneyLand(m), m.an || "", m.beleg ? "ja" : ""].map(q).join(";")));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + rows.join("\r\n")], { type: "text/csv" })); a.download = `Ausgaben ${S.trip.title}.csv`; a.click();
  }
  function rubSheet() {
    openSheet("🏷️ Rubriken", `<div class="card"><div class="mut small">Eine Rubrik pro Zeile, vorne ein Symbol (z. B. „⛽ Sprit“). Bestehende Ausgaben behalten ihre Rubrik.</div><textarea id="asRub" style="min-height:240px">${esc(CATS.join("\n"))}</textarea><button class="btn big" style="margin-top:10px" data-act="asRubSave">💾 Speichern</button></div>`);
  }

  /* ---------- Funktion 11: Tagebuchtext-Entwurf ---------- */
  const ewKey = d => `ew_${S.trip.id}_${d}_${me.id}`;
  function entwurfHTML(d) { return SRV && me ? `<div id="asEw" data-d="${d}" class="card" style="margin:10px 0 0;background:#f6f1e7"><div class="row"><b class="grow">✨ Entwurf vom Assistenten</b><button class="btn sm sec" data-act="asEwOpen" data-a="${d}">Erstellen</button></div><div id="asEwBody" class="small mut">Nur für dich – ${esc(me.name)} – und nie mit Freunden geteilt. Dein Text bleibt unverändert.</div></div>` : ""; }
  async function mountEntwurf(d) { const hit = await ADB.get("kv", ewKey(d)).catch(() => null); if (hit && hit.v) drawEw(d, hit.v); }
  function drawEw(d, r) {
    const el = $("#asEwBody"); if (!el) return;
    el.classList.remove("mut");
    el.innerHTML = `<div style="white-space:pre-wrap;font:15px/1.5 Georgia,serif;margin-top:6px">${esc(r.text)}</div>${r.fehlt ? `<div class="mut small" style="margin-top:6px">💡 Damit es lebendiger wird: ${esc(r.fehlt)}</div>` : ""}
      <div class="asrc">Entwurf vom ${fmtDT(r.at)}${r.mitFotos ? ` · mit ${r.mitFotos} Fotos` : " · ohne Fotos"} – nur aus euren Angaben, nichts dazuerfunden</div>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-act="asEwUse" data-a="${d}">⤵️ In meinen Text übernehmen</button><button class="btn sm sec" data-act="asEwCopy" data-a="${d}">📋</button><button class="btn sm sec" data-act="asEwDel" data-a="${d}">🗑</button></div>`;
  }
  function ewSheet(d) {
    const st = LS.get("rt_as_stil_" + me.id, { ton: "", vorlage: "" });
    openSheet("✨ Entwurf für " + fmtShort(d), `<div class="card"><div class="mut small">Der Assistent schreibt aus euren Angaben (Fotos-Zeiten, Route, Kilometer, besuchte Ziele, Platz, Wetter) und deinen Stichworten einen Entwurf. Er erfindet nichts dazu. Kosten ca. 1–3 Cent.</div>
      <label>Deine Stichworte (optional – 🎤 auf der Tastatur)</label><textarea id="asEwK" style="min-height:90px" placeholder="z. B. Regen am Vormittag, Fish &amp; Chips in Oban, Seehunde gesehen"></textarea>
      <label class="ck"><input type="checkbox" class="check" id="asEwF"> Fotos dieses Tages mitschicken (kleine Vorschaubilder, nur für diesen Entwurf)</label>
      <details style="margin-top:10px"><summary class="small">Ton und Stilvorlage</summary>
        <label>Ton</label><input id="asEwT" value="${esc(st.ton)}" placeholder="z. B. locker, mit Humor, 150 Wörter">
        <label>Stilvorlage (ein Beispieltext von dir)</label><textarea id="asEwV" style="min-height:90px">${esc(st.vorlage)}</textarea></details>
      <button class="btn big" style="margin-top:12px" data-act="asEwGo" data-a="${d}">✨ Entwurf erstellen</button></div>`);
  }
  function dayData(d) {
    const e = S.entries.find(x => x.d === d) || {}, mine = S.texts.find(x => x.trip === S.trip.id && x.d === d && x.au === me.id) || S.texts.find(x => x.id === `${S.trip.id}_${d}_${me.id}`);
    const hhmm = t => new Date(t).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" });
    const tr = S.track.filter(p => ymd(new Date(p.t)) === d);
    const ziele = S.plan.filter(p => p.k === "ort" && p.d === d && !p.del).map(p => ({ name: p.ti, besucht: !!p.done, info: (p.note || "").slice(0, 200) }));
    const sp = nachtP(d), fs = ferryOn(d);
    return { tag: d, wochentag: dayDate(d).toLocaleDateString("de-AT", { weekday: "long" }), reise: S.trip.title, tagNr: diffDays(S.trip.start, d) + 1,
      ueberschrift: e.ti || "", ort: e.pl ? [e.pl.name, e.pl.country].filter(Boolean).join(", ") : "", wetter: e.w ? { beschreibung: WMO(e.w.c), min: e.w.min, max: e.w.max } : null,
      kilometer: tr.length > 1 ? Math.round(km(tr.filter(p => !p.stop)) * 10) / 10 : null, stopps: tr.filter(p => p.stop).map(p => ({ zeit: hhmm(p.t), ort: p.stop })),
      fotos: photosOf(d).slice(0, 40).map(p => ({ zeit: p.t ? hhmm(p.t) : null, bildtext: p.cap || null, favorit: !!p.fav })),
      ziele, uebernachtung: sp ? { name: sp.spot.name, art: sp.spot.art } : null, faehre: fs.map(f => ({ strecke: f.strecke, zeit: f.zeit })),
      eigenerBisherigerText: mine && (mine.x || "").trim() ? mine.x.trim().slice(0, 3000) : null };
  }
  async function ewGo(d) {
    const st = { ton: $("#asEwT").value.trim(), vorlage: $("#asEwV").value.trim() }; LS.set("rt_as_stil_" + me.id, st);
    const daten = { ...dayData(d), stichworte: $("#asEwK").value.trim() || null };
    const bilder = $("#asEwF").checked ? photosOf(d).filter(p => /^data:image\/jpeg/.test(p.th || "")).sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0)).slice(0, 6).map(p => p.th) : [];
    try {
      const r = await withProg("✨ Tagebuch-Entwurf", "Der Assistent schreibt …", () => call("entwurf", { d, au: me.id, an: me.name, daten, bilder, ton: st.ton, stil: st.vorlage }), 25, "dauert meist unter 30 Sekunden");
      await ADB.put("kv", { id: ewKey(d), v: r, at: Date.now() });
      history.back(); setTimeout(() => drawEw(d, r), 300);
    } catch (e) { toast(e.message, 6000); }
  }
  async function ewUse(d) {
    const hit = await ADB.get("kv", ewKey(d)).catch(() => null), ta = $("#eX"); if (!hit || !ta) return;
    const cur = ta.value.trim();
    if (cur && !confirm("Du hast schon Text. Den Entwurf darunter anhängen? (Dein Text bleibt erhalten.)")) return;
    ta.value = cur ? cur + "\n\n" + hit.v.text : hit.v.text; ta.oninput && ta.oninput(); toast("⤵️ Übernommen – du kannst ihn jetzt ändern");
  }

  /* ---------- Funktion 5: Hinweise aus Bewertungen ---------- */
  const BEW_THEMA = { zufahrt_eng: "Zufahrt", steigung: "Steigung", boden: "Boden", platzgroesse: "Platzgröße", hoehe: "Höhe (Bäume, Durchfahrten)", sonstiges: "Sonstiges" };
  const BEW_GESPERRT = /(^|.)(tripadvisor|trivago|expedia|booking|campercontact|park4night|google)./; // Nutzungsbedingungen verbieten das Auslesen
  const bewOf = id => { const r = LS.get("rt_as_bew", {})[id]; if (!r) return null; const h = r.hinweise.filter(x => !BEW_GESPERRT.test(hostOf(x.quelle))); return { ...r, hinweise: h, entfernt: r.hinweise.length - h.length }; };
  function bewHTML(it) {
    const r = bewOf(it.id);
    if (!r) return `<div class="aline"><button class="chip" data-act="asBew" data-a="${esc(it.id)}">💬 Hinweise aus Bewertungen</button></div>`;
    const weg = r.entfernt ? `<div class="asrc">${r.entfernt} Hinweis(e) aus Quellen ausgeblendet, die das Auslesen nicht erlauben.${r.hinweise.length ? "" : ` <button class="chip" data-act="asBew" data-a="${esc(it.id)}">Neu lesen lassen</button>`}</div>` : "";
    if (!r.hinweise.length) return `<div class="aline mut">💬 Hinweise aus Bewertungen: ${r.entfernt ? "keine aus erlaubten Quellen" : "keine Hinweise gefunden"}${r.gesamt && !r.entfernt ? ` (${r.gesamt} Kommentare gelesen)` : ""} <span class="asrc">(${fmtDate(r.abruf)})</span>${weg}</div>`;
    return `<div class="aline">💬 <b>Hinweise aus Bewertungen</b> <span class="asrc">(zusammengefasst, Kommentare sind subjektiv und können veraltet sein)</span>${r.hinweise.map(h => `<div class="small">• <b>${esc(BEW_THEMA[h.thema] || h.thema)}</b> (${h.anzahl}${r.gesamt ? " von " + r.gesamt : ""} Kommentar${h.anzahl === 1 ? "" : "en"}): ${esc(h.text)} <span class="asrc">(${h.neueste ? "neuester " + esc(h.neueste) + ", " : ""}<a href="${esc(h.quelle)}" target="_blank" rel="noopener">${esc(hostOf(h.quelle))}</a>, ${fmtDate(r.abruf)})</span></div>`).join("")}${weg}</div>`;
  }
  async function bewRun(id) {
    const set = SETS.find(s => s.id === A.sheetSet), it = set && set.items.find(x => x.id === id); if (!it) return;
    const body = { name: it.name, lat: it.lat, lon: it.lon, web: it.offiziell || "", ort: it.osm && (it.osm["addr:city"] || it.osm["addr:place"]) || set.center.name, laenge: +fz().laenge || null };
    try {
      let j = await call("bewertung", body);
      if (j.confirm) { if (!confirm(`Bewertungen zu „${it.name}“ lesen lassen?\n\nGeschätzte Kosten: ca. ${usd(j.est)}\nHeute schon ${j.n} von ${j.limit} KI-Anfragen.`)) return; j = await call("bewertung", { ...body, ok: 1 }); }
      const r = await pollJob(j.job, "💬 Hinweise aus Bewertungen", 60, "dauert meist unter einer Minute");
      const all = LS.get("rt_as_bew", {}); all[id] = { gesamt: r.gesamt, hinweise: r.hinweise, abruf: r.abruf }; LS.set("rt_as_bew", all);
      if (r.cached) toast("Aus dem Zwischenspeicher – keine neuen Kosten"); redrawSet();
    } catch (e) { progDone(); toast(e.message, 6000); }
  }

  /* ---------- Reisepakete: Region vorab laden, danach offline (Sehenswürdigkeiten, Supermärkte, Werkstätten) ---------- */
  let PAKETE = null; // am Handy gespeicherte Pakete (Inhalt), Schlüssel kv "paket_<id>"
  async function paketeHandy() { if (PAKETE) return PAKETE; const ids = LS.get("rt_as_pakete", []); PAKETE = []; for (const id of ids) { const x = await ADB.get("kv", "paket_" + id).catch(() => null); if (x && x.v) PAKETE.push(x.v); } return PAKETE; }
  const inBox = (p, b, rand = 0.3) => b && p.lat >= b[0] - rand && p.lat <= b[2] + rand && p.lon >= b[1] - rand && p.lon <= b[3] + rand;
  async function paketSheet() {
    let list = []; try { list = await withProg("📦 Reisepakete", "Liste wird vom Heimserver geladen …", () => call("pakete")); } catch (e) { list = null; }
    const handy = await paketeHandy(), kb = n => n > 1048576 ? num(n / 1048576, 1) + " MB" : Math.round(n / 1024) + " KB";
    const rows = (list || handy.map(p => ({ id: p.id, name: p.name, status: "fertig", abruf: p.abruf, counts: { sights: p.items.length, markt: p.markt.length, werk: p.werk.length } }))).map(m => {
      const h = handy.find(p => p.id === m.id), aktuell = h && m.abruf && h.abruf === m.abruf && (m.parkAt || 0) === (h.parkAt || 0) && (m.zonenAt || 0) === (h.zonenAt || 0);
      return `<div class="card"><div class="row"><b class="grow">📦 ${esc(m.name)}</b>${m.status === "laeuft" ? '<span class="akat">⏳ wird gebaut</span>' : m.status === "geplant" ? '<span class="akat">🌙 heute Nacht</span>' : m.status === "fehler" ? '<span class="akat">⚠️ Fehler</span>' : h ? `<span class="akat">✓ am Handy</span>` : ""}</div>
        ${m.status === "laeuft" ? `<div class="small" data-pkph="${m.id}">⏳ ${esc(m.phase || "")}</div><div class="mut small">Aktualisiert sich von selbst alle 5 Sekunden. Läuft am Heimserver weiter, auch wenn du die App schließt.</div>`
        : m.status === "geplant" ? `<div class="small">${esc(m.phase || "")} – du musst nichts tun, morgen hier „Aufs Handy laden“.</div>`
        : m.status === "fehler" ? `<div class="small aswarn">${esc(m.phase || "")}</div>`
        : `<div class="small">${num(m.counts.sights)} Sehenswürdigkeiten${m.counts.texte != null ? ` (${num(m.counts.texte)} mit Wikipedia-Text)` : ""} · ${num(m.counts.markt)} Supermärkte · ${num(m.counts.werk)} Werkstätten${m.counts.zonen != null ? ` · ${num(m.counts.zonen)} Drohnenzonen` : ""}${m.size ? " · " + kb(m.size) : ""}</div><div class="mut small">Stand ${fmtDate(m.abruf)}${h && !aktuell ? " · am Handy ist ein älterer Stand" : ""}</div>${m.fehlt && m.fehlt.length ? `<div class="small aswarn">${esc(m.phase)}</div>` : ""}`}
        <div class="row" style="margin-top:8px">${m.status === "fertig" && list ? `<button class="btn sm ${h && aktuell ? "sec" : ""}" data-act="asPaketLaden" data-a="${m.id}">${h && aktuell ? "⬇️ Nochmal laden" : "⬇️ Aufs Handy laden"}</button>` : ""}${list && m.status === "fertig" && m.counts && m.counts.texte < m.counts.sights * 0.25 ? `<button class="btn sm sec" data-act="asPkTexte" data-a="${m.id}">📝 Texte nachholen</button>` : ""}${list && m.status === "fertig" && !m.zonenAt ? `<button class="btn sm sec" data-act="asPkDrohne" data-a="${m.id}">🚁 Drohnenzonen holen</button>` : ""}${list && m.region && m.status !== "laeuft" ? `<button class="btn sm sec" data-act="asPaketNeu" data-a="${m.id}">🔄 Neu holen</button>` : ""}${h ? `<button class="btn sm sec" data-act="asPaketWeg" data-a="${m.id}">Vom Handy</button>` : ""}${list ? `<button class="x" data-act="asPaketDel" data-a="${m.id}">✕</button>` : ""}</div></div>`;
    }).join("");
    openSheet("📦 Reisepakete (offline)", `<div class="card note small">Ein Reisepaket holt für eine Region alle Sehenswürdigkeiten (mit Wikipedia-Kurzinfo), Supermärkte und Werkstätten aus OpenStreetMap – <b>ohne KI, kostenlos</b>. Danach liefern „Vorschläge“ sofort Ergebnisse, auch ohne Netz. Am besten etwa eine Woche vor der Reise holen (Öffnungszeiten ändern sich).</div>
      ${list === null ? '<div class="card note small">⚠️ Heimserver nicht erreichbar – du siehst die Pakete am Handy.</div>' : list.length ? `<button class="btn big sec" style="margin-bottom:10px" data-act="asPkKarte">🗺️ Übersichtskarte: welche Gebiete, wie alt</button>` : ""}
      ${rows || '<div class="card mut">Noch kein Reisepaket.</div>'}
      ${list ? `<div class="card"><h3 style="font-size:16px">＋ Neues Reisepaket</h3><div class="mut small">Region, Bundesland, Land (z. B. „Schottland“, „Rheinland-Pfalz“) – oder ein Ort mit Umkreis (z. B. „Bernkastel-Kues“).</div>
        <div class="row" style="margin-top:8px"><input class="grow" id="asPkQ" placeholder="z. B. Schottland"><button class="btn sm" data-act="asPkFind">Suchen</button></div>
        <div class="row" style="align-items:center;margin-top:8px"><label class="ck grow" style="margin:0"><input type="checkbox" class="check" id="asPkNacht" checked> 🌙 Nachts holen um</label><input type="time" id="asPkZeit" value="${esc(LS.get("rt_as_pkzeit", "02:30"))}" style="width:120px;min-height:46px"></div>
        <div class="mut small">Nachts ist OpenStreetMap weniger ausgelastet (empfohlen). Ist die Uhrzeit heute schon vorbei, startet es morgen um diese Zeit.</div><div id="asPkR" class="list"></div></div>` : ""}
      <div class="mut small">Daten: © OpenStreetMap-Mitwirkende (ODbL), Wikipedia (CC BY-SA), Wikidata.</div>`);
    // läuft ein Paket: Stand alle 5 s still nachladen (ohne Ladefenster); ist es fertig, Liste einmal neu aufbauen
    clearInterval(A._pkPoll);
    if (list && list.some(m => m.status === "laeuft")) A._pkPoll = setInterval(async () => {
      const els = document.querySelectorAll("[data-pkph]"); if (!els.length) { clearInterval(A._pkPoll); return; }
      try { const l = await call("pakete");
        for (const el of els) { const m = l.find(x => x.id === el.dataset.pkph); if (!m) continue;
          if (m.status !== "laeuft") { clearInterval(A._pkPoll); paketSheet(); return; }
          el.textContent = "⏳ " + (m.phase || ""); } } catch (e) {}
    }, 5000);
  }
  // Übersichtskarte aller Pakete: Umriss eingefärbt nach Alter + Liste mit Datum + Kartendateien am Heimserver
  async function paketKarteSheet() {
    let r; try { r = await withProg("🗺️ Übersichtskarte", "Gebiete werden vom Heimserver geladen …", () => call("paketkarte"), 20, "beim ersten Mal ein paar Sekunden"); } catch (e) { toast(e.message, 5000); return; }
    const handy = await paketeHandy(), tage = m => { const d = m.fertig ? ymd(m.fertig) : m.abruf; return d ? diffDays(d, today()) : null; }; // nach Kalendertagen, nicht 24-h-Schritten
    const farbe = n => n == null ? "#888" : n <= 30 ? "#2e8b57" : n <= 180 ? "#d4a017" : "#c0392b";
    const alt = n => n == null ? "" : n === 0 ? "heute" : n === 1 ? "gestern" : n < 60 ? `vor ${n} Tagen` : n < 730 ? `vor ${Math.round(n / 30)} Monaten` : `vor ${Math.round(n / 365)} Jahren`;
    const ps = r.pakete.slice().sort((a, b) => a.name.localeCompare(b.name, "de"));
    openSheet("🗺️ Reisepakete – Übersicht", `<div id="asPkMap" style="height:380px;border-radius:12px"></div>
      <div class="row small" style="gap:12px;margin:8px 0 12px;flex-wrap:wrap"><span><b style="color:#2e8b57">■</b> bis 1 Monat alt</span><span><b style="color:#d4a017">■</b> bis 6 Monate</span><span><b style="color:#c0392b">■</b> älter – vor der Reise „Neu holen“</span><span><b style="color:#888">■</b> noch nicht gebaut</span></div>
      <div class="list">${ps.map(m => { const n = m.status === "fertig" ? tage(m) : null, h = handy.find(p => p.id === m.id);
        return `<div class="it"><b style="color:${farbe(n)};font-size:20px">■</b><div class="grow"><b>${esc(m.name)}</b><div class="mut small">${m.status === "fertig" ? `Stand ${fmtDate(m.abruf)} · ${alt(n)} · ${num((m.counts || {}).sights || 0)} Ziele${h ? (h.abruf === m.abruf ? " · ✓ am Handy" : " · am Handy älterer Stand") : " · nicht am Handy"}` : m.status === "geplant" ? "🌙 " + esc(m.phase || "wird nachts geholt") : m.status === "laeuft" ? "⏳ wird gerade gebaut" : "⚠️ Fehler beim Bauen"}</div></div></div>`; }).join("")}</div>
      ${r.dateien && r.dateien.length ? `<div class="card small" style="margin-top:12px"><b>Kartendateien am Heimserver</b> (Geofabrik, für Pakete und Routenprüfung)${r.dateien.map(f => `<div>🗂️ ${esc(f.name)} · ${num(f.mb)} MB · geladen ${fmtDate(ymd(new Date(f.datum)))} (${alt(diffDays(ymd(f.datum), today()))})</div>`).join("")}<div class="mut">Neu geladen wird nur, wenn du ein Paket baust und die Datei älter als 7 Tage ist – sonst bleibt sie einfach liegen.</div></div>` : ""}
      <div class="mut small">Karte: © OpenStreetMap-Mitwirkende. Gebiete ohne Umriss sind als Rechteck gezeichnet.</div>`, null, () => paketSheet()); // Zurück → Paketliste
    setTimeout(() => { try {
      const map = L.map("asPkMap", { scrollWheelZoom: false }); L.tileLayer(TILE, { maxZoom: 19, attribution: OSM_ATTR }).addTo(map);
      const b = [];
      for (const m of ps) {
        const n = m.status === "fertig" ? tage(m) : null, c = farbe(n), tip = `<b>${esc(m.name)}</b><br>${m.status === "fertig" ? `Stand ${fmtDate(m.abruf)} (${alt(n)})<br>${num((m.counts || {}).sights || 0)} Ziele` : m.status === "geplant" ? "wird nachts geholt" : m.status === "laeuft" ? "wird gerade gebaut" : "Fehler"}`;
        let lay = null;
        if (m.grenze && m.grenze.length) lay = L.polygon(m.grenze, { color: c, weight: 2, fillColor: c, fillOpacity: 0.25 });
        else if (m.bbox) lay = L.rectangle([[m.bbox[0], m.bbox[1]], [m.bbox[2], m.bbox[3]]], { color: c, weight: 2, dashArray: "6 4", fillColor: c, fillOpacity: 0.15 });
        if (lay) { lay.addTo(map).bindPopup(tip); const bb = lay.getBounds(); b.push(bb.getSouthWest(), bb.getNorthEast()); }
      }
      if (b.length) map.fitBounds(L.latLngBounds(b), { padding: [20, 20] }); else map.setView([48, 12], 4);
    } catch (e) {} }, 50);
  }
  async function paketFind() {
    const q = $("#asPkQ").value.trim(); if (!q) return; const box = $("#asPkR"); box.innerHTML = '<div class="mut small">Suche …</div>';
    try {
      const l = await withProg("🔎 Region suchen", "Region wird gesucht (OpenStreetMap) …", async () => (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&addressdetails=1&accept-language=de&q=${encodeURIComponent(q)}`)).json());
      A._pk = l;
      box.innerHTML = l.map((x, i) => { const cc = ((x.address && x.address.country_code) || "").toUpperCase(), area = x.osm_type === "relation" && /boundary|place/.test(x.category || x.class || "");
        return `<div class="it" style="flex-wrap:wrap"><div class="grow"><b>${cc ? flag(cc) + " " : ""}${esc(x.name || x.display_name.split(",")[0])}</b><div class="mut small">${esc(x.display_name)}${area ? " · ganzes Gebiet" : ""}</div></div>
          ${area ? `<button class="btn sm" data-act="asPkGo" data-a="${i}|0">Ganzes Gebiet</button>` : ""}<select class="asel" style="max-width:130px" id="asPkRad_${i}">${[25, 50, 100, 150].map(k => `<option value="${k}" ${k === 50 ? "selected" : ""}>${k} km</option>`).join("")}</select><button class="btn sm sec" data-act="asPkGo" data-a="${i}|1">Umkreis</button></div>`; }).join("") || '<div class="mut small">Nichts gefunden.</div>';
    } catch (e) { box.innerHTML = '<div class="mut small">Suche braucht Netz.</div>'; }
  }
  async function paketStart(body) {
    if (body.nachts == null) body.nachts = !!($("#asPkNacht") && $("#asPkNacht").checked);
    if (body.nachts && $("#asPkZeit") && $("#asPkZeit").value) { body.uhrzeit = $("#asPkZeit").value; LS.set("rt_as_pkzeit", body.uhrzeit); }
    try { const r = await call("paket", body); toast(r.geplant ? `🌙 Vorgemerkt – der Heimserver holt „${body.name}“ ${new Date(r.geplant).toLocaleString("de-AT", { weekday: "long", hour: "2-digit", minute: "2-digit" })} Uhr. Danach hier aufs Handy laden.` : "📦 Reisepaket wird am Heimserver gebaut – das dauert ein paar Minuten (ganzes Land auch länger). Du kannst die App schließen.", 7000); paketSheet(); }
    catch (e) { toast(e.message, 6000); }
  }
  async function paketLaden(id) {
    try {
      const data = await withProg("⬇️ Reisepaket laden", "Wird vom Heimserver aufs Handy geladen …", async () => { const r = await fetch(aurl("paket?id=" + id)); if (!r.ok) throw new Error("Laden fehlgeschlagen (" + r.status + ")"); return r.json(); }, 20, "je nach Größe ein paar Sekunden");
      await ADB.put("kv", { id: "paket_" + id, v: data, at: Date.now() });
      const ids = LS.get("rt_as_pakete", []); if (!ids.includes(id)) ids.push(id); LS.set("rt_as_pakete", ids); PAKETE = null;
      toast(`✅ „${data.name}“ ist am Handy – ${num(data.items.length)} Ziele, auch ohne Netz`, 5000); paketSheet();
    } catch (e) { toast(e.message, 6000); }
  }
  // Vorschläge aus den Paketen am Handy: sofort, ohne Netz und ohne KI
  async function paketVorschlaege() {
    const c = A.center; if (!c) return toast("Zuerst einen Ort wählen");
    const pk = (await paketeHandy()).filter(p => inBox(c, p.bbox)); if (!pk.length) return toast("Für diesen Ort ist kein Reisepaket am Handy – Mehr → Reiseassistent → Reisepakete.", 6000);
    const R = A.radius || 25000, seen = new Set(), cand = [];
    for (const p of pk) for (const x of p.items) { if (seen.has(x.i)) continue; const d = dist(c, { lat: x.la, lon: x.lo }); if (d > R) continue; seen.add(x.i); cand.push({ x, d, p, score: Math.min(x.p || 0, 60) / 12 + (x.tx ? 0.6 : 0) + (x.k === "ort" ? -0.7 : 0) - 2.5 * d / R }); }
    cand.sort((a, b) => b.score - a.score);
    const items = cand.slice(0, 40).map(({ x, d, p }) => ({ id: x.i, name: x.n, name_orig: x.no || x.n, lat: x.la, lon: x.lo, kat: x.k, kurz: x.tx || null, kurzQ: x.tx ? (x.txl === "de" ? "Wikipedia" : "Wikipedia (englisch)") : null,
      eintritt: x.fee === "no" ? { wert: "frei", quelle: "osm" } : { wert: null, quelle: null }, offiziell: x.w || null, park: null, osm: { opening_hours: x.oh, wikipedia: x.wp, website: x.w, fee: x.fee, "addr:city": x.ort }, ki: false, abruf: p.abruf, luft: Math.round(d / 100) / 10, fahrt: null, paket: true }));
    const markt = []; for (const p of pk) for (const m of p.markt) { const d = dist(c, { lat: m.la, lon: m.lo }); if (d < 15000) markt.push({ name: m.n, marke: m.m, luft: Math.round(d / 100) / 10, oeffnung: m.oh, lat: m.la, lon: m.lo }); }
    markt.sort((a, b) => a.luft - b.luft);
    const set = { id: "pk" + uid(), trip: S.trip.id, kind: "sights", offline: true, at: Date.now(), upd: Date.now(), day: A.day || null, center: { lat: c.lat, lon: c.lon, name: c.name, cc: c.cc }, radius: R, items, ende: true, markt: markt.slice(0, 5),
      hinweis: `Aus dem Reisepaket „${pk.map(p => p.name).join(", ")}“ (Stand ${fmtDate(pk[0].abruf)}) – ohne KI, auch offline. Eintritt und Parken stehen nicht in OpenStreetMap; für eine Auswahl kann die KI das ergänzen.` };
    if (!items.length) return toast("Im Umkreis wurden im Paket keine Sehenswürdigkeiten gefunden – größeren Umkreis wählen.", 5000);
    await ADB.put("sets", set); await loadSets(); openSet(set.id);
  }
  async function paketWerk(pos) {
    const pk = (await paketeHandy()).filter(p => inBox(pos, p.bbox)); if (!pk.length) return null;
    const l = []; for (const p of pk) for (const w of p.werk) l.push({ id: "pk:" + w.la + "," + w.lo, name: w.n, lat: w.la, lon: w.lo, luft: Math.round(dist(pos, { lat: w.la, lon: w.lo }) / 100) / 10, ford: !!w.ford, lkw: !!w.lkw, oeffnung: w.oh || null, telefon: w.tel || null, web: w.w || null, ohneName: w.n === "Werkstatt ohne Namen" });
    l.sort((a, b) => (b.ford - a.ford) || (a.ohneName - b.ohneName) || (a.luft - b.luft));
    return { items: l.filter(w => w.luft < 60).slice(0, 8), at: Date.now(), paket: pk[0].name };
  }

  /* ---------- Tagesplanung am Vorabend: Route zum nächsten Platz, Ziele im Korridor, Stopps, Google Maps ---------- */
  // Abstand Punkt–Linie (flache Näherung, reicht für Korridore bis ~50 km); liefert Meter und Position entlang der Route (0…1)
  function nahAnRoute(p, line, cum) {
    const k = Math.cos(p.lat * Math.PI / 180), X = q => q[1] * 111320 * k, Y = q => q[0] * 110540, px = p.lon * 111320 * k, py = p.lat * 110540;
    let best = Infinity, pos = 0;
    for (let i = 1; i < line.length; i++) {
      const ax = X(line[i - 1]), ay = Y(line[i - 1]), bx = X(line[i]), by = Y(line[i]), dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0, ex = ax + t * dx - px, ey = ay + t * dy - py, d = Math.sqrt(ex * ex + ey * ey);
      if (d < best) { best = d; pos = cum[i - 1] + t * (cum[i] - cum[i - 1]); }
    }
    return { m: best, rp: cum[cum.length - 1] ? pos / cum[cum.length - 1] : 0 };
  }
  function tagStartZiel(d) {
    if (S.trip.typ === "ausflug") { const h = zuhause(), g = S.trip.gegend; const lp = d === today() && lastPos(); return { start: lp ? { ...lp, name: "Standort" } : h, ziel: g ? { lat: +g.lat, lon: +g.lon, name: "📍 " + g.name } : null, heim: h }; }
    const z0 = nachtP(d), p0 = nachtP(prevDay(d)), ziel = z0 && z0.spot.lat != null ? z0 : null, prev = p0 && p0.spot.lat != null ? p0 : null, an = ferryAn(d);
    const start = prev ? { lat: prev.spot.lat, lon: prev.spot.lon, name: prev.spot.name } : an ? { lat: an.ziel.lat, lon: an.ziel.lon, name: an.ziel.name } : (d === today() || d === ymd(new Date(Date.now() + 864e5))) && lastPos() ? { ...lastPos(), name: "Standort" } : heimStart(d);
    const ft = ferryTag(d);
    return { start, ziel: ziel ? { lat: ziel.spot.lat, lon: ziel.spot.lon, name: ziel.spot.name } : heimEnde(d) || (ft && !ft.an ? ft.hafen : null), ft };
  }
  // Fähre an Tag d: die Fahrt endet am Abfahrtshafen; kommt sie am selben Tag an, geht es am Ankunftshafen weiter (nie über Land/Tunnel rechnen)
  function ferryTag(d) {
    if (S.trip.typ === "ausflug") return null;
    const f = ferryOn(d).filter(f => f.hafen && f.hafen.lat != null).sort((a, b) => (a.zeit || "").localeCompare(b.zeit || ""))[0]; if (!f) return null;
    const an = f.ziel && f.ziel.lat != null && ankD(f) === d ? { lat: +f.ziel.lat, lon: +f.ziel.lon, name: "⛴️ " + f.ziel.name } : null;
    return { f, hafen: { lat: +f.hafen.lat, lon: +f.hafen.lon, name: "⛴️ " + f.hafen.name }, an };
  }
  const nachFaehre = (ft, p) => !!(ft && ft.an && dist(p, ft.an) < dist(p, ft.hafen)); // Stopp liegt auf der Seite des Ankunftshafens
  async function linieLeg(a, b, ohneFaehre) {
    const key = `linie${ohneFaehre ? "of" : ""}_${(+a.lat).toFixed(4)},${(+a.lon).toFixed(4)}_${(+b.lat).toFixed(4)},${(+b.lon).toFixed(4)}_${[fz().hoehe, fz().breite, fz().laenge, fz().gewicht, fz().vmax].join(",")}`;
    let r = await ADB.get("kv", key).then(x => x && x.v).catch(() => null); if (r) return r;
    r = await call("linie", ohneFaehre ? { pts: [a, b], ohneFaehre: true } : { pts: [a, b] }); if (!r.off) await ADB.put("kv", { id: key, v: r, at: Date.now() }); return r;
  }
  // Reihenfolge der Stopps so legen, dass die Fahrzeit am kürzesten ist (Start und Ziel bleiben fest)
  async function optimTag(d) {
    const t = A._tp; if (!t || t.d !== d) return;
    const stops = S.plan.filter(p => p.k === "ort" && p.d === d && !p.del && p.lat != null).sort(ordCmp); if (stops.length < 2) return;
    if (stops.length > 10) return toast("Höchstens 10 Stopps lassen sich optimieren.", 5000);
    const ende = t.heim || t.ziel, pts = [t.start, ...stops.map(navPt), ende].map(p => ({ lat: +p.lat, lon: +p.lon }));
    let r; try { r = await withProg("🔀 Reihenfolge optimieren", "Fahrzeiten zwischen allen Stopps werden berechnet (openrouteservice) …", () => call("matrix", { pts }), 10); } catch (e) { return toast(e.message, 6000); }
    if (r.off) return toast("Braucht den openrouteservice-Schlüssel am Heimserver.");
    const M = r.sec, n = stops.length, E = n + 1, kost = o => { let c = M[0][o[0]]; for (let i = 1; i < o.length; i++) c += M[o[i - 1]][o[i]]; return c + M[o[o.length - 1]][E]; };
    const alt = stops.map((_, i) => i + 1); let best = alt.slice(), bk = kost(best);
    if (n <= 8) { const perm = (a, k) => { if (k === a.length) { const c = kost(a); if (c < bk) { bk = c; best = a.slice(); } return; } for (let i = k; i < a.length; i++) { [a[k], a[i]] = [a[i], a[k]]; perm(a, k + 1); [a[k], a[i]] = [a[i], a[k]]; } }; perm(alt.slice(), 0); }
    else { let ok = true; while (ok) { ok = false; for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) { const c = best.slice(0, i).concat(best.slice(i, j + 1).reverse(), best.slice(j + 1)), k = kost(c); if (k < bk - 1) { best = c; bk = k; ok = true; } } } }
    const spar = Math.round((kost(alt) - bk) / 60);
    if (spar < 1) return toast("👍 Die Reihenfolge ist schon die kürzeste.", 5000);
    for (let i = 0; i < n; i++) { const p = stops[best[i] - 1]; p.rp = (i + 1) / (n + 1); await put("plan", p); }
    A.arr = {}; tpDraw(false);
    toast(`🔀 Neue Reihenfolge: spart ca. ${fmtMin(spar)} Fahrt${r.geschaetzt ? " (teils geschätzt – ein Ziel liegt abseits der Straße)" : ""}`, 7000);
  }
  // „Weiter in Google Maps“: am Tag selbst ab dem aktuellen Standort, erledigte Stopps fallen weg; fragt, ob Stopps bis zum nächstgelegenen abgehakt werden sollen
  const hier = () => new Promise(res => { if (!navigator.geolocation) return res(null); navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lon: p.coords.longitude }), () => res(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }); });
  async function weiterGm(d, ohneFrage) {
    const { start, ziel, heim } = tagStartZiel(d), ende = heim || ziel, heute = d === today();
    const stops = S.plan.filter(p => p.k === "ort" && p.d === d && !p.del && p.lat != null).sort(ordCmp);
    if (heute && !ohneFrage) {
      const pos = await hier() || lastPos();
      if (pos) {
        let k = -1, best = 1500;
        stops.forEach((p, i) => { const m = Math.min(dist(pos, p), p.park ? dist(pos, { lat: p.park.la, lon: p.park.lo }) : 1e9); if (m < best) { best = m; k = i; } });
        const offen = k >= 0 ? stops.slice(0, k + 1).filter(p => !p.done) : [];
        if (offen.length && confirm(`Du bist bei „${stops[k].ti}“.

${offen.length === 1 ? "Diesen Stopp" : "Diese Stopps"} als erledigt abhaken?
${offen.map(p => "✓ " + p.ti).join(String.fromCharCode(10))}

Google Maps bekommt dann nur noch den Rest der Tour.`)) {
          for (const p of offen) { p.done = true; await put("plan", p); }
        }
      }
    }
    const ll = p => `${(+p.lat).toFixed(6)},${(+p.lon).toFixed(6)}`;
    const ft = ferryTag(d);
    if (ft) { // Fährtag: Google Maps würde sonst über Land/Tunnel fahren – darum zwei Links, bis zum Hafen und ab dem Ankunftshafen
      const offen = stops.filter(p => !(heute && p.done)), vor = offen.filter(p => !nachFaehre(ft, p)).slice(0, 9).map(navPt), nach = offen.filter(p => nachFaehre(ft, p)).slice(0, 9).map(navPt);
      const pos = heute ? lastPos() : null, druebenSchon = !!(pos && ft.an && dist(pos, ft.an) < dist(pos, ft.hafen));
      const link = (o, z, w, abHier) => `https://www.google.com/maps/dir/?api=1${abHier || !o ? "" : "&origin=" + ll(o)}&destination=${ll(z)}${w.length ? "&waypoints=" + encodeURIComponent(w.map(ll).join("|")) : ""}&travelmode=driving`;
      const u1 = link(start, ft.hafen, vor, heute), u2 = ft.an && ende && ende !== ft.hafen ? link(ft.an, ende, nach, heute && druebenSchon) : "";
      A.arr = {};
      openSheet("🧭 Google Maps · Fährtag", `<div class="card"><div class="mut small">Google Maps kennt deine Fähre nicht und würde sonst eine andere Strecke (z. B. Tunnel) nehmen – darum zwei Teile:</div>
        <a class="btn big ${druebenSchon ? "sec" : ""}" style="margin-top:10px" href="${esc(u1)}" target="_blank" rel="noopener">🧭 1. Bis zum Fährhafen${vor.length ? ` (${vor.length} Stopp${vor.length > 1 ? "s" : ""})` : ""}</a>
        <div class="mut small" style="margin-top:4px">⛴️ ${esc(ft.f.strecke || "Fähre")} · Abfahrt ${esc(ft.f.zeit || "?")}${ft.f.checkin ? ` · Check-in bis ${hm(toMin(ft.f.zeit) - ft.f.checkin)}` : ""}</div>
        ${u2 ? `<a class="btn big ${druebenSchon ? "" : "sec"}" style="margin-top:10px" href="${esc(u2)}" target="_blank" rel="noopener">🧭 2. Nach der Fähre zum ${heim ? "Zuhause" : "Platz"}${nach.length ? ` (${nach.length} Stopp${nach.length > 1 ? "s" : ""})` : ""}</a><div class="mut small" style="margin-top:4px">ab ${esc(ft.an.name)}${ft.f.ankunftZeit ? ` · Ankunft ${esc(ft.f.ankunftZeit)}` : ""}</div>` : ft.an ? "" : '<div class="mut small" style="margin-top:8px">Nachtfähre – die Weiterfahrt plant ihr am Ankunftstag.</div>'}
        ${heute ? '<div class="mut small" style="margin-top:8px">Start ist dein Standort.</div>' : ""}</div>`, null, A._tp && A._tp.d === d && $("#asTpMap") ? () => tagPlan(d) : null);
      return;
    }
    const rest = stops.filter(p => !(heute && p.done)).slice(0, 9).map(navPt);
    const zielPt = ende || rest[rest.length - 1]; if (!zielPt) { return toast("Kein Ziel für Google Maps (Platz für die Nacht fehlt)."); }
    const mitte = ende ? rest : rest.slice(0, -1);
    const url = `https://www.google.com/maps/dir/?api=1${heute || !start ? "" : "&origin=" + ll(start)}&destination=${ll(zielPt)}${mitte.length ? "&waypoints=" + encodeURIComponent(mitte.map(ll).join("|")) : ""}&travelmode=driving`;
    if (!heute) { window.open(url, "_blank"); return; } // ohne Warten: direkt öffnen
    // am Tag selbst: nach der Standortabfrage ein echter Link (Handy öffnet so zuverlässig die Google-Maps-App)
    const erl = stops.filter(p => p.done).length, back = A._tp && A._tp.d === d && $("#asTpMap") ? () => tagPlan(d) : null;
    A.arr = {};
    openSheet("🧭 Weiter in Google Maps", `<div class="card"><div class="aline">${erl ? `✓ ${erl} von ${stops.length} Stopps erledigt` : `${stops.length} Stopps`}</div>
      <div class="list" style="margin:6px 0">${stops.map((p, i) => `<div class="it ${p.done ? "done" : ""}"><span class="asnum" style="flex:none${p.done ? ";background:#999" : ""}">${p.done ? "✓" : i + 1}</span><div class="grow">${esc(p.ti)}</div><button class="btn sm sec" data-act="asWeiterTog" data-a="${p.id}" data-b="${d}">${p.done ? "↩️" : "✓"}</button></div>`).join("")}
        <div class="it"><span style="flex:none">${heim ? "🏠" : "🏕️"}</span><div class="grow">${esc(zielPt.name || zielPt.ti || "Ziel")}</div></div></div>
      <a class="btn big" href="${esc(url)}" target="_blank" rel="noopener">🧭 Google Maps öffnen ${rest.length ? `(${rest.length} Stopp${rest.length > 1 ? "s" : ""} + ${heim ? "nach Hause" : "Platz"})` : `(direkt ${heim ? "nach Hause" : "zum Platz"})`}</a>
      <div class="mut small" style="margin-top:6px">Start ist dein Standort. Mit ✓ / ↩️ kannst du hier noch Stopps abhaken oder zurückholen.</div></div>`, null, back);
  }
  async function tagPlan(d) {
    await Promise.race([totLaden(), new Promise(r => setTimeout(r, 1500))]);
    const { start, ziel, heim, ft } = tagStartZiel(d), aus = S.trip.typ === "ausflug";
    if (aus && !heim) { toast("Zuerst einmal „🏠 Zuhause“ eintragen – dann starten und enden Ausflüge dort. Danach nochmal „🚗 Ausflug planen“.", 8000); return fzSheet(); }
    if (aus && !ziel) return gegendSheet(d);
    if (!ziel) return toast("Zuerst den Platz für die Nacht eintragen (Buchung → „＋ Platz übernehmen“, Ankunftstag " + fmtShort(d) + ").", 7000);
    if (!start) { if (d === S.trip.start) { toast("Startpunkt fehlt: „🏠 Zuhause“ eintragen – am ersten Reisetag startet die Fahrt dort.", 8000); return fzSheet(); } return toast("Startpunkt fehlt: Platz der Nacht davor eintragen oder GPS einschalten (Mehr → Route aufzeichnen / Ort merken).", 7000); }
    const rund = !aus && !ft && Math.abs(start.lat - ziel.lat) + Math.abs(start.lon - ziel.lon) < 2e-4; // Tag am selben Platz: Rundfahrt
    // an Fährtagen zwei Strecken: bis zum Abfahrtshafen und ab dem Ankunftshafen – dazwischen die Fähre
    const legs = ft ? [[start, ft.hafen], ...(ft.an && ziel !== ft.hafen ? [[ft.an, ziel]] : [])] : [[start, ziel]];
    let r;
    if (rund) r = { line: [[start.lat, start.lon], [ziel.lat, ziel.lon]], km: 0, min: 0 };
    else { try { const rs = await withProg("🗺️ Tag planen", "Route mit deinen Fahrzeugmaßen wird berechnet …", () => Promise.all(legs.map(([a, b]) => linieLeg(a, b, !!ft))), 15); if (rs.some(x => x.off)) return toast("Braucht den openrouteservice-Schlüssel am Heimserver.");
        r = rs.length === 1 && !ft ? rs[0] : { line: rs.flatMap(x => x.line), teile: rs.map(x => x.line), km: Math.round(rs.reduce((a, x) => a + (x.km || 0), 0) * 10) / 10, min: rs.reduce((a, x) => a + (x.min || 0), 0), massen: rs.every(x => x.massen) ? rs[0].massen : null, massenFehler: rs.some(x => x.massenFehler), ferry: ft.an ? [[ft.hafen.lat, ft.hafen.lon], [ft.an.lat, ft.an.lon]] : null, ft };
      } catch (e) { return toast(e.message, 6000); } }
    const cum = [0]; for (let i = 1; i < r.line.length; i++) cum.push(cum[i - 1] + dist({ lat: r.line[i - 1][0], lon: r.line[i - 1][1] }, { lat: r.line[i][0], lon: r.line[i][1] }));
    A._tp = { d, start, ziel, heim: aus ? heim : null, r, cum, km: LS.get("rt_as_korridor", 10), filt: LS.get("rt_as_tpfilt", ""), cands: null };
    await tpKandidaten();
    openSheet((aus ? "🚗 Ausflug planen · " : "🗺️ Tag planen · ") + tagLang(d), `<div class="small" style="margin-bottom:6px">${aus ? `<b>${esc(start.name)}</b> → <b>${esc(ziel.name)}</b> <button class="btn sm sec" data-act="asGegend" data-a="${d}">✏️ Gegend ändern</button> → <b>🏠 zurück</b> · Hinfahrt ` : rund ? `🏕️ Ausflug ab <b>${esc(ziel.name)}</b> und zurück · Ziele im Umkreis` : `🏕️ <b>${esc(start.name)}</b> → 🏁 <b>${esc(ziel.name)}</b> · `}${rund ? "" : `${num(r.km, 1)} km · ${fmtMin(r.min)} Fahrt${pausen(r.min) ? ` + ${pausen(r.min)} Min Pausen` : ""}`}${r.ft ? ` · ⛴️ <b>Fähre ${esc(r.ft.f.zeit || "")}${r.ft.an && r.ft.f.ankunftZeit ? "–" + esc(r.ft.f.ankunftZeit) : ""}</b> (${r.ft.an ? "km und Fahrzeit ohne Überfahrt" : "Nachtfähre – heute bis zum Hafen"})` : ""}${r.massenFehler ? ' · <b class="asbad">⚠️ mit deinen Maßen keine Route – Engstelle?</b>' : r.massen ? ' · <span class="asok">mit deinen Maßen</span>' : ""}</div>
      <div class="chips" id="asTpKm"></div><div class="chips" id="asTpF" style="margin-top:4px"></div><div class="chips" id="asTpQ" style="margin-top:4px"></div>
      <div id="asTpMap" style="height:56vh;border-radius:14px;margin:8px 0"></div>
      <div id="asTpInfo" class="small mut"></div>
      <div class="card" style="margin-top:10px"><h3 style="font-size:16px">Stopps für ${tagLang(d)}</h3><div id="asTpL"></div><div id="asTpArr" class="small"></div>
        <div class="row" style="margin-top:10px"><button class="btn sec" id="asTpOpt" data-act="asOptim" data-a="${d}" style="display:none">🔀 Reihenfolge optimieren</button><button class="btn" id="asTpGm" data-act="asWeiter" data-a="${d}">🧭 ${d === today() ? "Weiter in Google Maps" : "In Google Maps öffnen"}</button></div><div id="asTpGmH" class="mut small"></div></div>
      <div class="mut small">Ziele aus dem Reisepaket (OpenStreetMap, Wikipedia) · Route: openrouteservice mit deinen Fahrzeugmaßen. Google Maps kennt dein Fahrzeug nicht und fährt vielleicht anders.</div>`, () => tpDraw(true));
  }
  async function tpKandidaten() {
    const t = A._tp, pk = (await paketeHandy()).filter(p => t.r.line.some((q, i) => i % 20 === 0 && inBox({ lat: q[0], lon: q[1] }, p.bbox, 0.2)));
    const la = t.r.line.map(q => q[0]), lo = t.r.line.map(q => q[1]), pad = t.km / 100, box = [Math.min(...la) - pad, Math.min(...lo) - pad * 1.7, Math.max(...la) + pad, Math.max(...lo) + pad * 1.7];
    const out = [], seen = new Set(), M = t.km * 1000;
    for (const p of pk) {
      for (const x of p.items) { if (seen.has(x.i) || x.la < box[0] || x.la > box[2] || x.lo < box[1] || x.lo > box[3]) continue; const n = nahAnRoute({ lat: x.la, lon: x.lo }, t.r.line, t.cum); if (n.m > M) continue; seen.add(x.i); out.push({ ...x, typ: "ziel", km: n.m / 1000, rp: n.rp }); }
      for (const m of p.markt) { const id = "m:" + m.la + "," + m.lo; if (seen.has(id) || m.la < box[0] || m.la > box[2] || m.lo < box[1] || m.lo > box[3]) continue; const n = nahAnRoute({ lat: m.la, lon: m.lo }, t.r.line, t.cum); if (n.m > Math.min(M, 3000)) continue; seen.add(id); out.push({ i: id, n: m.n, k: "markt", la: m.la, lo: m.lo, oh: m.oh, typ: "markt", km: n.m / 1000, rp: n.rp }); }
    }
    t.cands = out; t.pakete = pk.map(p => p.name);
  }
  const TP_IC = { ...Object.fromEntries(Object.entries(KAT).map(([k, v]) => [k, v[0]])), markt: "🛒" };
  function tpDraw(neu) {
    const t = A._tp; if (!t || !$("#asTpMap")) return;
    parkAuto(t.d).then(ch => { if (ch && A._tp === t) { A.arr = {}; tpDraw(false); } }).catch(() => {});
    const stops = S.plan.filter(p => p.k === "ort" && p.d === t.d && !p.del && p.lat != null).sort(ordCmp), inTag = new Set(stops.map(p => p.aid));
    $("#asTpKm").innerHTML = `<span class="mut small" style="align-self:center">Umkreis:</span>` + [5, 10, 20, 30].map(k => `<button class="chip ${t.km === k ? "on" : ""}" data-act="asTpKm" data-a="${k}">${k} km</button>`).join("");
    const q = qF(), cs = t.cands.filter(c => qOk(c, q)), kats = [...new Set(cs.map(c => c.k))];
    $("#asTpF").innerHTML = `<button class="chip ${t.filt ? "" : "on"}" data-act="asTpF" data-a="">Alle (${cs.length})</button>` + kats.map(k => `<button class="chip ${t.filt === k ? "on" : ""}" data-act="asTpF" data-a="${k}">${TP_IC[k]} ${k === "markt" ? "Supermarkt" : KAT[k][1]} (${cs.filter(c => c.k === k).length})</button>`).join("");
    $("#asTpQ").innerHTML = qChips(q);
    $("#asTpInfo").innerHTML = !t.pakete.length ? '⚠️ Für diese Strecke ist kein Reisepaket am Handy – Mehr → Reiseassistent → Reisepakete. (Route und Stopps gehen trotzdem.)' : `${cs.length} Ziele${q.wp || q.w ? ` mit ${[q.wp && "Wikipedia", q.w && "Webseite"].filter(Boolean).join(" und ")}` : ""} bis ${t.km} km neben der Route (Supermärkte bis 3 km) aus „${esc(t.pakete.join(", "))}“. Punkt antippen → Infos und „➕ Zum Tag“.`;
    // Karte
    if (neu || !t.map) {
      if (t.map) t.map.remove();
      L.Popup.prototype.options.autoPanPaddingTopLeft = L.point(60, 12);
      const m = t.map = L.map("asTpMap"); L.tileLayer(TILE, { maxZoom: 19, attribution: OSM_ATTR }).addTo(m);
      for (const ln of t.r.teile || [t.r.line]) L.polyline(ln, { color: "#0e7c7b", weight: 5, opacity: 0.85 }).addTo(m);
      if (t.r.ferry) L.polyline(t.r.ferry, { color: "#1f5fa8", weight: 4, opacity: 0.9, dashArray: "8 10" }).addTo(m).bindPopup(`⛴️ ${esc(t.r.ft.f.strecke || "Fähre")}`);
      if (t.r.ft) [t.r.ft.hafen, t.r.ft.an].filter(Boolean).forEach((p, i) => L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "asmk", html: "⛴️", iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(m).bindPopup(`<b>${i ? "Ankunft" : "Abfahrt"} ${esc(i ? t.r.ft.f.ankunftZeit || "" : t.r.ft.f.zeit || "")}</b><br>${esc(p.name)}${!i && t.r.ft.f.checkin ? `<br>Check-in bis ${hm(toMin(t.r.ft.f.zeit) - t.r.ft.f.checkin)}` : ""}`));
      if (t.r.km) m.fitBounds(L.latLngBounds(t.r.line), { padding: [20, 20] }); else m.setView(t.r.line[0], t.km >= 20 ? 10 : t.km >= 10 ? 11 : 12);
      m.on("popupopen", e => { const c = e.popup.getElement(); if (c) c.querySelectorAll("[data-act]").forEach(btn => { btn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); const f = ACTS[btn.dataset.act]; if (f) f(btn.dataset.a, btn.dataset.b); }; }); });
      setTimeout(() => m.invalidateSize(), 150);
    }
    const m = t.map; if (t.layer) t.layer.remove(); t.layer = L.layerGroup().addTo(m);
    const mk = (lat, lon, html, size = 28) => L.marker([lat, lon], { icon: L.divIcon({ className: "asmk", html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }) });
    mk(t.start.lat, t.start.lon, t.heim ? "🏠" : "🏕️").addTo(t.layer).bindPopup(`<b>Start:</b> ${esc(t.start.name)}`);
    mk(t.ziel.lat, t.ziel.lon, t.heim ? "📍" : "🏁").addTo(t.layer).bindPopup(t.heim ? `<b>Gegend:</b> ${esc(t.ziel.name)}<br><span class="small">Ziele rundherum und entlang der Hinfahrt</span>` : `<b>Ziel:</b> ${esc(t.ziel.name)}`);
    if (t.heim && (t.heim.lat !== t.start.lat || t.heim.lon !== t.start.lon)) mk(t.heim.lat, t.heim.lon, "🏠").addTo(t.layer).bindPopup("<b>Zuhause</b>");
    for (const c of cs) {
      if (t.filt && c.k !== t.filt) continue; if (inTag.has(c.i)) continue;
      const web = c.w ? webLink(c, "tp") + " · " : "", wp = c.wp ? (() => { const [l, ...x] = c.wp.split(":"); const u = `https://${l}.wikipedia.org/wiki/${encodeURIComponent(x.join(":").replace(/ /g, "_"))}`; return `<a href="${esc(l === "de" ? u : tr(u))}" target="_blank" rel="noopener">📖 Wikipedia</a> · `; })() : "";
      mk(c.la, c.lo, TP_IC[c.k] || "📍").addTo(t.layer).bindPopup(`<b>${esc(c.n)}</b><div class="small">${c.k === "markt" ? "Supermarkt" : esc(KAT[c.k] ? KAT[c.k][1] : "")} · ${num(c.km, 1)} km neben der Route</div>${c.tx ? `<div class="small" style="margin-top:4px">${esc(c.tx.length > 180 ? c.tx.slice(0, 177) + " …" : c.tx)}</div>` : ""}${c.oh ? `<div class="small">🕐 ${esc(c.oh)}</div>` : ""}<div class="small" style="margin-top:6px">${web}${wp}<a href="${gmaps(c.la, c.lo)}" target="_blank" rel="noopener">🗺️ Google Maps</a></div><div style="margin-top:8px"><button class="btn sm" data-act="asTpAdd" data-a="${esc(c.i)}">➕ Zum Tag</button> ${c.k !== "markt" ? `<button class="btn sm sec" data-act="asIdeeAdd" data-a="${esc(c.i)}">💡 Idee</button>` : ""}${drohne() && c.k !== "markt" ? ` <button class="btn sm sec" data-act="asDrPt" data-a="${c.la},${c.lo}" data-b="${esc(c.n)}" title="Drohne: hier fliegen?">🚁</button>` : ""}</div>`, { maxWidth: 270 });
    }
    stops.forEach((p, i) => mk(p.lat, p.lon, `<span class="asnum"${p.done ? ' style="background:#999"' : ""}>${p.done ? "✓" : i + 1}</span>`, 30).addTo(t.layer).bindPopup(`<b>${i + 1}. ${esc(p.ti)}</b><div style="margin-top:8px"><button class="btn sm" data-act="asWarDort" data-a="${p.id}">${p.done ? "↩️ Doch nicht dort" : "✓ War dort"}</button> <button class="btn sm sec" data-act="asTpDel" data-a="${p.id}">✕ Aus dem Tag nehmen</button>${drBtn(p)}</div>`));
    stops.forEach(p => { if (p.park) mk(p.park.la, p.park.lo, "🅿️", 22).addTo(t.layer).bindPopup(`<b>🅿️ ${esc(p.park.n || PARK_ART[p.park.art])}</b><div class="small">für ${esc(p.ti)} · ${p.park.m} m zu Fuß</div>`); });
    // Liste, Ankunft, Google Maps
    { const ob = $("#asTpOpt"); if (ob) ob.style.display = stops.length >= 2 ? "" : "none"; }
    $("#asTpL").innerHTML = stops.map((p, i) => `<div class="it ${p.done ? "done" : ""}"><span class="asnum" style="flex:none${p.done ? ";background:#999" : ""}" data-act="asWarDort" data-a="${p.id}" title="War dort">${p.done ? "✓" : i + 1}</span><div class="grow">${esc(p.ti)}${p.note ? `<div class="mut small">${esc(p.note.slice(0, 90))}</div>` : ""}${parkZeile(p)}</div>${p.url ? `<a class="btn sm sec" href="${esc(p.url)}" target="_blank" rel="noopener">🔗</a>` : ""}<button class="x" data-act="asTpDel" data-a="${p.id}">✕</button></div>`).join("") || '<div class="mut small">Noch keine Stopps – auf der Karte einen Punkt antippen und „➕ Zum Tag“.</div>';
    const wp = stops.slice(0, 9).map(navPt).map(p => `${(+p.lat).toFixed(6)},${(+p.lon).toFixed(6)}`).join("|");
    void wp;
    $("#asTpGmH").textContent = (t.d === today() ? "Ab deinem Standort, erledigte Stopps (✓) fallen weg. " : "") + (stops.length > 9 ? "Google Maps nimmt höchstens 9 Zwischenziele – die ersten 9 sind dabei." : stops.length > 3 ? "Hinweis: Manche Google-Maps-Versionen am Handy zeigen nur die ersten Zwischenziele – dann in Google Maps „Stopp hinzufügen“." : "");
    arrival(t.d).then(a => { A.arr[t.d] = a; const el = $("#asTpArr"); if (el) el.innerHTML = arrHTML(a) || ""; }).catch(() => {});
  }
  async function tpAdd(id) {
    const t = A._tp, c = t.cands.find(x => x.i === id); if (!c) return;
    const ex = S.plan.find(p => p.k === "ort" && p.aid === c.i && !p.del);
    if (ex) { ex.d = t.d; ex.rp = c.rp; await put("plan", ex); }
    else await addPlan({ k: "ort", ti: c.n, note: c.k === "markt" ? "🛒 Einkauf" + (c.oh ? " · " + c.oh : "") : [KAT[c.k] ? KAT[c.k][1] : "", c.tx || ""].filter(Boolean).join(" – ").slice(0, 300), lat: c.la, lon: c.lo, d: t.d, rp: c.rp, t: Date.now(), src: "paket", aid: c.i, url: c.w || null });
    A.arr = {}; if (t.map) t.map.closePopup(); toast(`➕ ${c.n} – Stopp für ${fmtShort(t.d)}`); tpDraw(false);
  }
  async function tpDel(id) {
    const p = S.plan.find(x => x.id === id); if (!p) return;
    if (p.src === "paket") { S.plan = S.plan.filter(x => x.id !== id); await remove("plan", id); } else { p.d = null; delete p.rp; await put("plan", p); } // eigene gemerkte Orte bleiben in „Orte“
    A.arr = {}; if (A._tp && A._tp.map) A._tp.map.closePopup(); tpDraw(false);
  }

  /* ---------- Platz von Hand übernehmen (z. B. aus der Campercontact-App über „Teilen“) ---------- */
  // Es wird nur der geteilte Text gelesen (Link + Name aus der Adresse) – die Seite selbst wird nie abgerufen.
  const LANDSLUG = { "vereinigtes-konigreich": "gb", "deutschland": "de", "osterreich": "at", "frankreich": "fr", "niederlande": "nl", "belgien": "be", "italien": "it", "schweiz": "ch", "spanien": "es", "portugal": "pt", "danemark": "dk", "schweden": "se", "norwegen": "no", "kroatien": "hr", "slowenien": "si", "irland": "ie", "luxemburg": "lu", "tschechien": "cz", "polen": "pl", "ungarn": "hu" };
  const titel = s => String(s || "").replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase()).replace(/\b(Of|On|The|And|Am|Im|An|Der|Die|Das|De|La|Le)\b/g, w => w.toLowerCase()).replace(/^./, c => c.toUpperCase()).trim();
  function linkInfo(text) {
    const t = String(text || ""), m = t.match(/https?:\/\/[^\s"<>]+/), url = m ? m[0].replace(/[).,;]+$/, "") : "";
    const out = { url, name: "", ort: "", cc: "", quelle: url ? hostOf(url) : "" };
    if (/campercontact\.com/i.test(url)) {
      const seg = new URL(url).pathname.split("/").filter(Boolean); // /de/<land>/<region>/<ort>/<id>/<name>
      const i = seg.findIndex(s => /^\d+$/.test(s));
      if (i > 0) { out.name = titel(seg[i + 1] || ""); out.ort = titel(seg[i - 1]); out.cc = LANDSLUG[seg[1]] || ""; if (out.cc === "gb" && /schottland/.test(seg[2] || "")) out.cc = "gb-sct"; }
    }
    if (!out.name) { const first = t.split("\n").map(s => s.trim()).find(s => s && !/^https?:/.test(s) && !/^(hallo|hi)\b/i.test(s) && s.length < 90); if (first && !/gefunden|überprüfe|check/i.test(first)) out.name = first; }
    return out;
  }
  // „Teilen“ in die App: Campercontact-Link / Platz → übernehmen; längerer Text (z. B. Mail aus Gmail) → fragen, ob es die Antwort eines Platzes ist
  function shareIn(t) {
    const txt = String(t || "").trim();
    if (/campercontact\.com/i.test(txt) || txt.split(/\s+/).length < 15) return handSheet(txt);
    A._sh = txt;
    openSheet("📥 Geteilt", `<div class="card"><div class="small mut" style="white-space:pre-line;max-height:140px;overflow:hidden">${esc(txt.slice(0, 400))}${txt.length > 400 ? " …" : ""}</div>
      <div style="margin:10px 0 6px"><b>Was ist das?</b></div>
      <button class="btn big" data-act="asShMail">📩 Antwort eines Platzes – übersetzen &amp; Antwort vorschlagen</button>
      <button class="btn big sec" style="margin-top:8px" data-act="asShPlatz">🏕️ Neuer Platz – übernehmen</button></div>`);
  }
  function handSheet(text) {
    const li = linkInfo(text); A._hand = { pos: null, li };
    openSheet("🏕️ Platz übernehmen", `<div class="card note small">Trag die Angaben ein, wie du sie in Campercontact (oder auf der Webseite des Platzes) siehst. Die App liest Campercontact nicht selbst aus – sie merkt sich nur den Link. Danach erstellt sie den Buchungstext.</div>
      <div class="card">
      <label>Link (aus „Teilen“)</label><div class="row"><input class="grow" id="asHL" value="${esc(li.url)}" placeholder="https://…"><button class="btn sm sec" data-act="asHPaste">📋 Einfügen</button></div>
      <label>Name des Platzes</label><input id="asHN" value="${esc(li.name)}">
      <label>Adresse (wichtig bei Stellplätzen)</label><div class="row"><input class="grow" id="asHAd" placeholder="z. B. Hauptstraße 33a, 3741 Pulkau"><button class="btn sm sec" data-act="asHAdPaste" title="Adresse einfügen">📋</button></div>
      <label>Wo? (Ort, Adresse oder Koordinaten wie „57.09105, -2.23966“)</label><div class="row"><input class="grow" id="asHO" value="" placeholder="${esc([li.name, li.ort].filter(Boolean).join(", ") || "z. B. 57.09105, -2.23966")}"><button class="btn sm sec" data-act="asHOPaste" title="Koordinaten einfügen">📋</button><button class="btn sm" data-act="asHFind">Suchen</button></div><div id="asHOR" class="list"></div>
      <div class="row"><div class="grow"><label>Art</label><select id="asHA"><option value="camping">⛺ Campingplatz</option><option value="stellplatz">🚐 Stellplatz</option><option value="frei">🌄 Freisteh-Platz</option></select></div></div>
      <label>Preis pro Nacht</label><input id="asHP" placeholder="z. B. 35–50 € (2 Personen)">
      <div class="row"><div class="grow"><label>Rezeption bis</label><input id="asHR" type="time" style="min-height:46px"></div><div class="grow"><label>Vorlaufzeit (optional)</label><input id="asHV" placeholder="z. B. 2 Tage vorher buchen"></div></div>
      <div class="chips" style="margin-top:10px"><label class="ck"><input type="checkbox" class="check" id="asHD"> 🚿 Dusche</label><label class="ck"><input type="checkbox" class="check" id="asHW"> 💧 Frischwasser</label><label class="ck"><input type="checkbox" class="check" id="asHG"> 🚽 Abwasser</label><label class="ck"><input type="checkbox" class="check" id="asHS"> ⚡ Strom</label></div>
      <div class="row"><div class="grow" style="min-width:0"><label>Telefon</label><div class="row"><input class="grow" id="asHT" inputmode="tel" placeholder="+44 …" style="min-width:0"><button class="btn sm sec" data-act="asHFPaste" data-a="asHT" title="Telefon einfügen">📋</button></div></div><div class="grow" style="min-width:0"><label>E-Mail</label><div class="row"><input class="grow" id="asHE" inputmode="email" style="min-width:0"><button class="btn sm sec" data-act="asHFPaste" data-a="asHE" title="E-Mail einfügen">📋</button></div></div></div>
      <label>Webseite des Platzes (optional)</label><div class="row"><input class="grow" id="asHWeb" placeholder="https://…"><button class="btn sm sec" data-act="asHFPaste" data-a="asHWeb" title="Webseite einfügen">📋</button></div>
      <div class="row"><div class="grow"><label>Ankunftstag</label><select id="asHDay">${dayOptions(A.day || defaultDay(), true)}</select></div><div><label>Nächte</label><input id="asHNi" type="number" min="1" max="30" value="1" inputmode="numeric" style="width:90px"></div></div>
      <button class="btn big" style="margin-top:14px" data-act="asHSave">✅ In „Buchung“ übernehmen</button>
      <div class="mut small" style="margin-top:6px">Telefon und E-Mail brauchst du für die Knöpfe „E-Mail“, „WhatsApp“, „SMS“ beim Buchungstext.</div></div>`);
  }
  async function handSave() {
    const g = id => ($("#" + id).value || "").trim(), name = g("asHN"); if (!name) return toast("Name des Platzes eingeben");
    const link = /^https?:\/\//.test(g("asHL")) ? g("asHL") : "", pos = A._hand.pos;
    if (!pos) { if (!confirm("Ohne Position gehen Route, Wetter und Ankunftswarnung nicht. Trotzdem übernehmen?\n\n(Besser: bei „Wo?“ auf „Suchen“ tippen und den Ort wählen.)")) return; }
    const v = w => w ? { wert: w, quelle: link || "eigene" } : { wert: null, quelle: null }, ja = id => $("#" + id).checked ? v("ja") : { wert: null, quelle: null };
    const web = /^https?:\/\//.test(g("asHWeb")) ? g("asHWeb") : null, tage = /(\d+)\s*tag/i.exec(g("asHV"));
    const spot = { id: "hand:" + uid(), name, art: g("asHA"), lat: pos ? pos.lat : null, lon: pos ? pos.lon : null, cc: pos ? pos.cc : (A._hand.li.cc || ""), hand: true, link, abruf: today(), ki: true,
      preis: v(g("asHP")), rezeption: v(g("asHR") ? "bis " + g("asHR") : ""), rezeption_bis: g("asHR") || null, vorlauf: v(g("asHV")), vorlauf_tage: tage ? +tage[1] : null,
      dusche: ja("asHD"), frischwasser: ja("asHW"), grauwasser: ja("asHG"), strom: ja("asHS"), telefon: v(g("asHT")), email: v(g("asHE")), offiziell: web, adresse: g("asHAd").replace(/\s*\n\s*/g, ", ") || null, osm: { "addr:city": A._hand.li.ort || (g("asHAd").match(/\d{4,5}\s*,?\s*([^,\d]+?)\s*(,|$)/) || [])[1] || "" } };
    const d = $("#asHDay").value, n = Math.max(1, Math.min(30, +g("asHNi") || 1));
    if (!belegtOk(d, n)) return;
    const note = [spot.preis.wert ? "Preis: " + spot.preis.wert : "", spot.rezeption_bis ? "Rezeption bis " + spot.rezeption_bis : "", n > 1 ? n + " Nächte" : "", link ? hostOf(link) : ""].filter(Boolean).join(" · ");
    const p = await addPlan({ k: "buch", ti: (spot.art === "stellplatz" ? "🚐 " : spot.art === "frei" ? "🌄 " : "🏕️ ") + name, d, note, t: Date.now(), src: "hand", nights: n, spot, url: link || web || null });
    A.arr = {}; toast("✅ Übernommen – jetzt den Buchungstext erstellen"); textSheet(p.id);
  }

  /* ---------- Aktionen ---------- */
  const ACTS = {
    async asFind(all) {
      const q = $("#asQ").value.trim(); if (!q) return; const box = $("#asRes"); box.innerHTML = '<div class="mut small">Suche …</div>';
      try {
        const r = await withProg("🔎 Ortssuche", "Orte werden gesucht (OpenStreetMap) …", () => searchPlaces(q, all === true)); A._res = r.list;
        box.innerHTML = placeListHTML(r, "asPickRes", "asFindAll");
      } catch (e) { box.innerHTML = '<div class="mut small">Ortssuche braucht Netz.</div>'; }
    },
    asFindAll: () => ACTS.asFind(true),
    async asPickRes(a) { const x = A._res[+a]; A.center = await withProg("📌 Ort übernehmen", "Land und Region werden ermittelt …", () => centerFrom(+x.lat, +x.lon, x.name || x.display_name.split(",")[0])); A._res = null; render(); },
    async asHere() { try { A.center = await withProg("📍 Mein Standort", "GPS wird abgefragt …", async step => { const p = await getPos(); step("Ortsname wird ermittelt …"); return centerFrom(p.lat, p.lon, ""); }, 15, "dauert meist ein paar Sekunden"); render(); } catch (e) { toast("Standort nicht verfügbar"); } },
    async asLast() { const s = lastSight(A.day); if (!s) return; A.center = await centerFrom(s.lat, s.lon, s.ti); render(); },
    asRun: a => run(a),
    asMore: a => { const s = SETS.find(x => x.id === a); if (s) run(s.kind, s.id); },
    asOpen: a => openSet(a),
    async asDelSet(a) { if (!confirm("Diese gespeicherten Vorschläge löschen? (Gemerkte Orte und Buchungen bleiben.)")) return; await ADB.del("sets", a); call("verlauf?id=" + a, undefined, "DELETE").catch(() => {}); await loadSets(); render(); },
    asFilt: a => { A.filt = a || ""; redrawSet(); },
    asSort: a => { A.sort = a; redrawSet(); },
    asMerk: (a, b) => merk(a, b, null),
    asPick: (a, b) => pickSheet(a, b),
    asPickGo: (a, b) => pickGo(a, b),
    asText: a => textSheet(a),
    asLate: a => textSheet(a, "spaet"),
    asMail: a => mailSheet(a),
    asShMail: async () => { await mailsLaden(); mailPasteSheet(A._sh || ""); },
    asShPlatz: () => handSheet(A._sh || ""),
    asMailPaste: a => mailPasteSheet("", a || null),
    asMpGo: () => mailPasteGo(),
    async asMpPaste() { try { const t = await navigator.clipboard.readText(); if (t) $("#asMpT").value = t; else toast("Zwischenablage ist leer"); } catch (e) { toast("Kein Zugriff auf die Zwischenablage – bitte lange ins Feld tippen und „Einfügen“", 5000); } },
    async asMailCheck(a) { try { const r = mailSet(await withProg("📬 Postfach", "Der Heimserver schaut nach der Antwort …", () => call("mailcheck", { id: a }), 10, "dauert ein paar Sekunden")); const w = r.anfragen.find(x => x.id === a); toast(w && w.status === "antwort" ? "📩 Antwort da" : (r.mail && r.mail.ok === false ? "⚠️ " + r.mail.fehler : "Noch keine Antwort"), 5000); mailSheet(a); } catch (e) { toast(e.message, 6000); } },
    async asMailKi(a, b) { try { mailSet(await withProg("📩 Antwort", "Die KI übersetzt und schreibt Antwortvorschläge …", () => call("mailki", { id: a, i: b }), 10, "dauert meist 5 bis 15 Sekunden")); mailSheet(a); } catch (e) { toast(e.message, 6000); } },
    async asMailSt(a, b) { try { mailSet(await call("mailstatus", { id: a, status: b })); toast(b === "erledigt" ? "✅ Erledigt – der Heimserver schaut nicht mehr nach" : "⏳ Wird wieder beobachtet"); mailSheet(a); } catch (e) { toast(e.message, 5000); } },
    async asMailWeg(a) { if (!confirm("Diese Anfrage samt gespeicherten Antworten vom Heimserver entfernen? (Im Postfach bleibt alles.)")) return; try { mailSet(await call("mailweg", { id: a })); closeSheet(); render(); } catch (e) { toast(e.message, 5000); } },
    async asMailCopy(a) { const v = mailVal(a); try { await navigator.clipboard.writeText(v.t); toast("📋 Antwort kopiert (Betreff: " + v.s + ")", 4000); } catch (e) { toast("Kopieren ging nicht – bitte im Textfeld markieren"); } },
    asMailSend(a, b) { const v = mailVal(a); if (/\[[^\]]+\]/.test(v.t) && !confirm("Im Text sind noch Lücken in [eckigen Klammern]. Trotzdem im Mailprogramm öffnen?")) return; if (HANDY) location.href = mailLink(b, v.s, v.t); else window.open(mailLink(b, v.s, v.t), "_blank", "noopener"); },
    async asMailTest() { try { const r = await call("mailtest", {}); const m = r.mail; toast(!m.on ? "Postfach ist am Heimserver nicht eingerichtet" : m.ok ? "✅ Postfach-Verbindung klappt" : "⚠️ " + m.fehler, 6000); render(); } catch (e) { toast(e.message, 5000); } },
    asTextGo: a => textGo(a), asTextDe: a => textVorlage(a, "de"), asTextEn: a => textVorlage(a, "en"),
    async asCopy(a) { const t = $("#asT_" + a); try { await navigator.clipboard.writeText(t.value); toast("📋 Kopiert"); } catch (e) { t.select(); toast("Text markiert – jetzt kopieren"); } },
    asFrei: () => freiSheet(),
    // Stufe 2
    asFz: () => fzSheet(), asFzSave: () => fzSave(),
    asVers: a => versSet(a),
    asFerry: a => ferrySheet(a || null), asFerrySave: () => ferrySave(),
    async asFerryDel(a) { const p = S.plan.find(x => x.id === a); if (!p || !confirm("Diese Fähre löschen? (Angehängte Tickets bleiben am Heimserver als Sicherheitskopie.)")) return; S.plan = S.plan.filter(x => x.id !== a); await remove("plan", a); history.back(); },
    async asFHafen(all) {
      const q = $("#asFH").value.trim(); if (!q) return; const box = $("#asFHR"); box.innerHTML = '<div class="mut small">Suche …</div>';
      try { const r = await withProg("🔎 Hafen suchen", "Orte werden gesucht (OpenStreetMap) …", () => searchPlaces(q, all === true)); A._hres = r.list; box.innerHTML = placeListHTML(r, "asFHPick", "asFHAll"); }
      catch (e) { box.innerHTML = '<div class="mut small">Ortssuche braucht Netz.</div>'; }
    },
    asFHAll: () => ACTS.asFHafen(true),
    async asFStart(all) {
      const q = $("#asFSt").value.trim(); if (!q) return; const box = $("#asFStR"); box.innerHTML = '<div class="mut small">Suche …</div>';
      try { const r = await withProg("🔎 Startort suchen", "Orte werden gesucht (OpenStreetMap) …", () => searchPlaces(q, all === true)); A._sres = r.list; box.innerHTML = placeListHTML(r, "asFStPick", "asFStAll"); }
      catch (e) { box.innerHTML = '<div class="mut small">Ortssuche braucht Netz.</div>'; }
    },
    asFStAll: () => ACTS.asFStart(true),
    async asFZiel(all) {
      const q = $("#asFAz").value.trim(); if (!q) return; const box = $("#asFAzR"); box.innerHTML = '<div class="mut small">Suche …</div>';
      try { const r = await withProg("🔎 Ankunftshafen suchen", "Orte werden gesucht (OpenStreetMap) …", () => searchPlaces(q, all === true)); A._zres = r.list; box.innerHTML = placeListHTML(r, "asFZPick", "asFZAll"); }
      catch (e) { box.innerHTML = '<div class="mut small">Ortssuche braucht Netz.</div>'; }
    },
    asFZAll: () => ACTS.asFZiel(true),
    async asFZPick(a) { const x = A._zres[+a], name = $("#asFAz").value.trim() || x.name || x.display_name.split(",")[0]; const c = await withProg("📌 Ankunftshafen übernehmen", "Land und Region werden ermittelt …", () => centerFrom(+x.lat, +x.lon, name, "", true)); A._ferry.ziel = { name, lat: c.lat, lon: c.lon, cc: c.cc }; $("#asFAz").value = name; $("#asFAzR").innerHTML = `<div class="mut small">✓ ${esc(name)} gewählt</div>`; },
    asFStPick(a) { const x = A._sres[+a], name = $("#asFSt").value.trim() || x.name || x.display_name.split(",")[0]; A._ferry.start = { name, lat: +x.lat, lon: +x.lon }; $("#asFSt").value = name; $("#asFStR").innerHTML = `<div class="mut small">✓ ${esc(name)} gewählt</div>`; },
    async asFHPick(a) { const x = A._hres[+a], name = $("#asFH").value.trim() || x.name || x.display_name.split(",")[0]; const c = await withProg("📌 Hafen übernehmen", "Land und Region werden ermittelt …", () => centerFrom(+x.lat, +x.lon, name, "", true)); A._ferry.hafen = { name, lat: c.lat, lon: c.lon, cc: c.cc }; $("#asFH").value = name; $("#asFHR").innerHTML = `<div class="mut small">✓ ${esc(name)} gewählt</div>`; },
    async asCopyTxt(a) { try { await navigator.clipboard.writeText(a); toast("📋 Kopiert: " + a); } catch (e) { toast(a); } },
    asTk: a => tkSheet(a), asShowTk: (a, b) => showTk(a, typeof b === "string" ? b : null), asShowClose: () => showClose(false), asTkDel: (a, b) => tkDel(a, b), asTkOrig: a => tkOrig(a),
    asSec: a => secSheet(a || null), asSecSave: () => secSave(),
    async asSecDel(a) { if (!confirm("Diesen Abschnitt löschen?")) return; S.plan = S.plan.filter(x => x.id !== a); await remove("plan", a); history.back(); },
    async asSecFind(all) {
      const q = $("#asSO").value.trim(); if (!q) return; const box = $("#asSOR"); box.innerHTML = '<div class="mut small">Suche …</div>';
      try { const r = await withProg("🔎 Gebiet suchen", "Orte werden gesucht (OpenStreetMap) …", () => searchPlaces(q, all === true)); A._sres = r.list; box.innerHTML = placeListHTML(r, "asSecPick", "asSecAll"); }
      catch (e) { box.innerHTML = '<div class="mut small">Ortssuche braucht Netz.</div>'; }
    },
    asSecAll: () => ACTS.asSecFind(true),
    async asSecPick(a) { const x = A._sres[+a], name = $("#asSO").value.trim() || x.name || x.display_name.split(",")[0]; const c = await withProg("📌 Gebiet übernehmen", "Land und Region werden ermittelt …", () => centerFrom(+x.lat, +x.lon, name, "", true)); A._sec.ort = { name, lat: c.lat, lon: c.lon, cc: c.cc }; $("#asSO").value = name; $("#asSOR").innerHTML = `<div class="mut small">✓ ${esc(name)} gewählt</div>`; },
    asCenterHafen: a => { const f = S.plan.find(x => x.id === a); if (f && f.hafen) { setCenter({ lat: f.hafen.lat, lon: f.hafen.lon, name: f.hafen.name, cc: f.hafen.cc || "", full: "Fährhafen" }); render(); } },
    asCenterSec: a => { const s = S.plan.find(x => x.id === a); if (s) { setCenter({ lat: s.lat, lon: s.lon, name: s.ti, cc: s.cc || "", full: "Gebiet laut Grobroute" }); render(); } },
    asWerk: () => werkSheet(),
    asBeleg: () => belegSheet(), asBlFoto: () => $("#asBlIn").click(), asBlSave: () => belegSave(),
    asBelegOk: a => belegOk(a), asBkSave: () => belegSaveMoney(), asAusBuch: a => belegOk(null, a),
    asBkCat: (a, b) => { A._bk.cat = a; document.querySelectorAll('[data-act="asBkCat"]').forEach(x => x.classList.toggle("on", x.dataset.a === a)); drawTb(); },
    async asBelegDel(a) { if (!confirm("Diesen Beleg aus der Warteschlange löschen? (Das Foto im Handy wird entfernt.)")) return; await ADB.del("belege", a); mountKasse(); },
    asBelegShow: a => belegShow(a), asAusw: () => auswSheet(), asCsv: () => csvSave(), asRub: () => rubSheet(),
    asRubSave: () => { const l = $("#asRub").value.split("\n").map(s => s.trim()).filter(Boolean); if (!l.length) return; LS.set("rt_cats", l); CATS.splice(0, CATS.length, ...l); toast("💾 Rubriken gespeichert"); history.back(); },
    asEwOpen: a => ewSheet(a), asEwGo: a => ewGo(a), asEwUse: a => ewUse(a),
    async asEwCopy(a) { const h = await ADB.get("kv", ewKey(a)).catch(() => null); if (!h) return; try { await navigator.clipboard.writeText(h.v.text); toast("📋 Kopiert"); } catch (e) { toast("Kopieren ging nicht"); } },
    async asEwDel(a) { if (!confirm("Entwurf verwerfen?")) return; await ADB.del("kv", ewKey(a)); const el = $("#asEwBody"); if (el) { el.classList.add("mut"); el.textContent = "Entwurf verworfen."; } },
    asBew: a => bewRun(a),
    asPaket: () => paketSheet(),
    asTagPlan: a => tagPlan(a), asTpAdd: a => tpAdd(a),
    // Tagesausflug, Zuhause, Ausflugsideen (zweiter Wert: data-b – im Popup als Text, sonst am Knopf)
    asGegend: a => gegendSheet(a), asGgFind: a => ggFind(a), asGgSet: (a, b) => { const x = A._gg && A._gg[+(typeof b === "string" ? b : b.dataset.b)]; if (x) ggSet(a, { lat: +x.lat, lon: +x.lon, name: x.name || x.display_name.split(",")[0] }); },
    asGgIdee: (a, b) => { const id = typeof b === "string" ? b : b.dataset.b, x = LS.get("rt_as_ideen", []).find(y => y.id === id); if (x) ggSet(a, { lat: x.la, lon: x.lo, name: x.n }); },
    asZhFind: () => zhFind(), asZhSet: a => zhSet(a), asZhHier: () => zhHier(),
    asStFind: () => stFind(), asStGo: a => { const x = A._stR && A._stR[+a]; if (x) stoebern({ lat: +x.lat, lon: +x.lon, name: x.name || x.display_name.split(",")[0] }); }, asStHeim: () => { const h = zuhause(); if (h) stoebern({ ...h, name: "Zuhause" }); },
    asStKm: a => { A._st.km = +a; stoebern(A._st.c); }, asStF: a => { A._st.filt = a || ""; stoebern(A._st.c); },
    asStMerk: async a => { const x = A._st && A._st.cands.find(y => y.i === a); if (!x) return; await ideeAdd({ n: x.n, la: x.la, lo: x.lo, k: x.k, tx: x.tx, w: x.w, wp: x.wp, aid: x.i }); const b = document.querySelector(`[data-act="asStMerk"][data-a="${CSS.escape(a)}"]`); if (b) b.outerHTML = '<span class="small asok">✓ gemerkt</span>'; },
    asIdeen: () => ideenSheet(), asIdFind: () => idFind(), asIdWeb: () => idWeb(), asIdDel: a => ideeDel(a), asIdAusflug: () => idAusflug(),
    asIdNeu: async a => { const x = a[0] === "p" ? (A._idR || [])[+a.slice(1)] : (A._idW || [])[+a.slice(1)]; if (x) { await ideeAdd(x); ideenSheet(true); } },
    asIdeeAdd: a => { const c = A._tp && A._tp.cands.find(x => x.i === a); if (c) ideeAdd({ n: c.n, la: c.la, lo: c.lo, k: c.k, tx: c.tx, w: c.w, wp: c.wp, aid: c.i }); }, asTpDel: a => tpDel(a),
    async asTpKm(a) { A._tp.km = +a; LS.set("rt_as_korridor", +a); await tpKandidaten(); if (A._tp.map) A._tp.map.closePopup(); tpDraw(false); },
    asTot: (a, b) => totMelden(a, b), asTotUndo: a => totUndo(a),
    asOptim: a => optimTag(a), asWeiter: a => weiterGm(a), asWeiterTog: async (a, b) => { const p = S.plan.find(x => x.id === a); if (!p) return; p.done = !p.done; await put("plan", p); weiterGm(b, true); },
    asWarDort: async a => { const p = S.plan.find(x => x.id === a); if (!p) return; p.done = !p.done; await put("plan", p); A.arr = {}; if (A._tp && $("#asTpMap")) { if (A._tp.map) A._tp.map.closePopup(); tpDraw(false); } },
    asQF: a => { const q = qF(); q[a] = !q[a]; LS.set("rt_as_qf", q); if (A._tp && $("#asTpMap")) tpDraw(false); else if (A._st && $("#asStMap")) stoebern(A._st.c); },
    asTpF: a => { A._tp.filt = a || ""; LS.set("rt_as_tpfilt", A._tp.filt); tpDraw(false); },
    asGoCard: a => { const el = document.getElementById("asC_" + a); if (!el) return; el.scrollIntoView({ behavior: "smooth", block: "start" }); el.style.outline = "3px solid var(--acc)"; setTimeout(() => { el.style.outline = ""; }, 2500); },
    async asPkTexte(a) { try { await call("paket?id=" + a + "&nur=texte", {}); toast("📝 Wikipedia-Texte werden am Heimserver nachgeholt – dauert ein paar Minuten, danach nochmal „Aufs Handy laden“.", 7000); paketSheet(); } catch (e) { toast(e.message, 6000); } }, asPkFind: () => paketFind(), asPkKarte: () => paketKarteSheet(), asPaketLaden: a => paketLaden(a), asPaketVor: () => paketVorschlaege(),
    asPkGo(a) { const [i, um] = a.split("|"), x = A._pk[+i]; const name = x.name || x.display_name.split(",")[0];
      if (um === "0") paketStart({ name, area: +x.osm_id }); else { const km = +$("#asPkRad_" + i).value || 50; paketStart({ name: `${name} (${km} km)`, center: { lat: +x.lat, lon: +x.lon }, radius: km * 1000 }); } },
    async asPaketNeu(a) { try { const l = await call("pakete"), m = l.find(x => x.id === a); if (!m || !m.region) return; if (!confirm(`„${m.name}“ neu holen? (Kostenlos, dauert ein paar Minuten.)`)) return; paketStart({ id: a, name: m.name, area: m.region.area, center: m.region.center, radius: m.region.radius }); } catch (e) { toast(e.message); } },
    async asPaketWeg(a) { if (!confirm("Dieses Paket vom Handy entfernen? (Am Heimserver bleibt es.)")) return; await ADB.del("kv", "paket_" + a); LS.set("rt_as_pakete", LS.get("rt_as_pakete", []).filter(x => x !== a)); PAKETE = null; paketSheet(); },
    async asPaketDel(a) { if (!confirm("Dieses Paket am Heimserver löschen? (Es lässt sich jederzeit neu holen.)")) return; try { await call("paket?id=" + a, undefined, "DELETE"); paketSheet(); } catch (e) { toast(e.message); } },
    asPkKi: a => { const s = SETS.find(x => x.id === a); if (!s) return; const l = s.items.filter(i => !A.filt || i.kat === A.filt).slice(0, 6); run("sights", null, l.map(i => ({ id: i.id, name: i.name_orig || i.name, lat: i.lat, lon: i.lon })), "Details zu Zielen bei"); },
    asHand: () => handSheet(""), asHSave: () => handSave(),
    async asHPaste() { try { const t = await navigator.clipboard.readText(); const li = linkInfo(t); if (!li.url && !li.name) return toast("In der Zwischenablage ist kein Link"); A._hand.li = li; $("#asHL").value = li.url; if (li.name) $("#asHN").value = li.name; $("#asHO").placeholder = [li.name, li.ort].filter(Boolean).join(", ") || "z. B. 57.09105, -2.23966"; toast("📋 Eingefügt"); } catch (e) { toast("Einfügen ging nicht – bitte lange ins Feld tippen und „Einfügen“ wählen"); } },
    async asHFind(all) {
      const q = $("#asHO").value.trim() || ($("#asHAd") && $("#asHAd").value.trim()) || (/^z. B./.test($("#asHO").placeholder) ? "" : $("#asHO").placeholder); if (!q) return toast("Ort oder Koordinaten eingeben"); const box = $("#asHOR"); box.innerHTML = '<div class="mut small">Suche …</div>';
      // Koordinaten direkt eingefügt (z. B. aus Campercontact „57.09105, -2.23966“): Position übernehmen, ohne zu suchen
      let k = q.match(/^\s*(-?\d{1,2}\.\d+)\s*[,; ]\s*(-?\d{1,3}\.\d+)\s*$/);
      // auch Grad/Minuten/Sekunden wie „56° 58' 16" N, 2° 12' 20" W“
      const dms = q.match(/(\d{1,2})\s*°\s*(\d{1,2})\s*['′’]\s*([\d.,]+)\s*(?:["″”]|'')?\s*([NS])\s*[,;]?\s*(\d{1,3})\s*°\s*(\d{1,2})\s*['′’]\s*([\d.,]+)\s*(?:["″”]|'')?\s*([EOW])/i);
      if (!k && dms) { const dec = (g, m, s, h) => (+g + +m / 60 + parseFloat(String(s).replace(",", ".")) / 3600) * (/[SW]/i.test(h) ? -1 : 1); k = [q, dec(dms[1], dms[2], dms[3], dms[4]).toFixed(6), dec(dms[5], dms[6], dms[7], dms[8]).toFixed(6)]; }
      if (k && Math.abs(+k[1]) <= 90 && Math.abs(+k[2]) <= 180) {
        const c = await withProg("📌 Koordinaten übernehmen", "Land und Region werden ermittelt …", () => centerFrom(+k[1], +k[2], $("#asHN").value.trim(), A._hand.li.cc, true));
        A._hand.pos = { lat: c.lat, lon: c.lon, cc: c.cc }; box.innerHTML = `<div class="mut small">✓ Position übernommen: ${esc(c.full || c.name)}</div>`; return;
      }
      try { let r = await withProg("🔎 Platz suchen", "Ort wird gesucht (OpenStreetMap) …", () => searchPlaces(q, all === true));
        if (!r.list.length && A._hand.li.ort && all !== true) r = await searchPlaces(A._hand.li.ort, false); // Platzname unbekannt → wenigstens den Ort
        A._hres2 = r.list; box.innerHTML = placeListHTML(r, "asHPick", "asHAll"); }
      catch (e) { box.innerHTML = '<div class="mut small">Ortssuche braucht Netz.</div>'; }
    },
    asHAll: () => ACTS.asHFind(true),
    async asHAdPaste() { try { const t = (await navigator.clipboard.readText() || "").trim(); if (!t) return toast("Zwischenablage ist leer"); $("#asHAd").value = t.replace(/\s*\n\s*/g, ", "); } catch (e) { toast("Einfügen ging nicht – bitte lange ins Feld tippen und „Einfügen“ wählen"); } },
    async asHFPaste(a) { try { const t = (await navigator.clipboard.readText() || "").trim(); if (!t) return toast("Zwischenablage ist leer"); let v = t.split("\n")[0].trim(); if (a === "asHT") v = (t.split("\n").find(l => (l.match(/\d/g) || []).length >= 6) || v).replace(/^tel:/i, "").replace(/[^\d+()\/ -]/g, "").trim(); if (a === "asHE") { const m = t.match(/[^\s<>"'(),;:]+@[^\s<>"'(),;:]+\.[a-z]{2,}/i); v = m ? m[0] : v.replace(/^mailto:/i, ""); } if (a === "asHWeb") { const m = t.match(/https?:\/\/\S+/i); v = m ? m[0] : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v) ? "https://" + v : v; } $("#" + a).value = v; } catch (e) { toast("Einfügen ging nicht – bitte lange ins Feld tippen und „Einfügen“ wählen"); } },
    async asHOPaste() { try { const t = (await navigator.clipboard.readText() || "").trim(); if (!t) return toast("Zwischenablage ist leer"); $("#asHO").value = t.split("\n")[0].trim(); ACTS.asHFind(); } catch (e) { toast("Einfügen ging nicht – bitte lange ins Feld tippen und „Einfügen“ wählen"); } },
    async asHPick(a) { const x = A._hres2[+a]; const c = await withProg("📌 Ort übernehmen", "Land und Region werden ermittelt …", () => centerFrom(+x.lat, +x.lon, $("#asHN").value.trim(), A._hand.li.cc, true)); A._hand.pos = { lat: c.lat, lon: c.lon, cc: c.cc }; $("#asHOR").innerHTML = `<div class="mut small">✓ ${esc(x.display_name.split(",").slice(0, 3).join(","))} gewählt</div>`; },
    asLand: a => landMake(a),
    async asLandOk(a) { const c = landOf(a); if (!c) return; try { const n = await call("laender", { cc: a, geprueft: !c.geprueft }, "PUT"); LAENDER = laender().map(x => x.cc === a ? n : x); LS.set("rt_as_laender", LAENDER); toast(n.geprueft ? "✓ Als geprüft markiert" : "Prüfung zurückgenommen"); landSheet(a); } catch (e) { toast(e.message); } },
    asLandShow: a => landSheet(a),
    asLandSheet: () => landSheet(),
    asLandAdd: () => { const cc = $("#asLandNeu").value; if (landOf(cc)) return landSheet(cc); landMake(cc); },
    asKor: () => korRun(),
    asMerkHier: () => merkHierSheet(), asMerkSave: () => merkHierSave(),
    asDrSheet: async () => { await loadFz(); drSheet(); }, asDrSave: () => drSave(false), asDrWeg: () => { if (confirm("Drohnenprofil löschen? (Regeln je Land bleiben gespeichert)")) drSave(true); },
    asDrRegAdd: () => { drRegRead(); A._dr.reg.push({ cc: "gb", art: "", nr: "", bis: "" }); drRegDraw(); }, asDrRegDel: a => { drRegRead(); A._dr.reg.splice(+a, 1); drRegDraw(); },
    asDrLand: a => drLandMake(a), asDrHier: () => drHier(null, null), asDrPt: (a, b) => { const [la, lo] = String(a).split(","); drHier(+la, +lo, b || ""); },
    asDrPlan: a => { const p = S.plan.find(x => x.id === a); if (!p) return; const q = p.spot && p.spot.lat != null ? p.spot : p; drHier(q.lat, q.lon, p.spot ? p.spot.name : p.ti, q.cc || p.cc || ""); },
    asPkDrohne: async a => { try { await call("paket?id=" + encodeURIComponent(a) + "&nur=drohne", {}); toast("🚁 Schutzgebiete und Flugplätze werden geholt – dauert ein paar Minuten"); paketSheet(); } catch (e) { toast(e.message, 5000); } },
    asMerkInfo: () => { const l = merkNear(A.center).slice(0, 6); if (!l.length) return; run("sights", null, l.map(x => ({ id: x.p.id, name: x.p.ti, lat: x.p.lat, lon: x.p.lon }))); },
    asVignAdd: () => { fzRead(); A._fz.vign = (A._fz.vign || []).concat({ cc: "at", art: "Jahresvignette", von: "", bis: "" }); drawVign(); },
    asVignDel: a => { fzRead(); A._fz.vign.splice(+a, 1); drawVign(); },
    async asWxSave() { const g = id => Math.max(1, +$("#" + id).value || 0); LS.set("rt_as_wxcfg", { boe: g("asWB"), regen: g("asWR"), faehre: g("asWF") }); toast("💾 Wetter-Schwellen gespeichert"); },
    asRC: a => routeCheckDay(a),
    asFrCheck: a => { freiRead(); FREI.rows[+a].geprueft = today(); drawFrei(); },
    asFrDel: a => { if (!confirm("Dieses Land aus der Tabelle entfernen?")) return; freiRead(); FREI.rows.splice(+a, 1); drawFrei(); },
    asFrAdd: () => { freiRead(); FREI.rows.push({ cc: "", land: "", status: "ungeprueft", regel: "", quelle: "", geprueft: null, vorschlaege: false }); drawFrei(); },
    async asFrSave() { freiRead(); try { FREI = await call("freistehen", FREI, "PUT"); LS.set("rt_as_frei", FREI); toast("💾 Gespeichert"); history.back(); } catch (e) { toast(e.message, 5000); } },
  };
  document.addEventListener("change", async ev => {
    const t = ev.target;
    if (t.id === "asDay") { A.day = t.value; autoCenter(A.day); render(); return; }
    if (t.id === "asRad") { A.radius = +t.value; return; }
    if (t.dataset && t.dataset.asday) { const [s, id] = t.dataset.asday.split("|"); if (t.value) await merk(s, id, t.value); return; }
    if (t.dataset && t.dataset.asabf) { LS.set(`rt_as_abf_${S.trip.id}_${t.dataset.asabf}`, t.value || "09:30"); fillArrivals([t.dataset.asabf]); return; }
    if (t.dataset && t.dataset.astk) { const files = [...t.files]; t.value = ""; if (files.length) await tkAdd(t.dataset.astk, files); return; }
    if (t.id === "asLim" || t.id === "asTest") { try { await call("cfg", t.id === "asLim" ? { limit: +t.value } : { test: t.checked }); toast("Gespeichert"); const el = $("#asMehr"); if (el) el.innerHTML = mehrInner(); } catch (e) { toast(e.message); } }
  });
  // Links nach außen (E-Mail/WhatsApp/SMS, Webseiten) öffnen normal; nichts wird von der App selbst gesendet.

  const css = document.createElement("style");
  css.textContent = `.seg{overflow-x:auto}.seg button{min-width:56px}
.ascard h3{font-size:19px}.akat{display:inline-block;background:#ece2d0;border-radius:99px;padding:3px 10px;font:600 13px system-ui}
.aline{font-size:14px;margin-top:6px}.asrc{color:var(--mut);font-size:12px}.asrc a{color:var(--mut)}
.alinks{font-size:14px;margin-top:8px;line-height:1.8}.alinks a{color:var(--acc);text-decoration:none;font-weight:600}
.astar{color:#b07a00;text-decoration:none;font-weight:700;font-size:15px}.aswarn{color:#a8431f;font-weight:600}
.aslate{opacity:.8;border-style:dashed}.asel{width:auto;flex:1;min-width:170px;padding:6px 8px;font-size:14px}
.aspick{margin-top:8px;background:#eef7f6;border-radius:10px;padding:8px 10px}
textarea.astext{min-height:160px;font:15px/1.5 system-ui;margin-top:8px}
.aschev{font-size:28px;color:var(--acc);padding:0 6px;cursor:pointer;line-height:1}
#asProg{position:fixed;left:10px;right:10px;bottom:calc(74px + env(safe-area-inset-bottom));z-index:950;background:#2b2420;color:#fff;border-radius:16px;padding:12px 14px;display:none;gap:12px;align-items:center;box-shadow:0 6px 20px #0005;max-width:740px;margin:0 auto}
#asProg .grow{flex:1;min-width:0}
.aspin{width:30px;height:30px;border:4px solid #ffffff40;border-top-color:#ffd34d;border-radius:50%;animation:asSpin .9s linear infinite;flex:none}
@keyframes asSpin{to{transform:rotate(360deg)}}
.asbar{height:5px;background:#ffffff30;border-radius:9px;overflow:hidden;margin:6px 0 3px}.asbar i{display:block;height:100%;background:#ffd34d;transition:width 2.5s linear}
.asbad{color:#b3261e;font-weight:700}.asok{color:#1e7b3a}
.asnum{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:#0e7c7b;color:#fff;font:700 14px system-ui;border:2px solid #fff;box-shadow:0 1px 3px #0006}
.asmk{font-size:24px;line-height:30px;text-align:center;background:none;border:none;filter:drop-shadow(0 1px 2px #0007)}
#asSetMap .leaflet-popup-content{margin:10px 12px;font:14px/1.4 system-ui}
#asShow{position:fixed;inset:0;z-index:3000;background:#fff;overflow:auto;display:none}
#asShow .asshowbar{position:sticky;top:0;display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 12px;background:#fff;border-bottom:1px solid #ddd;font-size:15px}
#asShow .asshowbody{padding:8px;display:flex;flex-direction:column;gap:12px;align-items:center}
#asShow img{width:100%;max-width:900px;height:auto;display:block;background:#fff}
#asShow .asshowmsg{padding:20px;color:#555;text-align:center}
#asShow .asshowhint{color:#888;font-size:12px;text-align:center;padding:8px 12px 20px}`;
  document.head.appendChild(css);

  window.addEventListener("online", () => setTimeout(() => { belegQueue(); tbFlush(); }, 3000)); // Belege auslesen und Tankungen nachschicken, sobald wieder Netz da ist
  setTimeout(() => { if (S.trip && navigator.onLine) { belegQueue(); if (SRV) tbFlush(); } }, 8000);
  // alles, was der Assistent am Handy zu einer Reise gespeichert hat (Vorschläge, Tickets, Belege, Entwürfe); mitServer: auch am Heimserver (Probe leeren)
  async function wipeTrip(id, mitServer) {
    for (const s of ["sets", "tickets", "belege"]) { try { for (const x of await ADB.byTrip(s, id)) await ADB.del(s, x.id); } catch (e) {} }
    try { const all = await ADB.tx("kv", "readonly", o => o.getAllKeys()); for (const k of all) if (String(k).startsWith("ew_" + id + "_")) await ADB.del("kv", k); } catch (e) {}
    if (S.trip && S.trip.id === id) { SETS = []; A.center = null; }
    if (mitServer && SRV && S.trip && S.trip.id === id) await fetch(aurl("reisedaten"), { method: "DELETE" }).catch(() => {});
  }
  ACTS.asPark = a => { const d = $("#asTpMap") && A._tp ? A._tp.d : null; parkSheet(a, d ? () => tagPlan(d) : null); };
  ACTS.asParkSet = a => parkSet(a); ACTS.asParkAus = a => parkAus(a);
  return { wipeTrip, parkZeile, nachtZeile, drBtn, shareIn, mailOpen, kasseHTML, mountKasse, entwurfHTML, mountEntwurf, withProg, planHTML, mountPlan, dayHTML, fillArrivals, tageHTML, mountTage, mehrHTML, mountMehr, buchHTML, mountBuch, routeHTML, mountRoute, ACT: ACTS };
})();
