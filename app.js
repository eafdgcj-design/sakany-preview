import { db } from "./js/db.js";
import "./js/lightbox.js";
import "./js/fx.js?v=1";
import { $ } from "./js/util.js";
import { state, setHooks, rerender, refreshApp } from "./js/state.js";
import { loadHome, loadListing, uploadPhotos } from "./js/listings.js?v=8";
import { loadMine } from "./js/provider.js?v=5";
import { loadAdmin } from "./js/admin.js?v=5";
import { loadNotifs, updateBell, markAllRead } from "./js/notifs.js";
import { loadProfileForm, profileComplete } from "./js/account.js";
import { T, applyTexts } from "./js/texts.js?v=5";

function renderNav() {
  const u = state.user, admin = state.profile?.role === "admin";
  const btn = (v, t) => `<button data-view="${v}" class="${state.view === v ? "active" : ""}">${t}</button>`;
  $("nav").innerHTML =
    btn("home", T.nav.available) +
    btn("how", T.nav.how) +
    (u ? btn("add", state.profile?.account_type === "provider" ? T.nav.addProvider : T.nav.add) : "") +
    (u ? `<button data-view="notifs" class="bell ${state.view === "notifs" ? "active" : ""}">${T.nav.notifs} <span id="bellCount" class="badge" hidden></span></button>` : "") +
    (admin ? btn("admin", T.nav.admin) : "") +
    (u ? btn("account", T.nav.account) : "") +
    (u ? `<button data-view="out">${state.profile?.account_type === "provider" ? T.nav.logoutProvider : T.nav.logoutStudent}</button>` : btn("auth", T.nav.login));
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
  document.body.classList.toggle("authed", !!u);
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
  $("authTitle").textContent = state.mode === "login" ? T.js.app_01 : T.js.app_02;
  $("authSubmit").textContent = state.mode === "login" ? T.js.app_03 : T.js.app_04;
  $("typeRow").hidden = state.mode === "login";
  $("toggleAuth").textContent = state.mode === "login" ? T.js.app_05 : T.js.app_06;
  $("msg").textContent = "";
};

$("photos").onchange = () => {
  const n = $("photos").files.length;
  const hint = $("photosHint");
  if (!hint) return;
  hint.textContent = n ? (n === 1 ? "صورة واحدة مختارة" : n + " صور مختارة") : T.js.form.pickHint;
  hint.classList.toggle("picked", n > 0);
};

$("authForm").onsubmit = async (e) => {
  e.preventDefault();
  $("msg").textContent = "";
  const email = $("email").value, password = $("password").value;
  if (state.mode === "login") {
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) $("msg").textContent = T.js.app_07 + error.message;
  } else {
    const { data, error } = await db.auth.signUp({ email, password, options: { data: { account_type: $("accountType").value } } });
    if (error) $("msg").textContent = T.js.app_08 + error.message;
    else if (!data.session) $("msg").textContent = T.js.app_09;
    else { state.view = "account"; refresh(); }
  }
};

$("addForm").onsubmit = async (e) => {
  e.preventDefault();
  const btn = $("addSubmit");
  if (!profileComplete()) { alert(T.js.app_10); state.view = "account"; render(); return; }
  btn.disabled = true; btn.textContent = T.js.app_11;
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
  btn.disabled = false; btn.textContent = T.js.app_12;
  if (error) { alert(T.js.listings_36 + error.message); return; }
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
  if (error) { $("aaMsg").textContent = T.js.app_13 + error.message; return; }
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
  $("aaMsg").textContent = T.js.app_14;
  loadAdmin();
};

applyTexts();
setHooks(render, refresh);
if (window.SAKANY.GOOGLE_SIGNIN_ENABLED) {
  const gb = $("googleBtn");
  if (gb) {
    gb.hidden = false;
    gb.onclick = () => db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
  }
}
if (window.SAKANY.SHOW_TEST_BANNER === false) { const bn = $("testBanner"); if (bn) bn.remove(); }
setInterval(() => { if (state.user) updateBell(); }, 30000);

document.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => {
  const g = b.dataset.go;
  if (g === "browse") { if (state.view !== "home") { state.view = "home"; render(); } $("searchbar").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  if (g === "how") { state.view = "how"; render(); window.scrollTo(0, 0); return; }
  state.view = "auth"; render();
  if ((g === "signup") !== (state.mode === "signup")) $("toggleAuth").click();
  window.scrollTo(0, 0);
}));

["fArea", "fType", "fRes"].forEach((id) => ($(id).onchange = loadHome));

// quick area chips: drive the same #fArea filter
const chipBox = $("areaChips");
if (chipBox) {
  const areas = [["", T.opt.all], [T.opt.nearTheory, T.opt.nearTheory], [T.opt.nearHospital, T.opt.nearHospital], [T.opt.insideDamanhur, T.opt.insideDamanhur]];
  chipBox.innerHTML = areas.map(([v, t]) => `<button type="button" class="chip" data-area="${v}">${t}</button>`).join("");
  const syncChips = () => chipBox.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.area === $("fArea").value));
  chipBox.onclick = (e) => { const c = e.target.closest(".chip"); if (!c) return; $("fArea").value = c.dataset.area; syncChips(); loadHome(); };
  $("fArea").addEventListener("change", syncChips);
  syncChips();
}
// header state + gentle hero parallax (visual only)
{
  const hdr = document.querySelector("header");
  let tick = false;
  const onScroll = () => {
    if (tick) return; tick = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      hdr.classList.toggle("scrolled", y > 8);
      const bg = document.querySelector(".hero-bg");
      if (bg && y < 700) bg.style.transform = `translate3d(0,${Math.round(y * 0.18)}px,0)`;
      tick = false;
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}
document.querySelectorAll("[data-scroll]").forEach((b) => (b.onclick = () => { const t = document.getElementById(b.dataset.scroll); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }));

$("fPrice").oninput = loadHome;

db.auth.onAuthStateChange(() => refresh());

refresh();
