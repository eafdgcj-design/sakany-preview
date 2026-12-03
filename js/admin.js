import { T } from "./texts.js?v=40";
import { db } from "./db.js";
import { $, esc, labels, reqLabels, RESIDENCE, MOVE_IN, PROVIDER_KIND, AMENITIES, SETTING_LABELS, isTest, fmtDate, photoUrl, normPhone } from "./util.js";
import { state, rerender, refreshApp } from "./state.js";
import { card, toast } from "./ui.js?v=40";

export async function loadAdmin() {
  const { data: all } = await db.from("listings").select("status");
  const c = { pending: 0, approved: 0, rejected: 0, paused: 0 };
  (all || []).forEach((l) => (c[l.status] = (c[l.status] || 0) + 1));
  const { count: userCount } = await db.from("profiles").select("id", { count: "exact", head: true });
  const { count: reqCount } = await db.from("interest_requests").select("id", { count: "exact", head: true });
  const { count: accCount } = await db.from("interest_requests").select("id", { count: "exact", head: true }).eq("status", "accepted");
  $("stats").innerHTML =
    `<div class="stat"><b>${c.pending}</b><span>${T.js.admin_01}</span></div>` +
    `<div class="stat"><b>${c.approved}</b><span>${T.js.admin_02}</span></div>` +
    `<div class="stat"><b>${c.rejected + c.paused}</b><span>${T.js.admin_03}</span></div>` +
    `<div class="stat"><b>${userCount || 0}</b><span>${T.js.admin_04}</span></div>` +
    `<div class="stat"><b>${reqCount || 0}</b><span>${T.js.admin_05}</span></div>` +
    `<div class="stat"><b>${accCount || 0}</b><span>${T.js.admin_06}</span></div>`;
  const { data } = await db.from("listings").select("*").eq("status", "pending").order("created_at");
  $("pending").innerHTML = (data || []).length
    ? data.map((l) => card(l, { admin: true })).join("")
    : `<div class="empty">${T.js.admin_07}</div>`;
  const { data: appr } = await db.from("listings").select("*").eq("status", "approved").order("featured", { ascending: false }).order("featured_at", { ascending: false, nullsFirst: false }).order("created_at");
  $("adminAll").innerHTML = (appr || []).length ? appr.map((x) => card(x, { feature: true })).join("") : `<div class="empty">${T.featured.empty}</div>`;
  document.querySelectorAll("[data-feature]").forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    const { error } = await db.from("listings").update({ featured: b.dataset.on === "1" }).eq("id", b.dataset.feature);
    if (error) toast(T.js.admin_22 + error.message, "err");
    loadAdmin();
  }));
  document.querySelectorAll("[data-approve]").forEach((b) => (b.onclick = () => setStatus(b.dataset.approve, "approved")));
  document.querySelectorAll("[data-reject]").forEach((b) => (b.onclick = () => setStatus(b.dataset.reject, "rejected")));

  const { data: reqs } = await db.from("interest_requests").select("*").order("created_at", { ascending: false }).limit(50);
  const ids = [...new Set((reqs || []).map((r) => r.listing_id))];
  let titles = {};
  if (ids.length) {
    const { data: ls } = await db.from("listings").select("id,title").in("id", ids);
    titles = Object.fromEntries((ls || []).map((l) => [l.id, l.title]));
  }
  let people = {};
  const sids = [...new Set((reqs || []).map((r) => r.student_id))];
  if (sids.length) {
    const { data: ps } = await db.from("profiles").select("id,full_name,phone").in("id", sids);
    people = Object.fromEntries((ps || []).map((p) => [p.id, p]));
  }
  $("adminReqs").innerHTML = (reqs || []).length
    ? reqs.map((r) => `<div class="req">
        <b>${esc(titles[r.listing_id] || T.js.admin_08)}</b>
        <span class="tag ${r.status}">${reqLabels[r.status] || r.status}</span>
        <div class="date">${fmtDate(r.created_at)}</div>
        ${people[r.student_id] ? `<div class="who">${esc(people[r.student_id].full_name || "")}${people[r.student_id].phone ? " · " + esc(people[r.student_id].phone) : ""}</div>` : ""}
        ${r.beds_requested ? `<div class="details">${T.js.account_10} ${esc(r.beds_requested)}</div>` : ""}
        ${r.move_in ? `<div class="details">${T.js.account_11} ${esc(MOVE_IN[r.move_in] || r.move_in)}</div>` : ""}
        ${r.note ? `<div class="details">${esc(r.note)}</div>` : ""}
        <div class="actions">
          <button class="approve" data-accept="${r.id}">${T.js.admin_09}</button>
          <button class="reject" data-decline="${r.id}">${T.js.admin_10}</button>
        </div>
      </div>`).join("")
    : `<div class="empty">${T.js.admin_11}</div>`;
  document.querySelectorAll("[data-accept]").forEach((b) => (b.onclick = () => decideRequest(b.dataset.accept, "accepted")));
  document.querySelectorAll("[data-decline]").forEach((b) => (b.onclick = () => decideRequest(b.dataset.decline, "declined")));
  loadUsers();
  loadSettings();
}

export async function loadUsers() {
  const { data } = await db.from("profiles").select("*").order("created_at", { ascending: false }).limit(100);
  $("users").innerHTML = (data || []).length
    ? data.map((p) => `<div class="req">
        <b>${esc(p.full_name || T.js.admin_12)}</b>
        <span class="tag ${p.is_active === false ? "rejected" : "approved"}">${p.is_active === false ? T.js.admin_13 : T.js.admin_14}</span>
        ${p.role === "admin" ? `<span class="tag">${T.js.admin_15}</span>` : ""}
        <span class="tag type">${p.account_type === "provider" ? T.js.admin_16 : T.js.admin_17}</span>
        <div class="date">${esc(p.phone || T.js.admin_18)}${p.provider_kind ? " · " + esc(PROVIDER_KIND[p.provider_kind] || p.provider_kind) : ""}${p.college ? " · " + esc(p.college) + " / " + esc(p.year_level || "") : ""}</div>
        ${p.id !== state.user.id ? `<div class="actions"><button class="${p.is_active === false ? "approve" : "reject"}" data-toggle-user="${p.id}" data-active="${p.is_active === false ? "1" : "0"}">${p.is_active === false ? T.js.admin_19 : T.js.admin_20}</button></div>` : ""}
      </div>`).join("")
    : `<div class="empty">${T.js.admin_21}</div>`;
  document.querySelectorAll("[data-toggle-user]").forEach((b) => (b.onclick = async () => {
    const { error } = await db.from("profiles").update({ is_active: b.dataset.active === "1" }).eq("id", b.dataset.toggleUser);
    if (error) toast(T.js.admin_22 + error.message, "err");
    loadUsers();
  }));
}

export async function loadSettings() {
  const { data } = await db.from("platform_settings").select("key,value").order("key");
  $("settingsForm").innerHTML =
    (data || []).map((s) => `<label>${esc(SETTING_LABELS[s.key] || s.key)}
      <input data-set="${esc(s.key)}" value="${esc(s.value)}">
    </label>`).join("") +
    `<button type="submit" class="full">${T.js.admin_23}</button>
     <p class="msg" id="setMsg"></p>`;
  $("settingsForm").onsubmit = async (e) => {
    e.preventDefault();
    const rows = Array.from(document.querySelectorAll("[data-set]")).map((i) => ({ key: i.dataset.set, value: i.value.trim() }));
    const { error } = await db.from("platform_settings").upsert(rows, { onConflict: "key" });
    $("setMsg").textContent = error ? T.js.account_08 + error.message : T.js.admin_24;
    $("setMsg").className = error ? "msg err" : "msg ok";
    if (!error) toast(T.js.admin_24, "ok");
  };
}

export async function decideRequest(id, status) {
  const { error } = await db.from("interest_requests").update({ status, decided_at: new Date().toISOString(), decided_by: state.user.id }).eq("id", id);
  if (error) toast(T.js.admin_22 + error.message, "err");
  loadAdmin();
}

export async function setStatus(id, status) {
  const { error } = await db.from("listings").update({ status }).eq("id", id);
  if (error) toast(T.js.admin_22 + error.message, "err");
  loadAdmin();
}
