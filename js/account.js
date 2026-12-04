import { T } from "./texts.js?v=41";
import { db } from "./db.js";
import { $, esc, labels, reqLabels, RESIDENCE, MOVE_IN, PROVIDER_KIND, AMENITIES, SETTING_LABELS, isTest, fmtDate, photoUrl, normPhone } from "./util.js";
import { state, rerender, refreshApp } from "./state.js";
import { toast } from "./ui.js?v=41";

export function profileComplete() {
  const p = state.profile;
  if (!p) return false;
  if (p.account_type === "provider") return !!(p.full_name && p.phone && p.provider_kind);
  return !!(p.full_name && p.phone && p.college && p.year_level);
}

export async function loadProfileForm() {
  const p = state.profile || {};
  const isProv = p.account_type === "provider";
  $("profileForm").innerHTML = `
    <label>${T.js.account_01}<input id="pfName" value="${esc(p.full_name || "")}" required></label>
    <div class="cols">
      <label>${T.js.account_02}<input id="pfPhone" value="${esc(p.phone || "")}" inputmode="tel" required></label>
      <label>${T.js.account_03}<input id="pfWa" value="${esc(p.whatsapp || "")}" inputmode="tel"></label>
    </div>
    ${isProv
      ? `<label>${T.js.account_04}
          <select id="pfKind">${Object.entries(PROVIDER_KIND).map(([k, v]) => `<option value="${k}" ${p.provider_kind === k ? "selected" : ""}>${v}</option>`).join("")}</select>
        </label>`
      : `<div class="cols">
          <label>${T.js.account_05}<input id="pfCollege" value="${esc(p.college || "")}" required></label>
          <label>${T.js.account_06}<input id="pfYear" value="${esc(p.year_level || "")}" required></label>
        </div>`}
    <button type="submit" class="full">${T.js.account_07}</button>
    <p class="msg" id="pfMsg"></p>`;
  $("profileForm").onsubmit = async (e) => {
    e.preventDefault();
    const patch = { full_name: $("pfName").value.trim(), phone: $("pfPhone").value.trim(), whatsapp: ($("pfWa").value.trim() || null) };
    if (isProv) patch.provider_kind = $("pfKind").value;
    else { patch.college = $("pfCollege").value.trim(); patch.year_level = $("pfYear").value.trim(); }
    const { error } = await db.from("profiles").update(patch).eq("id", state.user.id);
    if (error) { $("pfMsg").textContent = T.js.account_08 + error.message; $("pfMsg").className = "msg err"; return; }
    $("pfMsg").textContent = T.js.toast_saved; $("pfMsg").className = "msg ok";
    toast(T.js.toast_saved, "ok");
    await refreshApp();
  };
  if (isProv) { $("myReqsCard").hidden = true; }
  else { $("myReqsCard").hidden = false; loadMyRequests(); }
}

export async function loadMyRequests() {
  const box = $("myReqs");
  if (!box) return;
  const { data } = await db.from("interest_requests").select("*").eq("student_id", state.user.id).order("created_at", { ascending: false });
  const ids = [...new Set((data || []).map((r) => r.listing_id))];
  let titles = {};
  if (ids.length) {
    const { data: ls } = await db.from("listings").select("id,title").in("id", ids);
    titles = Object.fromEntries((ls || []).map((l) => [l.id, l.title]));
  }
  const contacts = {};
  for (const r of (data || [])) {
    if (r.status === "accepted") {
      const { data: c } = await db.rpc("get_listing_contact", { p_listing_id: r.listing_id });
      const row = Array.isArray(c) ? c[0] : c;
      if (row) contacts[r.listing_id] = row;
    }
  }
  box.innerHTML = (data || []).length
    ? data.map((r) => `<div class="req">
        <b>${esc(titles[r.listing_id] || T.js.account_09)}</b>
        <span class="tag ${r.status}">${reqLabels[r.status] || r.status}</span>
        <div class="date">${fmtDate(r.created_at)}</div>
        ${r.beds_requested ? `<div class="details">${T.js.account_10} ${esc(r.beds_requested)}</div>` : ""}
        ${r.move_in ? `<div class="details">${T.js.account_11} ${esc(MOVE_IN[r.move_in] || r.move_in)}</div>` : ""}
        ${contacts[r.listing_id] ? `<div class="contact-actions">
            ${contacts[r.listing_id].phone ? `<a class="btn wa" href="tel:+${normPhone(contacts[r.listing_id].phone)}">${T.js.account_12}</a>` : ""}
            ${contacts[r.listing_id].whatsapp || contacts[r.listing_id].phone ? `<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${normPhone(contacts[r.listing_id].whatsapp || contacts[r.listing_id].phone)}">${T.js.account_13}</a>` : ""}
          </div>` : ""}
        <div class="actions"><button class="ghost" data-open2="${r.listing_id}">${T.js.account_14}</button></div>
      </div>`).join("")
    : `<div class="empty">${T.js.account_15}</div>`;
  document.querySelectorAll("[data-open2]").forEach((b) => (b.onclick = () => { state.listingId = b.dataset.open2; state.view = "listing"; rerender(); }));
}
