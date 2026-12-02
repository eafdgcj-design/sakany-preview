import { db } from "./db.js";
import { $, esc, labels, reqLabels, RESIDENCE, MOVE_IN, PROVIDER_KIND, AMENITIES, SETTING_LABELS, isTest, fmtDate, photoUrl, normPhone } from "./util.js";
import { state, rerender, refreshApp } from "./state.js";
import { card, amenityGrid } from "./ui.js";

export async function loadHome() {
  const { data, error } = await db.from("listings").select("*").eq("status", "approved").order("created_at");
  if (error) { $("listings").innerHTML = `<div class="empty">تعذر تحميل السكن</div>`; return; }
  const area = $("fArea").value, type = $("fType").value, res = $("fRes").value, max = +$("fPrice").value || null;
  const shown = (data || []).filter((l) =>
    (!area || l.area === area) && (!type || l.type === type) && (!res || l.residence_type === res) && (!max || l.price_egp <= max));
  $("listings").innerHTML = shown.length
    ? shown.map((l) => card(l, { clickable: true })).join("")
    : `<div class="empty"><b>مفيش سكن مطابق للفلاتر دي دلوقتي</b><br>جرّب توسّع البحث (منطقة تانية أو سعر أعلى)، أو ارجع قريب — إعلانات جديدة بتتضاف باستمرار.</div>`;
  bindOpen();
}

export function bindOpen() {
  document.querySelectorAll("[data-open]").forEach((el) => (el.onclick = (e) => {
    if (e.target.closest("button")) return;
    state.listingId = el.dataset.open; state.view = "listing"; rerender();
  }));
}

export async function loadListing() {
  const box = $("listingDetail");
  box.innerHTML = `<div class="empty">جاري التحميل…</div>`;
  const { data: l, error } = await db.from("listings").select("*").eq("id", state.listingId).maybeSingle();
  if (error || !l) { box.innerHTML = `<div class="empty">الإعلان غير موجود أو غير متاح.</div>`; return; }
  state.listing = l;
  const u = state.user;
  const isStudent = u && state.profile?.account_type !== "provider";
  let mine = null, contact = null;
  if (u && isStudent) {
    const { data } = await db.from("interest_requests").select("*").eq("listing_id", l.id).eq("student_id", u.id).maybeSingle();
    mine = data;
    if (mine && mine.status === "accepted") {
      const { data: c } = await db.rpc("get_listing_contact", { p_listing_id: l.id });
      contact = Array.isArray(c) ? c[0] : c;
    }
  }
  const gallery = (l.photos && l.photos.length)
    ? `<div class="gallery">${l.photos.map((p) => `<img src="${photoUrl(p)}" alt="" loading="lazy">`).join("")}</div>`
    : `<div class="limg big"><span>لا توجد صور لهذا الإعلان</span></div>`;

  let interestHtml = "";
  if (!u) {
    interestHtml = `<p class="hint">سجّل الدخول بحساب طالب عشان تبعت طلب اهتمام.</p>
      <button class="full" data-view="auth">دخول / إنشاء حساب</button>`;
  } else if (!isStudent) {
    interestHtml = `<p class="hint">طلبات الاهتمام بتتبعت من حسابات الطلاب.</p>`;
  } else if (mine) {
    interestHtml = `<div class="mystate">تم إرسال طلب اهتمامك — الحالة: <b>${reqLabels[mine.status] || mine.status}</b></div>
      ${mine.beds_requested ? `<div class="hint">عدد الأسرة المطلوبة: ${esc(mine.beds_requested)}</div>` : ""}
      ${mine.move_in ? `<div class="hint">الموعد المتوقع للانتقال: ${esc(MOVE_IN[mine.move_in] || mine.move_in)}</div>` : ""}
      ${mine.note ? `<div class="hint">ملاحظتك: ${esc(mine.note)}</div>` : ""}
      ${contact ? `<div class="contactbox">
          <b>بيانات التواصل مع مقدم السكن</b>
          ${contact.contact_name ? `<div>${esc(contact.contact_name)}</div>` : ""}
          <div class="contact-actions">
            ${contact.phone ? `<a class="btn wa" href="tel:+${normPhone(contact.phone)}">اتصال</a>` : ""}
            ${contact.whatsapp || contact.phone ? `<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${normPhone(contact.whatsapp || contact.phone)}">واتساب</a>` : ""}
          </div></div>` : (mine.status === "accepted" ? `<div class="hint">الإدارة وافقت على طلبك، وبيانات التواصل هتظهر هنا قريباً.</div>` : "")}`;
  } else {
    const { data: cfg } = await db.from("platform_settings").select("value").eq("key", "max_interest_requests_per_student").maybeSingle();
    const limit = Math.max(1, parseInt(cfg?.value || "1", 10) || 1);
    const { count: openCount } = await db.from("interest_requests").select("id", { count: "exact", head: true }).eq("student_id", u.id).in("status", ["pending", "accepted"]);
    if ((openCount || 0) >= limit) {
      interestHtml = `<div class="notice">وصلت للحد الأقصى من طلبات الاهتمام (${limit} طلب). تقدر تتابع حالة طلباتك من صفحة "حسابي".</div>`;
    } else {
    const bedOptions = Array.from({ length: Math.max(1, l.beds_available || 1) }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("");
    interestHtml = `<form id="interestForm">
      <label>عدد الأسرة المطلوبة
        <select id="reqBeds">
          ${bedOptions}
          ${l.type === "شقة كاملة" ? `<option value="0">الشقة كاملة</option>` : ""}
        </select>
      </label>
      <label>الموعد المتوقع للانتقال
        <select id="reqMove">${Object.entries(MOVE_IN).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
      </label>
      <label>رسالة للمالك (اختياري)<textarea id="interestNote" rows="2" placeholder="مثال: طالب في كلية الطب البيطري"></textarea></label>
      <button type="submit" class="full primary">أنا مهتم بالسكن</button>
    </form>`;
    }
  }

  box.innerHTML = `<div class="card listing-detail">
    <button class="link back" data-view="home">→ رجوع للسكن المتاح</button>
    ${gallery}
    <h2>${esc(l.title)}</h2>
    <div class="tags">
      <span class="tag">${esc(l.area)}</span>
      <span class="tag type">${esc(l.type)}</span>
      <span class="tag res">${esc(RESIDENCE[l.residence_type] || "")}</span>
      ${l.status !== "approved" ? `<span class="tag ${l.status}">${labels[l.status]}</span>` : ""}
      ${isTest(l) ? `<span class="tag test">بيانات تجريبية</span>` : ""}
    </div>
    <div class="price big">${esc(l.price_egp)} جنيه / شهر</div>
    <div class="facts">
      <span>الأسرة المتاحة: <b>${esc(l.beds_available ?? 1)}</b></span>
      ${l.rooms ? `<span>الغرف: <b>${esc(l.rooms)}</b></span>` : ""}
      <span>نُشر في ${fmtDate(l.created_at)}</span>
    </div>
    <p class="details">${l.details ? esc(l.details) : "لا توجد تفاصيل إضافية."}</p>
    <h3>المرافق والخدمات</h3>
    ${amenityGrid(l)}
    ${isTest(l) ? `<div class="notice">ده إعلان تجريبي للاختبار — مش سكن حقيقي ومفيش عنوان أو رقم حقيقي فيه.</div>` : ""}
    <h3>طلب اهتمام</h3>
    ${interestHtml}
    <p class="msg" id="interestMsg"></p>
    <p class="policy">إرسال الطلب مش حجز مؤكد. الإدارة بتراجع الطلب وبتتأكد من توافر السكن عند المالك، وبعد الموافقة بس بتظهر بيانات التواصل.</p>
  </div>`;
  document.querySelectorAll("#listingDetail [data-view]").forEach((b) => (b.onclick = () => { state.view = b.dataset.view; rerender(); }));
  const f = $("interestForm");
  if (f) f.onsubmit = sendInterest;
}

export async function sendInterest(e) {
  e.preventDefault();
  const beds = +$("reqBeds").value;
  const { error } = await db.from("interest_requests").insert({
    listing_id: state.listingId,
    student_id: state.user.id,
    beds_requested: beds === 0 ? null : beds,
    move_in: $("reqMove").value,
    note: $("interestNote").value.trim() || null,
  });
  if (error) { $("interestMsg").textContent = "تعذر الإرسال: " + error.message; return; }
  loadListing();
}

export async function uploadPhotos(files) {
  const paths = [];
  for (const f of files) {
    const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${state.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await db.storage.from("listings").upload(path, f, { cacheControl: "3600", upsert: false });
    if (!error) paths.push(path);
  }
  return paths;
}
