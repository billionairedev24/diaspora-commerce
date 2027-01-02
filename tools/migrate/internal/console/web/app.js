"use strict";
// The migration console page: a guided set of screens over the console's JSON API. Connection details typed here are
// sent once to the console on this computer and cleared from the form; the API never sends a password back.

const TOKEN = new URLSearchParams(location.search).get("t") || "";
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { "X-Token": TOKEN, ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { text }; }
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

const SCREENS = [
  { id: "connect", n: 1, title: "Connect" },
  { id: "dryrun", n: 2, title: "Dry run" },
  { id: "users", n: 3, title: "Users" },
  { id: "sellers", n: 4, title: "Sellers" },
  { id: "orders", n: 5, title: "Orders" },
  { id: "coupons", n: 6, title: "Coupons" },
  { id: "reviews", n: 7, title: "Reviews" },
  { id: "done", n: 8, title: "Done" },
];
const ENV_NAMES = { local: "Local", uat: "UAT", prod: "Production" };

let S = { env: "", cards: {}, steps: {}, log: [], files: [] }; // the console's state
let screen = "connect";
const filters = {};
const sigs = {};

// ---- shell ---------------------------------------------------------------------------------------------------------

function connected(card) { return !!(S.cards[card] && S.cards[card].connected); }
function applied(step) { return !!(S.steps[step] && S.steps[step].appliedAt); }
function verified(step) { const v = S.steps[step] && S.steps[step].verification; return !!(v && (!v.problems || v.problems.length === 0)); }
function canOpen(id) {
  if (!S.env) return id === "connect";
  const base = connected("v1-keycloak") && connected("v1-app") && connected("v2");
  return id === "connect" || base;
}
function doneScreen(id) {
  return { connect: connected("v1-keycloak") && connected("v1-app") && connected("v2"), dryrun: !!dry, users: verified("users"),
    sellers: (S.sellers || 0) > 0, orders: verified("orders"), coupons: verified("coupons"), reviews: verified("reviews"), done: false }[id];
}

function renderShell() {
  const bar = $("#envbar");
  bar.hidden = !S.env;
  bar.className = "envbar " + (S.env || "");
  bar.textContent = S.env ? `Working on ${ENV_NAMES[S.env]}` + (S.env === "prod" ? ": every change asks you to type “prod”." : ".") : "";
  if ($("#env").value !== S.env && document.activeElement !== $("#env")) $("#env").value = S.env;
  $("#stepper").innerHTML = SCREENS.map((s) => `<button data-go="${s.id}" class="${s.id === screen ? "current" : ""} ${doneScreen(s.id) ? "done" : ""}" ${canOpen(s.id) ? "" : "disabled"}><span class="n">${doneScreen(s.id) ? "✓" : s.n}</span>${s.title}</button>`).join("");
  $("#busy").hidden = !S.running;
  $("#busy").textContent = S.running ? `working: ${S.running}…` : "";
  const log = $("#log");
  const atEnd = log.scrollTop + log.clientHeight >= log.scrollHeight - 30;
  log.textContent = (S.log || []).join("\n") || "Nothing yet.";
  if (atEnd) log.scrollTop = log.scrollHeight;
}

function go(id) {
  if (!canOpen(id)) return;
  screen = id;
  Object.keys(sigs).forEach((k) => delete sigs[k]);
  renderShell();
  renderScreen();
  window.scrollTo(0, 0);
}

function nextBar(prev, next, nextLabel, nextEnabled = true) {
  return `<div class="next">${prev ? `<button data-go="${prev}">← Back</button>` : "<span></span>"}${next ? `<button class="primary" data-go="${next}" ${nextEnabled ? "" : "disabled"}>${esc(nextLabel)} →</button>` : ""}</div>`;
}

// ---- 1. connect ----------------------------------------------------------------------------------------------------

// Local databases: the usual Postgres login on this computer; only the v1 database names are left to type.
const POSTGRES = { host: "localhost", port: 5432, user: "postgres", password: "postgres", sslMode: "disable" };
const LOCAL = {
  "v1-keycloak": { ...POSTGRES, schema: "keycloak", realm: "afrotransact" },
  "v1-app": { ...POSTGRES },
  v2: { ...POSTGRES, database: "core" },
  "v2-services": { geo: "http://localhost:8200/modules/geo", carrier: "http://localhost:8200/modules/carrier-gateway" },
};
const REMOTE = {
  "v1-keycloak": { port: 5432, schema: "keycloak", realm: "afrotransact", sslMode: "require" },
  "v1-app": { port: 5432, sslMode: "require" },
  v2: { port: 5432, database: "core", sslMode: "require" },
  "v2-services": { geo: "http://localhost:18200/modules/geo", carrier: "http://localhost:18200/modules/carrier-gateway" },
};

function dbFields(card, opts) {
  const d = (S.env === "local" ? LOCAL : REMOTE)[card] || {};
  const v = (k) => esc(d[k] ?? "");
  const ssl = (d.sslMode || "require");
  return `<div class="fields">
    <label class="f4">Host<input name="host" value="${v("host")}" placeholder="db.example.com" autocomplete="off"></label>
    <label class="f2">Port<input name="port" type="number" value="${v("port")}" placeholder="5432"></label>
    <label class="f3">Database<input name="database" value="${v("database")}" autocomplete="off"></label>
    ${opts.schema ? `<label class="f3">Schema <span class="hint">Keycloak's tables</span><input name="schema" value="${v("schema")}" placeholder="keycloak"></label>` : `<label class="f3">SSL<select name="sslMode">${["disable", "require", "verify-full"].map((m) => `<option ${m === ssl ? "selected" : ""}>${m}</option>`).join("")}</select></label>`}
    <label class="f3">User<input name="user" value="${v("user")}" autocomplete="off"></label>
    <label class="f3">Password<input name="password" type="password" value="${v("password")}" autocomplete="new-password"></label>
    ${opts.schema ? `<label class="f3">Realm<input name="realm" value="${v("realm")}"></label><label class="f3">SSL<select name="sslMode">${["disable", "require", "verify-full"].map((m) => `<option ${m === ssl ? "selected" : ""}>${m}</option>`).join("")}</select></label>` : ""}
    ${opts.schemas ? `<details class="f6"><summary class="hint">Schema of each v2 module (release-1 defaults)</summary><div class="fields" style="margin-top:8px">${["identity", "orders", "payments", "catalog", "seller", "offers"].map((s) => `<label class="f2">${s}<input name="schema_${s}" value="${s}"></label>`).join("")}</div></details>` : ""}
  </div>`;
}

const CARDS = [
  { id: "v1-keycloak", title: "v1 Keycloak", what: "Where v1's users, passwords and social logins are. A schema of v1's database, or a database of its own.", fields: () => dbFields("v1-keycloak", { schema: true }) },
  { id: "v1-app", title: "v1 application database", what: "v1's profiles and addresses, orders, payments, reviews and stores (schemas profile, orders, payment, review, catalog, seller). For UAT and production: the restored copy of the final dump.", fields: () => dbFields("v1-app", {}) },
  { id: "v2", title: "v2 database", what: "Where everything lands: one login that can write identity, orders, payments, catalog, seller and offers.", fields: () => dbFields("v2", { schemas: true }) },
  { id: "v2-services", title: "v2 address check and pickup points", what: "Optional. Checks every address with Google and lists v2 pickup points. In UAT and production, reach them with kubectl port-forward.",
    fields: () => { const d = (S.env === "local" ? LOCAL : REMOTE)["v2-services"]; return `<div class="fields"><label class="f6">Address check (geo)<input name="geo" value="${esc(d.geo)}"></label><label class="f6">Pickup points (carrier-gateway)<input name="carrier" value="${esc(d.carrier)}"></label></div>`; } },
];

function renderConnect() {
  if (!S.env) {
    $("#screen").innerHTML = `<h2>Connect</h2><p class="lead">Start by choosing the environment at the top right. Each database is then connected on its own and checked.</p><div class="empty">Choose Local, UAT or Production.</div>`;
    return;
  }
  $("#screen").innerHTML = `<h2>Connect each database</h2>
    <p class="lead">Each card is tested on its own: the console connects, checks it is the right database, and says what it found. Details stay in memory on this computer and are never shown again.</p>
    <div class="grid">${CARDS.map((c) => `<form class="card" data-card="${c.id}" autocomplete="off">
      <header><h3>${c.title}</h3><span class="chip" data-chip="${c.id}">not connected</span></header>
      <p class="what">${c.what}</p>${c.fields()}
      <div class="row"><button class="primary" type="submit">Test and connect</button><button type="button" data-drop="${c.id}">Disconnect</button></div>
      <div class="status" data-status="${c.id}" hidden></div></form>`).join("")}</div>
    ${nextBar(null, "dryrun", "Next: Dry run", connected("v1-keycloak") && connected("v1-app") && connected("v2"))}`;
  updateConnect();
}

function updateConnect() {
  for (const c of CARDS) {
    const st = S.cards[c.id] || {};
    const chip = $(`[data-chip="${c.id}"]`);
    const box = $(`[data-status="${c.id}"]`);
    if (!chip || !box) continue;
    chip.className = "chip " + (st.connected ? "ok" : st.error ? "bad" : "");
    chip.textContent = st.connected ? "connected" : st.error ? "failed" : "not connected";
    if (st.connected) { box.hidden = false; box.className = "status ok"; box.textContent = `✓ ${st.where ? st.where + ": " : ""}${(st.found || []).join("; ")}`; }
    else if (st.error) { box.hidden = false; box.className = "status bad"; box.textContent = st.error; }
    else if (!box.dataset.busy) { box.hidden = true; }
  }
  const nextBtn = $('.next [data-go="dryrun"]');
  if (nextBtn) nextBtn.disabled = !(connected("v1-keycloak") && connected("v1-app") && connected("v2"));
}

async function submitCard(form) {
  const card = form.dataset.card;
  const f = Object.fromEntries(new FormData(form).entries());
  const box = $(`[data-status="${card}"]`);
  box.hidden = false; box.className = "status"; box.dataset.busy = "1"; box.textContent = "Connecting and checking…";
  let body;
  if (card === "v2-services") body = { geo: f.geo, carrier: f.carrier };
  else {
    body = { host: f.host, port: Number(f.port) || 5432, database: f.database, user: f.user, password: f.password, sslMode: f.sslMode, schema: f.schema || "" };
    if (card === "v1-keycloak") body.realm = f.realm;
    if (card === "v2") body = { ...body, schemas: Object.fromEntries(["identity", "orders", "payments", "catalog", "seller", "offers"].map((s) => [s, f["schema_" + s] || s])) };
  }
  try {
    await api("POST", `/api/cards/${card}`, body);
    const pw = form.querySelector('[name="password"]'); if (pw && S.env !== "local") pw.value = "";
  } catch (e) { box.className = "status bad"; box.textContent = e.message; }
  delete box.dataset.busy;
  await refresh();
}

// ---- a migration step (users, orders, reviews) ---------------------------------------------------------------------

const STEP_TEXT = {
  accounts: { title: "Sellers", lead: "Each approved v1 seller with a Stripe account becomes a v2 business with its owner and that account. The others are listed as skipped.", noun: "sellers" },
  users: { title: "Users", lead: "Every v1 account with its password (people sign in the next day with the same email and password), social logins, roles and addresses. Each address is checked with Google; a confirmed one is stored in Google's form.", noun: "users" },
  orders: { title: "Orders, payments and refunds", lead: "Paid orders of the customers just imported, with their shipments, items, the payment that paid them and any refunds. Totals are checked to the cent.", noun: "orders" },
  coupons: { title: "Coupons", lead: "Every v1 coupon and each time it was used, linked to the order, so every discount can be traced. Migrate Orders first. Undo this step before undoing Orders.", noun: "coupons" },
  reviews: { title: "Reviews", lead: "Reviews move onto the products the seller re-uploaded. Match each reviewed v1 product to its v2 product first; reviews of products not re-uploaded yet wait for a later run.", noun: "reviews" },
};

function stepPanel(step) {
  const st = S.steps[step] || {};
  const p = st.preview;
  const v = st.verification;
  const busy = S.running && S.running.startsWith(step + ":");
  const moving = p ? p.rows.filter((r) => r.outcome === "moves" || r.outcome === "note").length : 0;
  let out = `<div class="row">
      <button data-act="preview" data-step="${step}" ${S.running ? "disabled" : ""}>${p ? "Preview again" : "Preview"}</button>
      ${p ? `<button data-sql="${step}">View the SQL</button>` : ""}
      <button class="primary" data-act="apply" data-step="${step}" ${!p || S.running || moving === 0 ? "disabled" : ""}>Migrate ${moving} ${STEP_TEXT[step].noun} to ${ENV_NAMES[S.env]}</button>
      ${st.appliedAt ? `<button data-act="verify" data-step="${step}" ${S.running ? "disabled" : ""}>Verify again</button>` : ""}
      <span style="flex:1"></span>
      <button class="danger" data-act="undo" data-step="${step}" ${S.running ? "disabled" : ""}>Undo this step</button>
    </div>`;
  if (busy) out += `<div class="status">Working on it… (see Activity below)</div>`;
  if (st.error) out += `<div class="status bad">${esc(st.error)}</div>`;
  if (st.message) out += `<div class="status">${esc(st.message)}</div>`;
  if (v) {
    out += `<div class="status ${v.problems && v.problems.length ? "bad" : "ok"}">${v.problems && v.problems.length ? `Verify found ${v.problems.length} problem(s):<ul class="problems">${v.problems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `✓ Migrated and verified: what is in v2 matches v1.`}</div>`;
    out += `<div class="stats">${(v.summary || []).map(stat).join("")}</div>`;
  }
  if (!p) return out + (busy ? "" : `<div class="empty" style="margin-top:16px">Preview first: nothing is written until you migrate.</div>`);
  const f = filters[step] || "all";
  const counts = { all: p.rows.length, moves: p.rows.filter((r) => r.outcome === "moves").length, note: p.rows.filter((r) => r.outcome === "note").length,
    skipped: p.rows.filter((r) => r.outcome === "skipped").length, waits: p.rows.filter((r) => r.outcome === "waits").length };
  const rows = p.rows.filter((r) => f === "all" || r.outcome === f);
  out += `<h3 style="margin-top:20px">Preview${st.previewedAt ? ` <span class="muted" style="font-weight:400">(${new Date(st.previewedAt).toLocaleTimeString()})</span>` : ""}</h3>
    <div class="stats">${(p.summary || []).map(stat).join("")}</div>
    ${p.notes && p.notes.length ? `<ul class="notes">${p.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
    <div class="filters">${[["all", "All"], ["moves", "Will move"], ["note", "Move, read first"], ["skipped", "Skipped"], ["waits", "Waiting"]].filter(([k]) => k === "all" || counts[k]).map(([k, l]) => `<button data-filter="${step}:${k}" class="${f === k ? "on" : ""}">${l} (${counts[k]})</button>`).join("")}</div>
    <div class="tablewrap"><table><thead><tr><th>Result</th>${p.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>
    ${rows.map((r) => `<tr><td>${outcomeChip(r.outcome)}</td>${r.cells.map((c, i) => `<td>${esc(c)}${i === 0 && r.reason ? `<div class="reason">${esc(r.reason)}</div>` : ""}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${p.columns.length + 1}" class="muted">Nothing here.</td></tr>`}
    </tbody></table></div>`;
  return out;
}

function stat(s) { return `<div class="stat ${s.tone || ""}"><div class="v">${esc(s.value)}</div><div class="l">${esc(s.label)}</div></div>`; }
function outcomeChip(o) { return { moves: `<span class="chip ok">moves</span>`, note: `<span class="chip warn">moves · read</span>`, skipped: `<span class="chip bad">skipped</span>`, waits: `<span class="chip">waits</span>` }[o] || esc(o); }

function stepSig(step) { const st = S.steps[step] || {}; return JSON.stringify([st.previewedAt, st.appliedAt, st.verification, st.error, st.message, S.running, filters[step], S.env]); }

function renderStep(step, prev, next, nextLabel) {
  $("#screen").innerHTML = `<h2>${STEP_TEXT[step].title}</h2><p class="lead">${STEP_TEXT[step].lead}</p>
    ${step === "reviews" ? `<div class="card" id="matching"><header><h3>Match products</h3><span class="chip" id="matchChip"></span></header><div id="matchBody" class="muted">Loading…</div></div><h3 style="margin-top:24px">Migrate the reviews</h3>` : ""}
    ${step === "orders" && !(S.sellers > 0) ? `<div class="status warn">Match the v1 stores to v2 sellers first (Sellers).</div>` : ""}
    ${step === "orders" ? `<div class="card" style="margin-bottom:24px"><header><h3>First: load your Stripe export</h3></header>
      <p class="what">In the Stripe dashboard open Payments, press Export, choose all time and all columns, then pick the file here. Its amounts are what gets recorded, and orders cannot be migrated until every successful payment is accounted for. Check the file before you preview. It stays on this computer.</p>
      <input type="file" id="stripeFile" accept=".csv,text/csv"><div id="stripeBody"></div></div>` : ""}<div id="panel">${stepPanel(step)}</div>${nextBar(prev, next, nextLabel, true)}`;
  sigs[step] = stepSig(step);
  if (step === "reviews") loadProducts();
}

function updateStep(step) {
  const sig = stepSig(step);
  if (sigs[step] === sig) return;
  sigs[step] = sig;
  const panel = $("#panel");
  if (panel) panel.innerHTML = stepPanel(step);
}

// ---- 2. dry run ----------------------------------------------------------------------------------------------------

let dry = null, dryBusy = false, dryError = "";
const dryRec = {};
const show = (v) => v === null || v === undefined ? `<span class="muted">empty</span>` : esc(typeof v === "object" ? JSON.stringify(v) : v);

function renderDryRun() {
  $("#screen").innerHTML = `<h2>Dry run: see it before you accept</h2>
    <p class="lead">Every step runs against your v2 database inside one transaction, the result is read back next to your v1 rows, and everything is rolled back. <strong>Nothing is saved.</strong></p>
    <div class="row"><button class="primary" id="runDry">Run the dry run</button></div><div id="dryBody"></div>${nextBar("connect", "users", "Next: Users", true)}`;
  drawDry();
}

async function runDry() {
  dryBusy = true; dryError = ""; dry = null; drawDry();
  try { dry = await api("POST", "/api/dry-run"); } catch (e) { dryError = e.message; }
  dryBusy = false; renderShell(); drawDry();
}

function drawDry() {
  const body = $("#dryBody");
  if (!body) return;
  if (dryBusy) { body.innerHTML = `<div class="status">Running every step… nothing is being saved.</div>`; return; }
  if (dryError) { body.innerHTML = `<div class="status bad">${esc(dryError)}</div>`; return; }
  if (!dry) { body.innerHTML = `<div class="empty">Not run yet.</div>`; return; }
  const steps = dry.steps.map((s) => `<div class="status ${s.error ? "bad" : "ok"}"><strong>${esc(s.name)}</strong>: ${s.error ? "would fail: " + esc(s.error) : "would run cleanly"}
    <div class="stats">${(s.summary || []).map(stat).join("")}</div>${(s.skipped || []).length ? `<details><summary>${s.skipped.length} to read</summary><ul class="problems">${s.skipped.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}</div>`).join("");
  const tables = dry.tables.map((t, i) => {
    const samples = t.samples || [];
    const n = Math.min(dryRec[i] || 0, Math.max(samples.length - 1, 0));
    const r = samples[n];
    return `<details class="card" ${t.added ? "open" : ""}><summary><strong>${esc(t.source || "built by the migration")} → ${esc(t.table)}</strong> · ${t.source ? `${t.sourceRows} in v1, ` : ""}${t.added} would be added</summary>
      ${samples.length ? `<div class="filters">${samples.map((_, k) => `<button data-rec="${i}:${k}" class="${k === n ? "on" : ""}">Record ${k + 1}</button>`).join("")}</div>` : ""}
      <div class="tablewrap"><table><thead><tr><th>v2 column</th><th>Comes from</th>${r ? "<th>v1 value</th><th>v2 value</th>" : ""}<th>Rows with a value</th></tr></thead><tbody>
      ${t.columns.map((c) => `<tr><td><code>${esc(c.name)}</code></td><td>${(c.from || []).map((f) => `<code>${esc(f)}</code>`).join(", ")}${c.note ? `<div class="reason">${esc(c.note)}</div>` : ""}</td>
        ${r ? `<td>${(c.from || []).map((f) => show(r.v1 ? r.v1[f] : null)).join("<br>")}</td><td>${show(r.v2[c.name])}</td>` : ""}<td>${t.added && c.filled >= 0 ? c.filled : ""}</td></tr>`).join("")}
      </tbody></table></div>${(t.notCarried || []).length ? `<p class="hint">v1 columns not carried over: ${t.notCarried.map((c) => `<code>${esc(c)}</code>`).join(", ")}</p>` : ""}</details>`;
  }).join("");
  const v1 = `<h3 style="margin-top:20px">Every v1 table</h3><div class="tablewrap"><table><thead><tr><th>v1 table</th><th>Rows</th><th>What happens</th></tr></thead><tbody>
    ${dry.v1Tables.map((t) => `<tr><td><code>${esc(t.table)}</code></td><td>${t.rows}</td><td>${t.rows && t.what.startsWith("NOT ") ? `<span class="chip warn">${esc(t.what)}</span>` : esc(t.what)}</td></tr>`).join("")}</tbody></table></div>`;
  body.innerHTML = steps + `<h3 style="margin-top:20px">Schema by schema</h3>` + tables + v1;
}

document.addEventListener("change", async (e) => {
  if (e.target.id !== "stripeFile" || !e.target.files.length) return;
  const body = $("#stripeBody");
  body.innerHTML = `<div class="status">Checking…</div>`;
  try {
    const r = await api("POST", "/api/stripe-check", { csv: await e.target.files[0].text() });
    body.innerHTML = `<div class="stats">${[["Paid in Stripe", `${r.stripe} (${r.payments} payments)`], ["Moving to v2", r.moving], ["Not accounted for", r.missing]].map(([l, v]) => stat({ label: l, value: v })).join("")}</div>
      <div class="tablewrap"><table><thead><tr><th>Stripe payment</th><th>Date</th><th>Amount</th><th>v1 order</th><th>What happens</th></tr></thead><tbody>
      ${(r.lines || []).map((l) => `<tr><td><code>${esc(l.stripe)}</code></td><td>${esc(l.created)}</td><td>${esc(l.amount)}</td><td>${esc(l.order)}</td><td>${l.what === "moves" ? "moves" : `<span class="chip warn">${esc(l.what)}</span>`}</td></tr>`).join("")}</tbody></table></div>
      ${(r.notInStripe || []).length ? `<p class="hint">Orders that move but have no payment in this export: ${r.notInStripe.map(esc).join(", ")}</p>` : ""}`;
  } catch (err) { body.innerHTML = `<div class="status bad">${esc(err.message)}</div>`; }
  e.target.value = "";
});

// ---- 3. sellers ----------------------------------------------------------------------------------------------------

let sellersView = null;

async function renderSellers() {
  delete sigs.accounts;
  $("#screen").innerHTML = `<h2>Move your sellers</h2><p class="lead">${STEP_TEXT.accounts.lead} Run <strong>Users</strong> first: a seller needs its owner's account.</p>
    <div id="panel">${stepPanel("accounts")}</div>
    <h3 style="margin-top:28px">Which store each order belongs to</h3>
    <p class="lead">Filled in for you when the sellers move. Check it, and choose the v2 pickup point for pickup orders.</p>
    <div id="sellersBody" class="empty">Loading the v1 stores…</div>${nextBar("users", "orders", "Next: Orders", (S.sellers || 0) > 0)}`;
  sigs.accounts = stepSig("accounts");
  loadSellerMatch();
}

async function loadSellerMatch() {
  try { sellersView = await api("GET", "/api/sellers"); drawSellers(); }
  catch (e) { $("#sellersBody").className = "status bad"; $("#sellersBody").textContent = e.message; }
}

function drawSellers() {
  const sv = sellersView;
  const saved = sv.saved || {};
  const body = $("#sellersBody");
  body.className = "";
  if (!sv.suggestions || !sv.suggestions.length) { body.className = "empty"; body.textContent = "v1 has no orders, so there is no store to match."; return; }
  body.innerHTML = `<div class="tablewrap"><table><thead><tr><th>v1 store</th><th>v2 seller</th><th>Kind</th><th>Pickup point for its pickup orders</th></tr></thead><tbody>
    ${sv.suggestions.map((s) => {
      const cur = saved[s.storeId] || s.seller || {};
      const orgs = s.orgs || [];
      const pts = s.points || [];
      return `<tr data-store="${esc(s.storeId)}">
        <td><strong>${esc(s.house ? "AfroTransact (house store)" : s.storeName || "Unnamed store")}</strong><div class="reason">${s.shipments} shipments</div></td>
        <td><select data-k="orgId"><option value="">Not migrated</option>${orgs.map((o) => `<option value="${esc(o.id)}" ${o.id === cur.orgId ? "selected" : ""}>${esc(o.name)}</option>`).join("")}${cur.orgId && !orgs.some((o) => o.id === cur.orgId) ? `<option value="${esc(cur.orgId)}" selected>${esc(cur.name || cur.orgId)}</option>` : ""}</select></td>
        <td><select data-k="fulfilment"><option value="SELLER_FULFILLED" ${cur.fulfilment !== "RETAIL_1P" ? "selected" : ""}>Seller ships</option><option value="RETAIL_1P" ${cur.fulfilment === "RETAIL_1P" ? "selected" : ""}>AfroTransact's own stock</option></select></td>
        <td><select data-k="pickupLocationId"><option value="">None (its pickup orders wait)</option>${pts.map((p) => `<option value="${esc(p.id)}" ${p.id === cur.pickupLocationId ? "selected" : ""}>${esc(p.name)}${p.address && p.address.line1 ? ", " + esc(p.address.line1) + ", " + esc(p.address.city) : ""}</option>`).join("")}</select>
          ${s.v1Pickup ? `<div class="reason">v1: ${esc(s.v1Pickup)}</div>` : ""}${s.pickupWarning ? `<div class="reason" style="color:var(--warn)">${esc(s.pickupWarning)}</div>` : ""}</td></tr>`;
    }).join("")}</tbody></table></div>
    <div class="row"><button class="primary" id="saveSellers">Save the matching</button><span class="chip ${(S.sellers || 0) > 0 ? "ok" : ""}">${(S.sellers || 0) > 0 ? `saved: ${S.sellers} stores` : "not saved yet"}</span></div>`;
}

async function saveSellers() {
  const m = {};
  for (const tr of document.querySelectorAll("#sellersBody tr[data-store]")) {
    const get = (k) => tr.querySelector(`[data-k="${k}"]`).value;
    const org = get("orgId");
    if (!org) continue;
    const sel = tr.querySelector('[data-k="orgId"]');
    m[tr.dataset.store] = { orgId: org, name: sel.options[sel.selectedIndex].text, fulfilment: get("fulfilment"), pickupLocationId: get("pickupLocationId") };
  }
  try { await api("PUT", "/api/sellers", m); await refresh(); sellersView.saved = m; drawSellers(); const nb = $('.next [data-go="orders"]'); if (nb) nb.disabled = Object.keys(m).length === 0; }
  catch (e) { alertBox($("#sellersBody"), e.message); }
}

// ---- 5. reviews: product matching ----------------------------------------------------------------------------------

let productsView = null;

async function loadProducts() {
  try { productsView = await api("GET", "/api/products"); drawProducts(); }
  catch (e) { $("#matchBody").className = "status bad"; $("#matchBody").textContent = e.message; }
}

function drawProducts() {
  const pv = productsView;
  const entries = Object.entries(pv.map || {});
  const matched = entries.filter(([, m]) => m.productId).length;
  $("#matchChip").className = "chip " + (matched === entries.length && entries.length ? "ok" : "warn");
  $("#matchChip").textContent = `${matched} of ${entries.length} matched`;
  const body = $("#matchBody");
  body.className = "";
  if (!entries.length) { body.className = "empty"; body.textContent = "v1 has no reviews."; return; }
  body.innerHTML = `<div class="tablewrap"><table><thead><tr><th>Reviewed v1 product</th><th>v2 product</th><th>How</th></tr></thead><tbody>
    ${entries.map(([id, m]) => {
      const choices = (pv.choices || {})[m.orgId] || [];
      return `<tr data-product="${esc(id)}"><td><strong>${esc(m.v1Title || "Unnamed product")}</strong></td>
        <td>${m.orgId ? `<select><option value="">Not re-uploaded yet (reviews wait)</option>${choices.map((c) => `<option value="${esc(c.productId)}" ${c.productId === m.productId ? "selected" : ""}>${esc(c.title)} (${esc(c.atin)})</option>`).join("")}</select>` : `<span class="muted">Its store is not matched to a v2 seller</span>`}</td>
        <td><span class="chip ${m.productId ? "ok" : "warn"}">${esc(m.match || "none")}</span></td></tr>`;
    }).join("")}</tbody></table></div>
    <div class="row"><button class="primary" id="saveProducts">Save the matching</button><span class="muted">Then preview the reviews below.</span></div>`;
}

async function saveProducts() {
  const m = {};
  for (const tr of document.querySelectorAll("#matchBody tr[data-product]")) {
    const cur = productsView.map[tr.dataset.product];
    const sel = tr.querySelector("select");
    m[tr.dataset.product] = { ...cur, productId: sel ? sel.value : "", match: sel && sel.value ? (sel.value === cur.productId ? cur.match : "by hand") : "none" };
  }
  try { await api("PUT", "/api/products", m); await loadProducts(); }
  catch (e) { alertBox($("#matchBody"), e.message); }
}

// ---- 6. done -------------------------------------------------------------------------------------------------------

function renderDone() {
  const line = (step, label) => {
    const v = (S.steps[step] || {}).verification;
    return `<tr><td>${label}</td><td>${v ? (v.problems && v.problems.length ? `<span class="chip bad">${v.problems.length} problems</span>` : `<span class="chip ok">verified</span>`) : `<span class="chip">not migrated</span>`}</td><td>${v ? (v.summary || []).map((s) => `${esc(s.label)}: ${esc(s.value)}`).join(" · ") : ""}</td></tr>`;
  };
  $("#screen").innerHTML = `<h2>Done</h2><p class="lead">Where each step stands. The reports and the exact SQL that ran are kept in <code>${esc(S.folder || "")}</code> (no passwords). Stop the console in the terminal (Ctrl+C) and every connection detail is forgotten.</p>
    <div class="tablewrap"><table><thead><tr><th>Step</th><th>Result</th><th>Read back from v2</th></tr></thead><tbody>${line("users", "Users")}${line("accounts", "Sellers")}${line("orders", "Orders, payments, refunds")}${line("coupons", "Coupons")}${line("reviews", "Reviews")}</tbody></table></div>
    <h3 style="margin-top:20px">Files</h3><div class="row">${(S.files || []).map((f) => `<button data-file="${esc(f)}">${esc(f)}</button>`).join("") || `<span class="muted">Nothing yet.</span>`}</div>
    ${nextBar("reviews", null)}`;
}

// ---- dialogs, events, polling --------------------------------------------------------------------------------------

function alertBox(el, msg) { const d = document.createElement("div"); d.className = "status bad"; d.textContent = msg; el.appendChild(d); }

function confirmTyped(title, text, word, okLabel) {
  return new Promise((resolve) => {
    const dlg = $("#confirm");
    $("#confirmTitle").textContent = title;
    $("#confirmText").textContent = text;
    $("#confirmWord").textContent = word;
    const input = $("#confirmInput");
    const ok = $("#confirmOk");
    input.value = ""; ok.textContent = okLabel; ok.disabled = true;
    input.oninput = () => { ok.disabled = input.value.trim() !== word; };
    $("#confirmCancel").onclick = () => { dlg.close(); resolve(null); };
    $("#confirmForm").onsubmit = (e) => { e.preventDefault(); if (input.value.trim() === word) { dlg.close(); resolve(word); } };
    dlg.showModal();
    input.focus();
  });
}

async function act(step, action) {
  let confirm = "";
  const env = S.env;
  if (action === "apply") {
    const p = S.steps[step].preview;
    const n = p.rows.filter((r) => r.outcome === "moves" || r.outcome === "note").length;
    confirm = await confirmTyped(`Migrate ${n} ${STEP_TEXT[step].noun} to ${ENV_NAMES[env]}?`, "This writes to v2, in one transaction per database, then reads everything back to verify it. Running it again later changes nothing that has already moved.", env, "Migrate");
    if (!confirm) return;
  }
  if (action === "undo") {
    confirm = await confirmTyped(`Undo ${STEP_TEXT[step].title} in ${ENV_NAMES[env]}?`, "This removes from v2 everything this step wrote (by v1 ids). Anything that existed in v2 before stays.", "undo " + env, "Undo");
    if (!confirm) return;
  }
  try { await api("POST", `/api/steps/${step}/${action}`, { confirm }); }
  catch (e) { alertBox($("#panel"), e.message); }
  await refresh();
}

async function showFile(name, title) {
  try {
    const res = await fetch(`/api/files/${encodeURIComponent(name)}`, { headers: { "X-Token": TOKEN } });
    if (!res.ok) throw new Error("not found");
    $("#sqlText").textContent = await res.text();
    $("#sqlTitle").textContent = title || name;
    $("#sqlPath").textContent = (S.folder || "") + "/" + name;
    $("#sqlview").showModal();
  } catch { /* ignore */ }
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("button");
  if (!t) return;
  if (t.dataset.go) { e.preventDefault(); go(t.dataset.go); }
  else if (t.dataset.drop) { e.preventDefault(); api("DELETE", `/api/cards/${t.dataset.drop}`).then(refresh); }
  else if (t.dataset.act) act(t.dataset.step, t.dataset.act);
  else if (t.dataset.filter) { const [s, f] = t.dataset.filter.split(":"); filters[s] = f; updateStep(s); }
  else if (t.dataset.sql) showFile(`${t.dataset.sql}.sql`, `The SQL for ${STEP_TEXT[t.dataset.sql].title}`);
  else if (t.dataset.file) showFile(t.dataset.file);
  else if (t.id === "runDry") runDry();
  else if (t.dataset.rec) { const [i, n] = t.dataset.rec.split(":").map(Number); dryRec[i] = n; drawDry(); }
  else if (t.id === "saveSellers") saveSellers();
  else if (t.id === "saveProducts") saveProducts();
  else if (t.id === "sqlClose") $("#sqlview").close();
});
document.addEventListener("submit", (e) => { const f = e.target.closest("form[data-card]"); if (f) { e.preventDefault(); submitCard(f); } });
$("#env").addEventListener("change", async (e) => {
  try { await api("POST", "/api/environment", { env: e.target.value }); } catch (err) { /* shown by state */ }
  screen = "connect"; await refresh(); renderScreen();
});

function renderScreen() {
  ({ connect: renderConnect, dryrun: renderDryRun, users: () => renderStep("users", "dryrun", "sellers", "Next: Sellers"), sellers: renderSellers,
    orders: () => renderStep("orders", "sellers", "coupons", "Next: Coupons"), coupons: () => renderStep("coupons", "orders", "reviews", "Next: Reviews"), reviews: () => renderStep("reviews", "coupons", "done", "Next: Done"), done: renderDone })[screen]();
}

async function refresh() {
  try { S = await api("GET", "/api/state"); } catch (e) { $("#screen").innerHTML = `<div class="status bad">${esc(e.message)}</div>`; return; }
  renderShell();
  if (screen === "connect") updateConnect();
  else if (["users", "orders", "coupons", "reviews"].includes(screen)) updateStep(screen);
  else if (screen === "sellers") {
    const next = $('.next [data-go="orders"]');
    if (next) next.disabled = !(S.sellers > 0);
    const before = sigs.accounts;
    updateStep("accounts");
    if (before !== sigs.accounts && (S.steps.accounts || {}).appliedAt && !S.running) loadSellerMatch();
  }
}

(async () => { await refresh(); renderScreen(); setInterval(refresh, 1500); })();
