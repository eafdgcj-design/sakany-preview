import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.SAKANY;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const labels = { pending: "قيد المراجعة", approved: "معتمد", rejected: "مرفوض" };
const reqLabels = { pending: "قيد المراجعة", accepted: "مقبول", declined: "مرفوض" };
const state = { user: null, profile: null, view: "home", mode: "login", listingId: null };

const isTest = (l) => /تجريبي|اختبار/.test(l.title + " " + (l.details || ""));
const fmtDate = (t) => new Date(t).toLocaleDateString("ar-EG", { day: "numeric", month: "long" });

function card(l, opts = {}) {
  return `<div class="lcard${opts.clickable ? " clickable" : ""}"${opts.clickable ? ` data-open="${l.id}"` : ""}>
    <div class="limg"><span>صورة تجريبية</span></div>
    <div class="lbody">
      <b>${esc(l.title)}</b>
      <div class="tags">
        <span class="tag">${esc(l.area)}</span>
        <span class="tag type">${esc(l.type)}</span>
        ${opts.status ? `<span class="tag ${l.status}">${labels[l.status]}</span>` : ""}
        ${isTest(l) ? `<span class="tag test">بيانات تجريبية</span>` : ""}
      </div>
      <div class="price">${esc(l.price_egp)} جنيه / شهر</div>
      ${l.details ? `<div class="details">${esc(l.details)}</div>` : ""}
      <div class="date">${fmtDate(l.created_at)}</div>
      ${opts.clickable ? `<div class="open-hint">التفاصيل ←</div>` : ""}
      ${opts.admin ? `<div class="actions">
        <button class="approve" data-approve="${l.id}">اعتماد</button>
        <button class="reject" data-reject="${l.id}">رفض</button>
      </div>` : ""}
    </div>
  </div>`;
}

async function loadHome() {
  const q = db.from("listings").select("*").eq("status", "approved").order("created_at");
  const { data, error } = await q;
  if (error) { $("listings").innerHTML = `<div class="empty">تعذر تحميل السكن</div>`; return; }
  const area = $("fArea").value, type = $("fType").value, max = +$("fPrice").value || null;
  const shown = (data || []).filter((l) =>
    (!area || l.area === area) && (!type || l.type === type) && (!max || l.price_egp <= max));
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

async function loadListing() {
  const box = $("listingDetail");
  box.innerHTML = `<div class="empty">جاري التحميل…</div>`;
  const { data: l, error } = await db.from("listings").select("*").eq("id", state.listingId).maybeSingle();
  if (error || !l) { box.innerHTML = `<div class="empty">الإعلان غير موجود أو غير متاح.</div>`; return; }
  const u = state.user;
  const isStudent = u && state.profile?.account_type !== "provider";
  let mine = null;
  if (u && isStudent) {
    const { data } = await db.from("interest_requests").select("*").eq("listing_id", l.id).eq("student_id", u.id).maybeSingle();
    mine = data;
  }
  let interestHtml = "";
  if (!u) {
    interestHtml = `<p class="hint">سجّل الدخول بحساب طالب عشان تبعت طلب اهتمام.</p>
      <button class="full" data-view="auth">دخول / إنشاء حساب</button>`;
  } else if (!isStudent) {
    interestHtml = `<p class="hint">طلبات الاهتمام بتتبعت من حسابات الطلاب.</p>`;
  } else if (mine) {
    interestHtml = `<div class="mystate">تم إرسال طلب اهتمامك — الحالة: <b>${reqLabels[mine.status] || mine.status}</b></div>
      ${mine.note ? `<div class="hint">ملاحظتك: ${esc(mine.note)}</div>` : ""}`;
  } else {
    interestHtml = `<form id="interestForm">
      <label>ملاحظة للمالك (اختياري)<textarea id="interestNote" rows="2" placeholder="مثال: طالب في كلية الطب، محتاج السكن من أول أكتوبر"></textarea></label>
      <button type="submit" class="full primary">أنا مهتم بالسكن</button>
    </form>`;
  }
  box.innerHTML = `<div class="card listing-detail">
    <button class="link back" data-view="home">→ رجوع للسكن المتاح</button>
    <div class="limg big"><span>صورة تجريبية</span></div>
    <h2>${esc(l.title)}</h2>
    <div class="tags">
      <span class="tag">${esc(l.area)}</span>
      <span class="tag type">${esc(l.type)}</span>
      ${l.status !== "approved" ? `<span class="tag ${l.status}">${labels[l.status]}</span>` : ""}
      ${isTest(l) ? `<span class="tag test">بيانات تجريبية</span>` : ""}
    </div>
    <div class="price big">${esc(l.price_egp)} جنيه / شهر</div>
    <p class="details">${l.details ? esc(l.details) : "لا توجد تفاصيل إضافية."}</p>
    <div class="date">نُشر في ${fmtDate(l.created_at)}</div>
    <div class="notice">إعلان تجريبي للاختبار — ليس سكناً حقيقياً ولا يوجد عنوان أو رقم حقيقي.</div>
    <h3>طلب اهتمام</h3>
    ${interestHtml}
    <p class="msg" id="interestMsg"></p>
  </div>`;
  document.querySelectorAll("#listingDetail [data-view]").forEach((b) => (b.onclick = () => { state.view = b.dataset.view; render(); }));
  const f = $("interestForm");
  if (f) f.onsubmit = sendInterest;
}

async function sendInterest(e) {
  e.preventDefault();
  const { error } = await db.from("interest_requests").insert({
    listing_id: state.listingId,
    student_id: state.user.id,
    note: $("interestNote").value.trim() || null,
  });
  if (error) { $("interestMsg").textContent = "تعذر الإرسال: " + error.message; return; }
  loadListing();
}

async function loadMine() {
  const { data } = await db.from("listings").select("*").eq("owner_id", state.user.id).order("created_at", { ascending: false });
  $("mine").innerHTML = (data || []).length
    ? data.map((l) => card(l, { status: true })).join("")
    : `<div class="empty">لم تضف إعلانات بعد.</div>`;
  const ids = (data || []).map((l) => l.id);
  if (!ids.length) { $("incoming").innerHTML = `<div class="empty">لا توجد طلبات بعد.</div>`; return; }
  const { data: reqs } = await db.from("interest_requests").select("*").in("listing_id", ids).order("created_at", { ascending: false });
  const titles = Object.fromEntries((data || []).map((l) => [l.id, l.title]));
  $("incoming").innerHTML = (reqs || []).length
    ? reqs.map((r) => `<div class="req">
        <b>${esc(titles[r.listing_id] || "")}</b>
        <span class="tag ${r.status}">${reqLabels[r.status] || r.status}</span>
        <div class="date">${fmtDate(r.created_at)}</div>
        ${r.note ? `<div class="details">${esc(r.note)}</div>` : ""}
      </div>`).join("")
    : `<div class="empty">لا توجد طلبات على إعلاناتك بعد.</div>`;
}

async function loadAdmin() {
  const { data: all } = await db.from("listings").select("status");
  const c = { pending: 0, approved: 0, rejected: 0 };
  (all || []).forEach((l) => (c[l.status] = (c[l.status] || 0) + 1));
  $("stats").innerHTML =
    `<div class="stat"><b>${c.pending}</b><span>قيد المراجعة</span></div>` +
    `<div class="stat"><b>${c.approved}</b><span>معتمد</span></div>` +
    `<div class="stat"><b>${c.rejected}</b><span>مرفوض</span></div>`;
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
      </div>`).join("")
    : `<div class="empty">لا توجد طلبات اهتمام بعد.</div>`;
}
async function setStatus(id, status) {
  const { error } = await db.from("listings").update({ status }).eq("id", id);
  if (error) alert("تعذر التحديث: " + error.message);
  loadAdmin();
}

function renderNav() {
  const u = state.user, admin = state.profile?.role === "admin";
  const btn = (v, t) => `<button data-view="${v}" class="${state.view === v ? "active" : ""}">${t}</button>`;
  $("nav").innerHTML =
    btn("home", "السكن المتاح") +
    (u ? btn("add", "إضافة سكن") : "") +
    (admin ? btn("admin", "لوحة الإدارة") : "") +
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
  ["home", "auth", "add", "admin", "listing"].forEach((v) => ($("view-" + v).hidden = state.view !== v));
  renderNav();
  if (state.view === "home") loadHome();
  if (state.view === "add" && u) loadMine();
  if (state.view === "admin") loadAdmin();
  if (state.view === "listing") loadListing();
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
  }
};

$("addForm").onsubmit = async (e) => {
  e.preventDefault();
  const { error } = await db.from("listings").insert({
    title: $("title").value, type: $("type").value, area: $("area").value,
    price_egp: +$("price").value, details: $("details").value,
  });
  if (error) alert("تعذر الإرسال: " + error.message);
  else { e.target.reset(); loadMine(); }
};

["fArea", "fType"].forEach((id) => ($(id).onchange = loadHome));
$("fPrice").oninput = loadHome;
db.auth.onAuthStateChange(() => refresh());
refresh();
