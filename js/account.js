import { db } from "./db.js";
import { $, esc, labels, reqLabels, RESIDENCE, MOVE_IN, PROVIDER_KIND, AMENITIES, SETTING_LABELS, isTest, fmtDate, photoUrl, normPhone } from "./util.js";
import { state, rerender, refreshApp } from "./state.js";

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
    <label>الاسم الكامل<input id="pfName" value="${esc(p.full_name || "")}" required></label>
    <div class="cols">
      <label>رقم الهاتف<input id="pfPhone" value="${esc(p.phone || "")}" inputmode="tel" required></label>
      <label>رقم واتساب (لو مختلف)<input id="pfWa" value="${esc(p.whatsapp || "")}" inputmode="tel"></label>
    </div>
    ${isProv
      ? `<label>نوع مقدم السكن
          <select id="pfKind">${Object.entries(PROVIDER_KIND).map(([k, v]) => `<option value="${k}" ${p.provider_kind === k ? "selected" : ""}>${v}</option>`).join("")}</select>
        </label>`
      : `<div class="cols">
          <label>الكلية / الجامعة<input id="pfCollege" value="${esc(p.college || "")}" required></label>
          <label>الفرقة الدراسية<input id="pfYear" value="${esc(p.year_level || "")}" required></label>
        </div>`}
    <button type="submit" class="full">حفظ البيانات</button>
    <p class="msg" id="pfMsg"></p>`;
  $("profileForm").onsubmit = async (e) => {
    e.preventDefault();
    const patch = { full_name: $("pfName").value.trim(), phone: $("pfPhone").value.trim(), whatsapp: ($("pfWa").value.trim() || null) };
    if (isProv) patch.provider_kind = $("pfKind").value;
    else { patch.college = $("pfCollege").value.trim(); patch.year_level = $("pfYear").value.trim(); }
    const { error } = await db.from("profiles").update(patch).eq("id", state.user.id);
    if (error) { $("pfMsg").textContent = "تعذر الحفظ: " + error.message; return; }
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
        <b>${esc(titles[r.listing_id] || "إعلان غير متاح")}</b>
        <span class="tag ${r.status}">${reqLabels[r.status] || r.status}</span>
        <div class="date">${fmtDate(r.created_at)}</div>
        ${r.beds_requested ? `<div class="details">أسرة مطلوبة: ${esc(r.beds_requested)}</div>` : ""}
        ${r.move_in ? `<div class="details">موعد الانتقال: ${esc(MOVE_IN[r.move_in] || r.move_in)}</div>` : ""}
        ${contacts[r.listing_id] ? `<div class="contact-actions">
            ${contacts[r.listing_id].phone ? `<a class="btn wa" href="tel:+${normPhone(contacts[r.listing_id].phone)}">اتصال</a>` : ""}
            ${contacts[r.listing_id].whatsapp || contacts[r.listing_id].phone ? `<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${normPhone(contacts[r.listing_id].whatsapp || contacts[r.listing_id].phone)}">واتساب</a>` : ""}
          </div>` : ""}
        <div class="actions"><button class="ghost" data-open2="${r.listing_id}">فتح الإعلان</button></div>
      </div>`).join("")
    : `<div class="empty">ما بعتّش طلبات اهتمام لحد الآن.</div>`;
  document.querySelectorAll("[data-open2]").forEach((b) => (b.onclick = () => { state.listingId = b.dataset.open2; state.view = "listing"; rerender(); }));
}
