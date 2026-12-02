import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.SAKANY;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const labels = { pending: "قيد المراجعة", approved: "معتمد", rejected: "مرفوض", paused: "موقوف مؤقتاً" };
const reqLabels = { pending: "قيد المراجعة", accepted: "مقبول", declined: "مرفوض" };
const RESIDENCE = { students: "طلاب", females: "طالبات", priority: "أسبقية الحجز" };
const MOVE_IN = {
  next_month_start: "بداية الشهر القادم",
  next_month_mid: "منتصف الشهر القادم",
  asap: "أقرب وقت ممكن",
  agree: "سأتفق مع المالك",
};
const SETTING_LABELS = {
  max_listings_per_provider: "أقصى عدد إعلانات لمقدم السكن",
  max_interest_requests_per_student: "أقصى عدد طلبات اهتمام للطالب",
  default_max_price: "سعر السرير الافتراضي (جنيه)",
};
const PROVIDER_KIND = { owner: "مالك", broker: "سمسار", company: "شركة عقارية" };
const AMENITIES = [
  ["water", "المياه"], ["electricity", "الكهرباء"], ["gas", "الغاز الطبيعي"],
  ["internet", "الإنترنت / Wi-Fi"], ["washing_machine", "الغسالة"], ["fridge", "الثلاجة"],
  ["iron", "المكواة"], ["stove", "البوتاجاز"], ["heater", "السخان"], ["ac", "التكييف"],
  ["fans", "المراوح"], ["elevator", "المصعد"], ["furniture", "الأثاث"], ["kitchen", "المطبخ"],
  ["private_bathroom", "حمام خاص"], ["security", "الأمن / حارس"], ["parking", "موقف سيارات"],
];
const state = { user: null, profile: null, view: "home", mode: "login", listingId: null, listing: null };

const isTest = (l) => /تجريبي|اختبار/.test(l.title + " " + (l.details || ""));
const fmtDate = (t) => new Date(t).toLocaleDateString("ar-EG", { day: "numeric", month: "long" });
const photoUrl = (p) => `${SUPABASE_URL}/storage/v1/object/public/listings/${p}`;
const normPhone = (v) => {
  const d = String(v || "").replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (d.startsWith("20")) return d;
  if (d.startsWith("0")) return "20" + d.slice(1);
  return d;
};

function card(l, opts = {}) {
  const cover = (l.photos && l.photos.length) ? `<img src="${photoUrl(l.photos[0])}" alt="" loading="lazy">` : `<span>صورة تجريبية</span>`;
  return `<div class="lcard${opts.clickable ? " clickable" : ""}"${opts.clickable ? ` data-open="${l.id}"` : ""}>
    <div class="limg">${cover}</div>
    <div class="lbody">
      <b>${esc(l.title)}</b>
      <div class="tags">
        <span class="tag">${esc(l.area)}</span>
        <span class="tag type">${esc(l.type)}</span>
        <span class="tag res">${esc(RESIDENCE[l.residence_type] || "")}</span>
        ${opts.status ? `<span class="tag ${l.status}">${labels[l.status]}</span>` : ""}
        ${isTest(l) ? `<span class="tag test">بيانات تجريبية</span>` : ""}
      </div>
      <div class="price">${esc(l.price_egp)} جنيه / شهر</div>
      <div class="details">${l.beds_available ? `${esc(l.beds_available)} سرير متاح` : ""}${l.rooms ? ` · ${esc(l.rooms)} غرفة` : ""}</div>
      ${opts.clickable ? `<div class="open-hint">التفاصيل ←</div>` : ""}
      ${opts.owner ? `<div class="actions">
        ${l.status === "approved" ? `<button class="reject" data-pause="${l.id}">إيقاف مؤقت</button>` : ""}
        ${l.status === "paused" ? `<button class="approve" data-resume="${l.id}">إعادة النشر</button>` : ""}
        <button class="reject" data-del="${l.id}">حذف</button>
      </div>` : ""}
      ${opts.admin ? `<div class="actions">
        <button class="approve" data-approve="${l.id}">اعتماد</button>
        <button class="reject" data-reject="${l.id}">رفض</button>
      </div>` : ""}
    </div>
  </div>`;
}

async function loadHome() {
  const { data, error } = await db.from("listings").select("*").eq("status", "approved").order("created_at");
  if (error) { $("listings").innerHTML = `<div class="empty">تعذر تحميل السكن</div>`; return; }
  const area = $("fArea").value, type = $("fType").value, res = $("fRes").value, max = +$("fPrice").value || null;
  const shown = (data || []).filter((l) =>
    (!area || l.area === area) && (!type || l.type === type) && (!res || l.residence_type === res) && (!max || l.price_egp <= max));
  $("listings").innerHTML = shown.length
    ? shown.map((l) => card(l, { clickable: true })).join("")
    : `<div class="empty">لا يوجد سكن مطابق حالياً.</div>`;
  bindOpen();
}

function bindOpen() {
  document.querySelectorAll("[data-open]").forEach((el) => (el.onclick = (e) => {
    if (e.target.closest("button")) return;
    state.listingId = el.dataset.open; state.view = "listing"; render();
  }));
}

function amenityGrid(l) {
  const a = l.amenities || {};
  const rows = AMENITIES.map(([k, label]) => {
    const on = a[k] === true;
    return `<div class="am ${on ? "on" : "off"}"><span class="dot"></span>${label}<small>${on ? "متوفر" : "غير متوفر"}</small></div>`;
  }).join("");
  const other = l.other_amenities ? `<div class="am other"><span class="dot"></span>مرافق أخرى<small>${esc(l.other_amenities)}</small></div>` : "";
  return `<div class="amgrid">${rows}${other}</div>`;
}

async function loadListing() {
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
  document.querySelectorAll("#listingDetail [data-view]").forEach((b) => (b.onclick = () => { state.view = b.dataset.view; render(); }));
  const f = $("interestForm");
  if (f) f.onsubmit = sendInterest;
}

async function sendInterest(e) {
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

async function uploadPhotos(files) {
  const paths = [];
  for (const f of files) {
    const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${state.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await db.storage.from("listings").upload(path, f, { cacheControl: "3600", upsert: false });
    if (!error) paths.push(path);
  }
  return paths;
}

async function loadMine() {
  const { data } = await db.from("listings").select("*").eq("owner_id", state.user.id).order("created_at", { ascending: false });
  $("mine").innerHTML = (data || []).length
    ? data.map((l) => card(l, { status: true, owner: true })).join("")
    : `<div class="empty">لم تضف إعلانات بعد.</div>`;
  document.querySelectorAll("[data-pause]").forEach((b) => (b.onclick = () => ownerSetStatus(b.dataset.pause, "paused")));
  document.querySelectorAll("[data-resume]").forEach((b) => (b.onclick = () => ownerSetStatus(b.dataset.resume, "pending")));
  document.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => ownerDelete(b.dataset.del)));
  const ids = (data || []).map((l) => l.id);
  if (!ids.length) { $("incoming").innerHTML = `<div class="empty">لا توجد طلبات بعد.</div>`; return; }
  const { data: reqs } = await db.from("interest_requests").select("*").in("listing_id", ids).order("created_at", { ascending: false });
  const titles = Object.fromEntries((data || []).map((l) => [l.id, l.title]));
  $("incoming").innerHTML = (reqs || []).length
    ? reqs.map((r) => `<div class="req">
        <b>${esc(titles[r.listing_id] || "")}</b>
        <span class="tag ${r.status}">${reqLabels[r.status] || r.status}</span>
        <div class="date">${fmtDate(r.created_at)}</div>
        ${r.beds_requested ? `<div class="details">أسرة مطلوبة: ${esc(r.beds_requested)}</div>` : ""}
        ${r.move_in ? `<div class="details">موعد الانتقال: ${esc(MOVE_IN[r.move_in] || r.move_in)}</div>` : ""}
        ${r.note ? `<div class="details">${esc(r.note)}</div>` : ""}
      </div>`).join("")
    : `<div class="empty">لا توجد طلبات على إعلاناتك بعد.</div>`;
}

async function ownerSetStatus(id, status) {
  const { error } = await db.from("listings").update({ status }).eq("id", id).eq("owner_id", state.user.id);
  if (error) { alert("تعذر التحديث: " + error.message); return; }
  loadMine();
}

async function ownerDelete(id) {
  if (!confirm("تحذف الإعلان نهائياً؟ الطلبات المرتبطة بيه هتتشال كمان.")) return;
  await db.from("interest_requests").delete().eq("listing_id", id);
  await db.from("listing_contacts").delete().eq("listing_id", id);
  const { error } = await db.from("listings").delete().eq("id", id).eq("owner_id", state.user.id);
  if (error) { alert("تعذر الحذف: " + error.message); return; }
  loadMine();
}

async function updateBell() {
  const el = $("bellCount");
  if (!el) return;
  if (!state.user) { el.hidden = true; return; }
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  el.textContent = count > 99 ? "99+" : String(count || 0);
  el.hidden = !count;
}

async function loadNotifs() {
  const { data, error } = await db.from("notifications").select("*").order("created_at", { ascending: false }).limit(50);
  if (error) { $("notifList").innerHTML = `<div class="empty">تعذر تحميل الإشعارات: ${esc(error.message)}</div>`; return; }
  $("notifList").innerHTML = (data || []).length
    ? data.map((n) => `<div class="notif${n.read_at ? "" : " unread"}">
        <b>${esc(n.title)}</b>
        ${n.body ? `<div>${esc(n.body)}</div>` : ""}
        <div class="date">${fmtDate(n.created_at)}</div>
        ${n.link_view ? `<div class="go"><button class="ghost" data-goto="${esc(n.link_view)}" data-goid="${esc(n.link_id || "")}">فتح</button></div>` : ""}
      </div>`).join("")
    : `<div class="empty">لا توجد إشعارات.</div>`;
  document.querySelectorAll("[data-goto]").forEach((b) => (b.onclick = async () => {
    if (b.dataset.goid) { state.listingId = b.dataset.goid; state.view = b.dataset.goto === "listing" ? "listing" : b.dataset.goto; }
    else state.view = b.dataset.goto;
    render();
  }));
  updateBell();
}

async function markAllRead() {
  await db.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  loadNotifs();
}

async function loadAdmin() {
  const { data: all } = await db.from("listings").select("status");
  const c = { pending: 0, approved: 0, rejected: 0, paused: 0 };
  (all || []).forEach((l) => (c[l.status] = (c[l.status] || 0) + 1));
  const { count: userCount } = await db.from("profiles").select("id", { count: "exact", head: true });
  const { count: reqCount } = await db.from("interest_requests").select("id", { count: "exact", head: true });
  const { count: accCount } = await db.from("interest_requests").select("id", { count: "exact", head: true }).eq("status", "accepted");
  $("stats").innerHTML =
    `<div class="stat"><b>${c.pending}</b><span>إعلان قيد المراجعة</span></div>` +
    `<div class="stat"><b>${c.approved}</b><span>إعلان معتمد</span></div>` +
    `<div class="stat"><b>${c.rejected + c.paused}</b><span>مرفوض / موقوف</span></div>` +
    `<div class="stat"><b>${userCount || 0}</b><span>مستخدم مسجل</span></div>` +
    `<div class="stat"><b>${reqCount || 0}</b><span>طلب اهتمام</span></div>` +
    `<div class="stat"><b>${accCount || 0}</b><span>طلب مقبول</span></div>`;
  const { data } = await db.from("listings").select("*").eq("status", "pending").order("created_at");
  $("pending").innerHTML = (data || []).length
    ? data.map((l) => card(l, { admin: true })).join("")
    : `<div class="empty">لا توجد إعلانات بانتظار المراجعة.</div>`;
  document.querySelectorAll("[data-approve]").forEach((b) => (b.onclick = () => setStatus(b.dataset.approve, "approved")));
  document.querySelectorAll("[data-reject]").forEach((b) => (b.onclick = () => setStatus(b.dataset.reject, "rejected")));

  const { data: reqs } = await db.from("interest_requests").select("*").order("created_at", { ascending: false }).limit(50);
  const ids = [...new Set((reqs || []).map((r) => r.listing_id))];
  let titles = {};
  if (ids.length) {
    const { data: ls } = await db.from("listings").select("id,title").in("id", ids);
    titles = Object.fromEntries((ls || []).map((l) => [l.id, l.title]));
  }
  $("adminReqs").innerHTML = (reqs || []).length
    ? reqs.map((r) => `<div class="req">
        <b>${esc(titles[r.listing_id] || "إعلان محذوف")}</b>
        <span class="tag ${r.status}">${reqLabels[r.status] || r.status}</span>
        <div class="date">${fmtDate(r.created_at)}</div>
        ${r.note ? `<div class="details">${esc(r.note)}</div>` : ""}
        <div class="actions">
          <button class="approve" data-accept="${r.id}">موافقة</button>
          <button class="reject" data-decline="${r.id}">رفض</button>
        </div>
      </div>`).join("")
    : `<div class="empty">لا توجد طلبات اهتمام بعد.</div>`;
  document.querySelectorAll("[data-accept]").forEach((b) => (b.onclick = () => decideRequest(b.dataset.accept, "accepted")));
  document.querySelectorAll("[data-decline]").forEach((b) => (b.onclick = () => decideRequest(b.dataset.decline, "declined")));
  loadUsers();
  loadSettings();
}

async function loadUsers() {
  const { data } = await db.from("profiles").select("*").order("created_at", { ascending: false }).limit(100);
  $("users").innerHTML = (data || []).length
    ? data.map((p) => `<div class="req">
        <b>${esc(p.full_name || "بدون اسم")}</b>
        <span class="tag ${p.is_active === false ? "rejected" : "approved"}">${p.is_active === false ? "موقوف" : "نشط"}</span>
        ${p.role === "admin" ? `<span class="tag">إدارة</span>` : ""}
        <span class="tag type">${p.account_type === "provider" ? "مقدم سكن" : "طالب"}</span>
        <div class="date">${esc(p.phone || "بدون رقم")}${p.provider_kind ? " · " + esc(PROVIDER_KIND[p.provider_kind] || p.provider_kind) : ""}${p.college ? " · " + esc(p.college) + " / " + esc(p.year_level || "") : ""}</div>
        ${p.id !== state.user.id ? `<div class="actions"><button class="${p.is_active === false ? "approve" : "reject"}" data-toggle-user="${p.id}" data-active="${p.is_active === false ? "1" : "0"}">${p.is_active === false ? "تنشيط" : "إيقاف"}</button></div>` : ""}
      </div>`).join("")
    : `<div class="empty">لا يوجد مستخدمون.</div>`;
  document.querySelectorAll("[data-toggle-user]").forEach((b) => (b.onclick = async () => {
    const { error } = await db.from("profiles").update({ is_active: b.dataset.active === "1" }).eq("id", b.dataset.toggleUser);
    if (error) alert("تعذر التحديث: " + error.message);
    loadUsers();
  }));
}

async function loadSettings() {
  const { data } = await db.from("platform_settings").select("key,value").order("key");
  $("settingsForm").innerHTML =
    (data || []).map((s) => `<label>${esc(SETTING_LABELS[s.key] || s.key)}
      <input data-set="${esc(s.key)}" value="${esc(s.value)}">
    </label>`).join("") +
    `<button type="submit" class="full">حفظ الإعدادات</button>
     <p class="msg" id="setMsg"></p>`;
  $("settingsForm").onsubmit = async (e) => {
    e.preventDefault();
    const rows = Array.from(document.querySelectorAll("[data-set]")).map((i) => ({ key: i.dataset.set, value: i.value.trim() }));
    const { error } = await db.from("platform_settings").upsert(rows, { onConflict: "key" });
    $("setMsg").textContent = error ? "تعذر الحفظ: " + error.message : "تم الحفظ.";
  };
}

async function decideRequest(id, status) {
  const { error } = await db.from("interest_requests").update({ status, decided_at: new Date().toISOString(), decided_by: state.user.id }).eq("id", id);
  if (error) alert("تعذر التحديث: " + error.message);
  loadAdmin();
}

async function setStatus(id, status) {
  const { error } = await db.from("listings").update({ status }).eq("id", id);
  if (error) alert("تعذر التحديث: " + error.message);
  loadAdmin();
}

function profileComplete() {
  const p = state.profile;
  if (!p) return false;
  if (p.account_type === "provider") return !!(p.full_name && p.phone && p.provider_kind);
  return !!(p.full_name && p.phone && p.college && p.year_level);
}

async function loadProfileForm() {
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
    await refresh();
  };
  if (isProv) { $("myReqsCard").hidden = true; }
  else { $("myReqsCard").hidden = false; loadMyRequests(); }
}

async function loadMyRequests() {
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
  document.querySelectorAll("[data-open2]").forEach((b) => (b.onclick = () => { state.listingId = b.dataset.open2; state.view = "listing"; render(); }));
}

function renderNav() {
  const u = state.user, admin = state.profile?.role === "admin";
  const btn = (v, t) => `<button data-view="${v}" class="${state.view === v ? "active" : ""}">${t}</button>`;
  $("nav").innerHTML =
    btn("home", "السكن المتاح") +
    btn("how", "كيف تعمل سكني") +
    (u ? btn("add", state.profile?.account_type === "provider" ? "أضف سكنك" : "إضافة سكن") : "") +
    (u ? `<button data-view="notifs" class="bell ${state.view === "notifs" ? "active" : ""}">الإشعارات <span id="bellCount" class="badge" hidden></span></button>` : "") +
    (admin ? btn("admin", "لوحة الإدارة") : "") +
    (u ? btn("account", "حسابي") : "") +
    (u ? `<button data-view="out">${state.profile?.account_type === "provider" ? "مقدم سكن" : "طالب"} · خروج</button>` : btn("auth", "دخول"));
  document.querySelectorAll("nav [data-view]").forEach((b) => (b.onclick = async () => {
    if (b.dataset.view === "out") { await db.auth.signOut(); return; }
    state.view = b.dataset.view; render();
  }));
}

function render() {
  const u = state.user;
  if (state.view === "add" && !u) state.view = "auth";
  if (state.view === "admin" && state.profile?.role !== "admin") state.view = "home";
  ["home", "auth", "add", "admin", "listing", "account", "notifs", "how"].forEach((v) => ($("view-" + v).hidden = state.view !== v));
  renderNav();
  if (state.view === "home") loadHome();
  if (state.view === "add" && u) loadMine();
  if (state.view === "admin") loadAdmin();
  if (state.view === "listing") loadListing();
  if (state.view === "account" && u) loadProfileForm();
  if (state.view === "notifs" && u) loadNotifs();
  else updateBell();
}

async function refresh() {
  const { data: { session } } = await db.auth.getSession();
  state.user = session?.user || null;
  state.profile = null;
  if (state.user) {
    const { data } = await db.from("profiles").select("*").eq("id", state.user.id).maybeSingle();
    state.profile = data;
    if (state.view === "auth") state.view = "home";
  }
  render();
}

$("toggleAuth").onclick = () => {
  state.mode = state.mode === "login" ? "signup" : "login";
  $("authTitle").textContent = state.mode === "login" ? "تسجيل الدخول" : "إنشاء حساب جديد";
  $("authSubmit").textContent = state.mode === "login" ? "دخول" : "إنشاء الحساب";
  $("typeRow").hidden = state.mode === "login";
  $("toggleAuth").textContent = state.mode === "login" ? "ليس لديك حساب؟ إنشاء حساب جديد" : "لديك حساب بالفعل؟ تسجيل الدخول";
  $("msg").textContent = "";
};

$("authForm").onsubmit = async (e) => {
  e.preventDefault();
  $("msg").textContent = "";
  const email = $("email").value, password = $("password").value;
  if (state.mode === "login") {
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) $("msg").textContent = "تعذر الدخول: " + error.message;
  } else {
    const { data, error } = await db.auth.signUp({ email, password, options: { data: { account_type: $("accountType").value } } });
    if (error) $("msg").textContent = "تعذر إنشاء الحساب: " + error.message;
    else if (!data.session) $("msg").textContent = "تم إنشاء الحساب. افتح رسالة التأكيد على بريدك ثم سجّل الدخول.";
    else { state.view = "account"; refresh(); }
  }
};

$("addForm").onsubmit = async (e) => {
  e.preventDefault();
  const btn = $("addSubmit");
  if (!profileComplete()) { alert("كمّل بيانات حسابك الأول من صفحة حسابي."); state.view = "account"; render(); return; }
  btn.disabled = true; btn.textContent = "جاري الحفظ…";
  const files = Array.from($("photos").files || []);
  const paths = files.length ? await uploadPhotos(files) : [];
  const amenities = {};
  document.querySelectorAll("[data-am]").forEach((c) => (amenities[c.dataset.am] = c.checked));
  const { data: ins, error } = await db.from("listings").insert({
    title: $("title").value,
    type: $("type").value,
    area: $("area").value,
    price_egp: +$("price").value,
    residence_type: $("resType").value,
    beds_available: +$("beds").value || 1,
    rooms: +$("rooms").value || null,
    details: $("details").value,
    amenities,
    other_amenities: $("otherAm").value.trim() || null,
    photos: paths,
  }).select("id").maybeSingle();
  btn.disabled = false; btn.textContent = "إرسال للمراجعة";
  if (error) { alert("تعذر الإرسال: " + error.message); return; }
  if (ins && ins.id) {
    await db.from("listings").update({ status: "approved" }).eq("id", ins.id);
    await db.from("listing_contacts").upsert({
      listing_id: ins.id,
      contact_name: state.profile.full_name,
      phone: state.profile.phone,
      whatsapp: state.profile.whatsapp || state.profile.phone,
    });
  }
  e.target.reset();
  loadMine();
};

$("readAll").onclick = markAllRead;

$("adminAddForm").onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button[type=submit]");
  btn.disabled = true;
  const title = $("aaTitle").value.trim();
  const { error } = await db.from("listings").insert({
    title,
    area: $("aaArea").value,
    type: $("aaType").value,
    price_egp: +$("aaPrice").value,
    residence_type: $("aaRes").value,
    beds_available: +$("aaBeds").value || 1,
    rooms: +$("aaRooms").value || null,
    details: $("aaDetails").value.trim(),
    admin_added: true,
    status: "pending",
  });
  btn.disabled = false;
  if (error) { $("aaMsg").textContent = "تعذر النشر: " + error.message; return; }
  const { data: found } = await db.from("listings").select("id").eq("title", title).eq("owner_id", state.user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (found && found.id) {
    await db.from("listings").update({ status: "approved" }).eq("id", found.id);
    await db.from("listing_contacts").upsert({
      listing_id: found.id,
      contact_name: $("aaName").value.trim(),
      phone: $("aaPhone").value.trim(),
      whatsapp: $("aaWa").value.trim() || $("aaPhone").value.trim(),
    });
  }
  e.target.reset();
  $("aaMsg").textContent = "تم نشر الإعلان.";
  loadAdmin();
};
setInterval(() => { if (state.user) updateBell(); }, 30000);

["fArea", "fType", "fRes"].forEach((id) => ($(id).onchange = loadHome));
$("fPrice").oninput = loadHome;
db.auth.onAuthStateChange(() => refresh());
refresh();
