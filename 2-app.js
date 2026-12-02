import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.SAKANY;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const say = (t) => ($("msg").textContent = t || "");
const labels = { pending: "قيد المراجعة", approved: "معتمد", rejected: "مرفوض" };

function item(l, showStatus) {
  return `<li><b>${esc(l.title)}</b>${showStatus ? `<span class="tag">${labels[l.status]}</span>` : ""}<br>${esc(l.area)} · ${esc(l.price_egp)} جنيه/شهر<br>${esc(l.details)}</li>`;
}
async function loadPublic() {
  const { data, error } = await db.from("listings").select("*").eq("status", "approved").order("created_at");
  $("listings").innerHTML = error ? `<li>تعذر التحميل</li>` : data.length ? data.map((l) => item(l, false)).join("") : "<li>لا يوجد سكن معتمد بعد.</li>";
}
async function loadMine(user) {
  const { data } = await db.from("listings").select("*").eq("owner_id", user.id).order("created_at", { ascending: false });
  $("mine").innerHTML = (data || []).map((l) => item(l, true)).join("") || "<li>لا توجد إعلانات.</li>";
}
async function render() {
  const { data: { session } } = await db.auth.getSession();
  const user = session?.user;
  $("auth").hidden = !!user;
  $("add").hidden = !user;
  $("who").innerHTML = user ? `${esc(user.email)} <button id="out">خروج</button>` : "";
  if (user) { $("out").onclick = async () => { await db.auth.signOut(); render(); }; await loadMine(user); }
  await loadPublic();
}
$("authForm").onsubmit = async (e) => {
  e.preventDefault(); say("");
  const { error } = await db.auth.signInWithPassword({ email: $("email").value, password: $("password").value });
  if (error) say("تعذر الدخول: " + error.message); else render();
};
$("signupBtn").onclick = async () => {
  say("");
  const { data, error } = await db.auth.signUp({ email: $("email").value, password: $("password").value });
  if (error) return say("تعذر إنشاء الحساب: " + error.message);
  if (!data.session) say("تم إنشاء الحساب. افتح رسالة التأكيد على بريدك ثم سجّل الدخول.");
  else render();
};
$("addForm").onsubmit = async (e) => {
  e.preventDefault();
  const { error } = await db.from("listings").insert({ title: $("title").value, area: $("area").value, price_egp: +$("price").value, details: $("details").value });
  if (error) return alert("تعذر الإرسال: " + error.message);
  e.target.reset(); render();
};
db.auth.onAuthStateChange(() => render());
render();
