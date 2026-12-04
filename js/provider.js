import { T } from "./texts.js?v=41";
import { db } from "./db.js";
import { $, esc, labels, reqLabels, RESIDENCE, MOVE_IN, PROVIDER_KIND, AMENITIES, SETTING_LABELS, isTest, fmtDate, photoUrl, normPhone } from "./util.js";
import { state, rerender, refreshApp } from "./state.js";
import { card, toast, confirmDialog } from "./ui.js?v=41";

export async function loadMine() {
  const { data } = await db.from("listings").select("*").eq("owner_id", state.user.id).order("featured", { ascending: false }).order("created_at", { ascending: false });
  $("mine").innerHTML = (data || []).length
    ? data.map((l) => card(l, { status: true, owner: true })).join("")
    : `<div class="empty">${T.js.provider_01}</div>`;
  document.querySelectorAll("[data-pause]").forEach((b) => (b.onclick = () => ownerSetStatus(b.dataset.pause, "paused")));
  document.querySelectorAll("[data-resume]").forEach((b) => (b.onclick = () => ownerSetStatus(b.dataset.resume, "pending")));
  document.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => ownerDelete(b.dataset.del)));
  const ids = (data || []).map((l) => l.id);
  if (!ids.length) { $("incoming").innerHTML = `<div class="empty">${T.js.provider_02}</div>`; return; }
  const { data: reqs } = await db.from("interest_requests").select("*").in("listing_id", ids).order("created_at", { ascending: false });
  const titles = Object.fromEntries((data || []).map((l) => [l.id, l.title]));
  $("incoming").innerHTML = (reqs || []).length
    ? reqs.map((r) => `<div class="req">
        <b>${esc(titles[r.listing_id] || "")}</b>
        <span class="tag ${r.status}">${reqLabels[r.status] || r.status}</span>
        <div class="date">${fmtDate(r.created_at)}</div>
        ${r.beds_requested ? `<div class="details">${T.js.account_10} ${esc(r.beds_requested)}</div>` : ""}
        ${r.move_in ? `<div class="details">${T.js.account_11} ${esc(MOVE_IN[r.move_in] || r.move_in)}</div>` : ""}
        ${r.note ? `<div class="details">${esc(r.note)}</div>` : ""}
      </div>`).join("")
    : `<div class="empty">${T.js.provider_03}</div>`;
}

export async function ownerSetStatus(id, status) {
  const { error } = await db.from("listings").update({ status }).eq("id", id).eq("owner_id", state.user.id);
  if (error) { toast(T.js.admin_22 + error.message, "err"); return; }
  toast(T.js.toast_saved, "ok");
  loadMine();
}

export async function ownerDelete(id) {
  const ok = await confirmDialog({ title: T.js.ui_07, body: T.js.provider_04, yes: T.js.ui_yes, no: T.js.ui_no });
  if (!ok) return;
  await db.from("interest_requests").delete().eq("listing_id", id);
  await db.from("listing_contacts").delete().eq("listing_id", id);
  const { error } = await db.from("listings").delete().eq("id", id).eq("owner_id", state.user.id);
  if (error) { toast(T.js.provider_05 + error.message, "err"); return; }
  toast(T.js.toast_saved, "ok");
  loadMine();
}
