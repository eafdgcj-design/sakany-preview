import { SUPABASE_URL } from "./db.js";
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const labels = { pending: "قيد المراجعة", approved: "معتمد", rejected: "مرفوض", paused: "موقوف مؤقتاً" };
export const reqLabels = { pending: "قيد المراجعة", accepted: "مقبول", declined: "مرفوض" };
export const RESIDENCE = { students: "طلاب", females: "طالبات", priority: "أسبقية الحجز" };
export const MOVE_IN = {
  next_month_start: "بداية الشهر القادم",
  next_month_mid: "منتصف الشهر القادم",
  asap: "أقرب وقت ممكن",
  agree: "سأتفق مع المالك",
};
export const SETTING_LABELS = {
  max_listings_per_provider: "أقصى عدد إعلانات لمقدم السكن",
  max_interest_requests_per_student: "أقصى عدد طلبات اهتمام للطالب",
  default_max_price: "سعر السرير الافتراضي (جنيه)",
};
export const PROVIDER_KIND = { owner: "مالك", broker: "سمسار", company: "شركة عقارية" };
export const AMENITIES = [
  ["water", "المياه"], ["electricity", "الكهرباء"], ["gas", "الغاز الطبيعي"],
  ["internet", "الإنترنت / Wi-Fi"], ["washing_machine", "الغسالة"], ["fridge", "الثلاجة"],
  ["iron", "المكواة"], ["stove", "البوتاجاز"], ["heater", "السخان"], ["ac", "التكييف"],
  ["fans", "المراوح"], ["elevator", "المصعد"], ["furniture", "الأثاث"], ["kitchen", "المطبخ"],
  ["private_bathroom", "حمام خاص"], ["security", "الأمن / حارس"], ["parking", "موقف سيارات"],
];

export const isTest = (l) => /تجريبي|اختبار/.test(l.title + " " + (l.details || ""));
export const fmtDate = (t) => new Date(t).toLocaleDateString("ar-EG", { day: "numeric", month: "long" });
export const photoUrl = (p) => `${SUPABASE_URL}/storage/v1/object/public/listings/${p}`;
export const normPhone = (v) => {
  const d = String(v || "").replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (d.startsWith("20")) return d;
  if (d.startsWith("0")) return "20" + d.slice(1);
  return d;
};
