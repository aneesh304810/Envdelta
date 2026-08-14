// =====================================================================
// Environment 360 — ADDITIONS (drop into your existing Environment360.jsx)
// Everything reads env_infra/env_probe from the DB via api.js. NO embedded
// sheet, NO hardcoded hosts — the workbook is only an import/export format.
//
// INTEGRATION (6 lines in your file):
//   import { InventoryTab, SslSummaryCards, NetworkBoard } from "./Environment360_additions";
//   const tabs = [ ...yours..., ["inventory", "Inventory"] ];
//   {tab === "inventory" && <InventoryTab t={t} onChanged={refresh} />}
//   // in Overview, after your kpi grid:        <SslSummaryCards t={t} onDrill={() => setTab("certs")} />
//   // in Overview, after your env_group grid:  <NetworkBoard t={t} />
// api.js: merge env360_api_additions.js (envInfra, envInfraSaveRow, ...).
// =====================================================================
import React, { useState, useEffect } from "react";
import { api } from "./api.js";

const C = { ok: "#159943", okbg: "#d0ebd9", warn: "#e67e22", warnbg: "#fae5d3",
 bad: "#c1113a", badbg: "#f3d2d7", grey: "#dfe6e9", sub: "#666",
 navy: "#10193b", tbd: "#c98d1a" };
const mono = { fontFamily: "Roboto Mono, Consolas, monospace" };
const isTbd = (p) => !p || p.toUpperCase().includes("TBD");
const sslDays = (d) => d ? Math.round((new Date(d) - Date.now()) / 864e5) : null;

function Chip({ tone, children }) {
 const m = { green: [C.okbg, C.ok], amber: [C.warnbg, C.warn],
  red: [C.badbg, C.bad], grey: [C.grey, C.sub],
  tbd: ["#fff", C.tbd] };
 const [bg, fg] = m[tone] || m.grey;
 return <span style={{ fontSize: 9.5, fontWeight: 700, padding: "2px 8px",
  borderRadius: 999, whiteSpace: "nowrap", background: bg, color: fg,
  border: tone === "tbd" ? `1.5px dashed ${C.tbd}` : "none" }}>{children}</span>;
}

/* ============================ INVENTORY ============================ */
// Reads GET /env-infra (DB). Save = PUT /env-infra/row · Delete = DELETE
// /env-infra/row — both write env_infra + hist and regenerate probes.
// Upload/Download use /env-infra/import + /export (workbook as a FORMAT).

const FIELDS = [["hosts", "hosts", 220], ["sizing_ram", "ram", 52],
 ["sizing_cpu", "cpu", 36], ["sizing_storage", "storage", 80],
 ["protocol_port", "port", 110], ["ssl_expiry", "ssl expiry", 86],
 ["notes", "notes", 150]];

export function InventoryTab({ t, onChanged }) {
 const [data, setData] = useState(null);
 const [env, setEnv] = useState("DEV");
 const [edit, setEdit] = useState(null);          // key env|layer|system
 const [draft, setDraft] = useState({});
 const [msg, setMsg] = useState(null);
 const load = () => api.envInfra().then(setData);
 useEffect(() => { load(); }, []);
 if (!data || data.error) return <div style={{ padding: 30, fontSize: 12,
  color: "#7b8894", textAlign: "center" }}>
  {data && data.error ? `Live query failed — ${data.error}` : "Loading…"}</div>;
 const envs = Object.keys(data.environments || {});
 const rows = (data.environments || {})[env] || [];
 const key = (r) => r.env + "|" + r.layer + "|" + r.system_name;
 const done = (d) => { setMsg({ ok: 1, text:
   `saved · probes ${d.probes_armed} ARMED / ${d.probes_waiting} WAITING` });
  setEdit(null); load(); onChanged && onChanged(); };
 const save = (r) => api.envInfraSaveRow({ ...r, ...draft }).then(done)
  .catch((e) => setMsg({ ok: 0, text: String(e) }));
 const del = (r) => api.envInfraDeleteRow(r).then(done)
  .catch((e) => setMsg({ ok: 0, text: String(e) }));
 const add = () => api.envInfraSaveRow({ env, layer: "Consumer",
  system_name: "New System " + Date.now() % 1000, hosts: "host.bbh.com",
  protocol_port: "TBD", notes: "added via inventory" }).then(done);
 const th = { textAlign: "left", fontSize: 9.5, textTransform: "uppercase",
  letterSpacing: ".04em", color: t.sub, padding: "7px 13px",
  borderBottom: `1.5px solid ${t.panel2}`, background: "#fafcfc" };
 const td = { padding: "6px 13px", borderBottom: "1px solid #eef1f4" };
 const inp = (r, f, w) => (
  <input defaultValue={r[f] || ""} style={{ width: w, fontSize: 10.5, ...mono,
   border: `1px solid ${t.border}`, borderRadius: 3, padding: "2px 5px" }}
   onChange={(e) => setDraft((d) => ({ ...d, [f]: e.target.value }))} />);
 return (
  <div style={{ background: "#fff", border: `1px solid ${t.border}`,
   borderRadius: 3, boxShadow: "0 3px 5px rgba(0,0,0,.08)", overflow: "hidden" }}>
   <div style={{ display: "flex", alignItems: "center", gap: 8,
    padding: "8px 13px", borderBottom: `1px solid ${t.panel2}`,
    background: "#fafcfc" }}>
    <h2 style={{ fontSize: 11.5, textTransform: "uppercase", margin: 0 }}>
     Server inventory</h2>
    {data.mode === "DEMO" && <Chip tone="amber">○ DEMO — API unreachable, sample data</Chip>}
    {envs.map((e) => (
     <span key={e} onClick={() => { setEnv(e); setEdit(null); }}
      style={{ fontSize: 10.5, fontWeight: 700, cursor: "pointer",
       padding: "3px 11px", borderRadius: 999,
       background: e === env ? t.accent : "#fff",
       color: e === env ? "#fff" : t.sub,
       border: `1px solid ${e === env ? t.accent : t.border}` }}>{e}</span>))}
    <span style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
     <button onClick={add} style={btn(t)}>＋ Add row</button>
     <button onClick={() => { window.location.href = api.envInfraExportUrl(); }}
      style={btn(t)}>⬇ Download workbook</button>
     <label style={{ ...btn(t), display: "inline-block" }}>⬆ Upload
      <input type="file" accept=".tsv,.csv,.txt,.xlsx" style={{ display: "none" }}
       onChange={(e) => { const f = e.target.files[0]; if (!f) return;
        api.envInfraImport(f).then((d) => { setMsg({ ok: 1, text:
         `import: +${d.added} ~${d.changed} −${d.removed} · probes ` +
         `${d.probes_armed} ARMED / ${d.probes_waiting} WAITING` });
         load(); onChanged && onChanged(); })
        .catch((er) => setMsg({ ok: 0, text: "import rejected — " + er }));
        e.target.value = ""; }} /></label>
    </span>
   </div>
   {msg && <div style={{ padding: "6px 13px", fontSize: 10.5, fontWeight: 700,
    background: msg.ok ? "#e0f5fd" : C.badbg,
    color: msg.ok ? "#0b6a8a" : C.bad }}>{msg.text}
    <span style={{ float: "right", cursor: "pointer" }}
     onClick={() => setMsg(null)}>✕</span></div>}
   <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 11 }}>
    <thead><tr><th style={th}>layer</th><th style={th}>system</th>
     {FIELDS.map(([f, l]) => <th key={f} style={th}>{l}</th>)}
     <th style={th}>actions</th></tr></thead>
    <tbody>
    {rows.map((r) => {
     const ed = edit === key(r);
     const n = sslDays(r.ssl_expiry);
     return (
      <tr key={key(r)} style={{ background: ed ? "#e0f5fd" : "transparent" }}>
       <td style={td}>{r.layer}</td>
       <td style={{ ...td, fontWeight: 700 }}>{r.system_name}</td>
       {FIELDS.map(([f, , w]) => (
        <td key={f} style={{ ...td, ...mono, fontSize: 10 }}>
         {ed ? inp(r, f, w)
          : f === "protocol_port"
           ? (isTbd(r[f]) ? <Chip tone="tbd">◌ TBD</Chip>
              : <Chip tone="green">{r[f]}</Chip>)
          : f === "ssl_expiry" && r[f]
           ? <Chip tone={n <= 7 ? "red" : n <= 30 ? "amber" : "green"}>
              {r[f]} · {n}d</Chip>
           : (r[f] || "—")}</td>))}
       <td style={{ ...td, whiteSpace: "nowrap" }}>
        {ed ? <>
          <button style={btn(t)} onClick={() => save(r)}>Save</button>{" "}
          <button style={btn(t)} onClick={() => setEdit(null)}>✕</button></>
         : <>
          <span style={{ cursor: "pointer" }} title="edit"
           onClick={() => { setDraft({}); setEdit(key(r)); }}>✎</span>{" "}
          <span style={{ cursor: "pointer" }} title="delete"
           onClick={() => del(r)}>🗑</span></>}
       </td>
      </tr>);
    })}
    </tbody>
   </table>
   <div style={{ padding: "7px 13px", fontSize: 10.5, color: t.sub }}>
    save/delete write env_infra + env_infra_hist and regenerate env_probe ·
    port filled → probe ARMED next pulse · workbook is import/export only,
    never the source of truth</div>
  </div>);
}
const btn = (t) => ({ height: 24, background: "#fff", color: t.accent,
 border: `1px solid ${t.border}`, borderRadius: 2, fontSize: 10.5,
 padding: "0 9px", cursor: "pointer" });

/* ========================= SSL SUMMARY CARD ========================= */
// One card, worst-first, click drills to your Certificates tab.
// Source: rows already in env_infra (ssl_expiry) via api.envInfra().

export function SslSummaryCards({ t, onDrill, env = null }) {
 const [rows, setRows] = useState(null);
 useEffect(() => { api.envInfra().then((d) => {
  if (d && !d.error) setRows(Object.values(d.environments || {}).flat()); }); }, []);
 if (!rows) return null;
 const certs = rows.filter((r) => r.ssl_expiry && (!env || r.env === env))
  .map((r) => ({ ...r, d: sslDays(r.ssl_expiry) }))
  .sort((a, b) => a.d - b.d);
 if (!certs.length) return null;
 const w = certs[0];
 const col = w.d <= 7 ? C.bad : w.d <= 30 ? C.warn : C.ok;
 const nc = certs.filter((c) => c.d <= 7).length;
 const nw = certs.filter((c) => c.d > 7 && c.d <= 30).length;
 return (
  <div onClick={onDrill} title="open Certificates"
   style={{ background: w.d <= 7 ? "#fff5f7" : w.d <= 30 ? "#fffaf4" : "#fff",
    border: `1px solid ${t.border}`, borderTop: `3px solid ${col}`,
    borderRadius: 3, padding: "10px 13px", textAlign: "center",
    cursor: "pointer" }}>
   <b style={{ display: "block", fontSize: 23, color: col }}>{w.d}d</b>
   <span style={{ fontSize: 10, textTransform: "uppercase",
    letterSpacing: ".05em", color: t.sub }}>
    🔒 ssl · {certs.length} cert{certs.length > 1 ? "s" : ""}</span>
   <div style={{ ...mono, fontSize: 9, color: t.sub, marginTop: 2 }}>
    next: {w.system_name}
    {nc ? ` · ${nc} critical` : ""}{nw ? ` · ${nw} warning` : ""} →</div>
  </div>);
}

/* ========================= NETWORK BOARD ========================= */
// The NOC-style enterprise board — zones, firewalls, rule chips — driven by
// GET /env-infra/topology?env= (nodes/lanes/tbd from DB rows, AUTO components
// included) + GET /env-infra/probes/live (real statuses). Layout is
// presentation-only and lives here; data never does.

const NB = { W: 190, H: 52 };
const NB_POS = {                       // node id -> [x,y]; autos stack per zone
 "ext.sei": [30, 110], "ext.seiapi": [30, 560],
 "dmz.mft": [282, 110], "dmz.cifs": [282, 210], "dmz.apigee": [282, 560],
 "corp.users": [540, 90], "corp.f5": [540, 180], "mgmt.stack": [540, 560],
 "app.ingress": [772, 90], "app.hub": [772, 190], "app.envoy": [772, 290],
 "app.out": [772, 560], "data.imds": [1062, 150], "data.pbdw": [1062, 270],
 "cons.piv": [1312, 110], "cons.portal": [1312, 210], "cons.vendor": [1312, 560] };
const NB_AUTO = { "DATA ZONE": [1062, 390], "CONSUMERS": [1312, 300],
 "DMZ · MFT / EGRESS": [282, 300], "EXTERNAL": [30, 240],
 "CP INTEGRATION HUB · OPENSHIFT": [772, 390] };
const NB_LANES = {                     // lane id -> ortho pts + badge xy
 "sei-mft": [[[220,136],[282,136]], [250,122]],
 "mft-cifs": [[[377,162],[377,210]], [377,186]],
 "cifs-hub": [[[472,236],[500,236],[500,410],[758,410],[758,232],[772,232]], [510,222]],
 "hub-imds": [[[962,216],[1040,216],[1040,176],[1062,176]], [1030,202]],
 "hub-pbdw": [[[962,232],[1034,232],[1034,296],[1062,296]], [1030,320]],
 "pbdw-piv": [[[1252,296],[1292,296],[1292,136],[1312,136]], [1280,282]],
 "pbdw-portal": [[[1252,312],[1286,312],[1286,236],[1312,236]], [1280,336]],
 "out-apigee": [[[772,586],[472,586]], [740,572]],
 "apigee-sei": [[[282,586],[220,586]], [250,572]],
 "apigee-vendor": [[[377,612],[377,780],[1296,780],[1296,586],[1312,586]], [510,766]] };
const NB_ZONES = [["EXTERNAL · SEI / VENDOR",20,210],["DMZ · MFT / EGRESS",270,220],
 ["CORP · USERS / MGMT",530,190],["CP INTEGRATION HUB · OPENSHIFT",760,250],
 ["DATA ZONE",1050,210],["CONSUMERS",1300,240]];
const NB_FWS = [["FW-EDGE",250],["FW-DMZ",510],["FW-APP",740],
 ["FW-DATA",1030],["FW-CONS",1280]];
const dotCol = (s) => s === "OK" ? C.ok : s === "WARN" ? C.warn
 : s === "WAIT" ? "#9aa7b2" : s === "DOWN" ? C.bad : C.ok;

export function NetworkBoard({ t, env = "DEV" }) {
 const [envSel, setEnvSel] = useState(env);
 const [topo, setTopo] = useState(null);
 const [live, setLive] = useState({});
 const [sel, setSel] = useState(null);
 useEffect(() => { api.envInfraTopology(envSel).then(setTopo); }, [envSel]);
 useEffect(() => {
  const beat = () => api.envProbesLive(envSel).then((l) => {
   if (!l || l.error) return;
   const m = {};
   (l || []).forEach((r) => {
    const id = r.probe_id.split(".").slice(1).join(".");
    m[id] = r.state === "WAITING" || r.status === "SKIP" ? "WAIT"
     : (r.status || "OK");
   });
   setLive(m);
  });
  beat(); const h = setInterval(beat, 5000); return () => clearInterval(h);
 }, [envSel]);
 if (!topo || topo.error) return <div style={{ padding: 30, fontSize: 12,
  color: "#7b8894", textAlign: "center" }}>
  {topo && topo.error ? `Live query failed — ${topo.error}`
   : "Loading network board…"}</div>;
 const autoCount = {};
 const nodes = (topo.nodes || []).map((n) => {
  let p = NB_POS[n.id];
  if (!p) {                            // AUTO components stack below their zone
   const base = NB_AUTO[n.zone] || [772, 700];
   const k = autoCount[n.zone] = (autoCount[n.zone] || 0) + 1;
   p = [base[0], base[1] + (k - 1) * 76];
  }
  return { ...n, x: p[0], y: p[1] };
 });
 const byId = {}; nodes.forEach((n) => { byId[n.id] = n; });
 const lanes = (topo.lanes || []).map((l, i) => {
  let geo = NB_LANES[l.id];
  if (!geo) {                          // AUTO lane: simple elbow src -> node
   const a = byId[l.from], b = byId[l.to];
   if (!a || !b) return null;
   const sy = a.y + NB.H / 2 + 8, ty = b.y + NB.H / 2;
   const mx = Math.max(a.x + NB.W, b.x) - 24;
   geo = [[[a.x + NB.W, sy], [mx, sy], [mx, ty], [b.x, ty]], [mx, sy - 14]];
  }
  return { ...l, pts: geo[0], badge: geo[1], i };
 }).filter(Boolean);
 const selLane = lanes.find((l) => l.i === sel);
 return (
  <div style={{ background: "#fff", border: `1px solid ${t.border}`,
   borderRadius: 3, boxShadow: "0 3px 5px rgba(0,0,0,.08)",
   overflow: "hidden", marginTop: 13 }}>
   <div style={{ display: "flex", alignItems: "center", gap: 8,
    padding: "8px 13px", borderBottom: `1px solid ${t.panel2}`,
    background: "#fafcfc" }}>
    <h2 style={{ fontSize: 11.5, textTransform: "uppercase", margin: 0 }}>
     Network topology · CP Integration Hub</h2>
    {topo.mode === "DEMO" && <Chip tone="amber">○ DEMO</Chip>}
    {["DEV", "SIT", "TRIAL_UAT", "PROD"].map((e) => (
     <span key={e} onClick={() => { setEnvSel(e); setSel(null); }}
      style={{ fontSize: 10.5, fontWeight: 700, cursor: "pointer",
       padding: "3px 11px", borderRadius: 999,
       background: e === envSel ? t.accent : "#fff",
       color: e === envSel ? "#fff" : t.sub,
       border: `1px solid ${e === envSel ? t.accent : t.border}` }}>
      {e === "TRIAL_UAT" ? "TRIAL/UAT" : e}</span>))}
    <span style={{ marginLeft: "auto", fontSize: 10, color: t.sub }}>
     ◌ = port TBD (workbook/inventory) · click badges for path detail</span>
   </div>
   <div style={{ overflowX: "auto" }}>
    <svg viewBox="0 0 1560 830" style={{ minWidth: 1560, display: "block" }}>
     {NB_ZONES.map((z, i) => (
      <g key={z[0]}>
       <rect x={z[1]} y={34} width={z[2]} height={770} rx={12}
        fill={i % 2 ? "#f3f7fa" : "#f9fbfd"} stroke="#e2e9ee" />
       <text x={z[1] + 10} y={52} fontSize={8.4} fontWeight={800}
        fill="#8aa0b4" letterSpacing={1.8}>{z[0]}</text></g>))}
     {NB_FWS.map((f) => (
      <g key={f[0]}>
       <line x1={f[1]} y1={38} x2={f[1]} y2={800} stroke="#c96a76"
        strokeWidth={3} strokeDasharray="4,7" />
       <rect x={f[1] - 26} y={806} width={52} height={15} rx={7}
        fill="#8a1f2d" />
       <text x={f[1]} y={817} fontSize={7.8} fontWeight={800} fill="#fff"
        textAnchor="middle">{f[0]}</text></g>))}
     {lanes.map((l) => {
      const st = live["path." + l.id];
      const col = l.tbd ? C.tbd : st === "DOWN" ? C.bad : "#8fbfa5";
      return (
       <g key={l.id}>
        <path d={"M " + l.pts.map((p) => p.join(" ")).join(" L ")}
         fill="none" stroke={col} strokeWidth={l.tbd ? 1.3 : 1.8}
         strokeDasharray={l.tbd ? "2,4" : "7,5"} />
        <g onClick={() => setSel(sel === l.i ? null : l.i)}
         style={{ cursor: "pointer" }}>
         <circle cx={l.badge[0]} cy={l.badge[1]} r={9} fill="#fff"
          stroke={l.tbd ? C.tbd : st === "DOWN" ? C.bad : C.ok}
          strokeWidth={2} strokeDasharray={l.tbd ? "3,2.5" : "none"} />
         <text x={l.badge[0]} y={l.badge[1] + 3.5} fontSize={9.5}
          fontWeight={900} textAnchor="middle"
          fill={l.tbd ? C.tbd : st === "DOWN" ? C.bad : C.ok}>
          {l.tbd ? "?" : st === "DOWN" ? "!" : "i"}</text></g>
       </g>);
     })}
     {nodes.map((n) => {
      const st = live[n.id] || (n.tbd ? "WAIT" : "OK");
      return (
       <g key={n.id}>
        <rect x={n.x} y={n.y} width={NB.W} height={NB.H} rx={10} fill="#fff"
         stroke={NB_POS[n.id] ? "#dde6ec" : "#7b4dbb"}
         strokeDasharray={NB_POS[n.id] ? "none" : "5,4"} />
        <text x={n.x + 10} y={n.y + 21} fontSize={10} fontWeight={800}
         fill={C.navy}>{n.icon} {n.title}</text>
        <text x={n.x + 10} y={n.y + 38} fontSize={8.2} fill="#5c7186"
         style={mono}>{(n.sub || "").slice(0, 28)}</text>
        {!NB_POS[n.id] && <><rect x={n.x + NB.W - 52} y={n.y + NB.H - 15}
         width={44} height={11} rx={5.5} fill="#7b4dbb" />
         <text x={n.x + NB.W - 30} y={n.y + NB.H - 6.5} fontSize={7}
          fontWeight={800} fill="#fff" textAnchor="middle">AUTO</text></>}
        <circle cx={n.x + NB.W - 13} cy={n.y + 14} r={5.2}
         fill={st === "WAIT" ? "#fff" : dotCol(st)}
         stroke={st === "WAIT" ? "#9aa7b2" : "#fff"} strokeWidth={1.6}
         strokeDasharray={st === "WAIT" ? "2.5,2" : "none"}>
         <title>{n.probe} · {st}</title></circle>
       </g>);
     })}
     {selLane && (() => {
      const px = Math.min(selLane.badge[0] + 16, 1290);
      const py = Math.min(Math.max(selLane.badge[1] - 14, 44), 700);
      const st = live["path." + selLane.id];
      return (
       <g>
        <rect x={px} y={py} width={260} height={78} rx={10} fill={C.navy} />
        <text x={px + 12} y={py + 19} fontSize={9.6} fontWeight={800}
         fill="#7cc0ff" letterSpacing={1}>PATH DETAIL</text>
        <text x={px + 12} y={py + 38} fontSize={9} fill="#e6eef6" style={mono}>
         {selLane.from} → {selLane.to}</text>
        <text x={px + 12} y={py + 54} fontSize={9} fill="#e6eef6" style={mono}>
         {selLane.tbd ? "◌ awaiting firewall decision"
          : "rule " + selLane.rule + " · " + (st || "no result yet")}</text>
        <text x={px + 12} y={py + 69} fontSize={8.2} fill="#8fa3b5">
         data-path: {selLane.probe}</text>
        <g onClick={() => setSel(null)} style={{ cursor: "pointer" }}>
         <text x={px + 246} y={py + 19} fontSize={11} fill="#8fa3b5"
          textAnchor="middle">✕</text></g>
       </g>);
     })()}
    </svg>
   </div>
   <div style={{ padding: "7px 13px", fontSize: 10.5, color: t.sub }}>
    nodes/lanes generated from env_infra (AUTO components dashed purple) ·
    statuses from env_probe_result via /env-infra/probes/live ·
    badges on firewall lines = rule + live state</div>
  </div>);
}
