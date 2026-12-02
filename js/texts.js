// All user-facing Arabic copy lives here. Nothing else in the site should hold a visible sentence.
// Change a sentence in one place: edit the value below, push, done.
// Usage in JS:  import { T, t } from "./texts.js";  T.auth.google  /  t("auth.google")
// Usage in HTML: <button data-t="auth.google">fallback text</button> (data-t-ph for placeholder,
//                data-t-title for title, data-t-alt for alt). applyTexts() fills them at boot.

export const T = {
  nav: {
    available: "السكن المتاح",
    how: "كيف تعمل سكني",
    addProvider: "أضف سكنك",
    add: "إضافة سكن",
    notifs: "الإشعارات",
    admin: "لوحة الإدارة",
    account: "حسابي",
    logoutProvider: "مقدم سكن · خروج",
    logoutStudent: "طالب · خروج",
    login: "دخول",
  },
  meta: {
    title: "سَكَنِي | Sakany (نسخة تجريبية)",
  },
  brand: {
    logoAlt: "شعار سكني",
    name: "سَكَنِي",
  },
  test: {
    banner: "نسخة تجريبية خارج Base44 — كل البيانات فيها بيانات اختبار وليست سكناً حقيقياً",
  },
  home: {
    heroTitle: "سكن الطلاب المغتربين في دمنهور",
    heroSub: "من المالك للطالب مباشرة، من غير سمسرة ولا وسطاء.",
    chipFree: "مجاني بالكامل",
    chipNoCommission: "من غير عمولة",
    chipArea: "دمنهور — البحيرة",
  },
  filter: {
    area: "المنطقة",
    type: "نوع السكن",
    residence: "نوع الإقامة",
    maxPrice: "أقصى سعر (جنيه/شهر)",
    maxPricePh: "مثال: 1500",
  },
  opt: {
    all: "الكل",
    nearTheory: "قريب من المجمع النظري",
    nearHospital: "قريب من المستشفى / المجمع العلمي",
    insideDamanhur: "داخل دمنهور",
    flat: "شقة كاملة",
    room: "غرفة",
    bed: "سرير",
    male: "طلاب",
    female: "طالبات",
    priority: "أسبقية الحجز",
    student: "طالب",
    provider: "مقدم سكن (مالك / شركة)",
  },
  auth: {
    loginTitle: "تسجيل الدخول",
    email: "البريد الإلكتروني",
    password: "كلمة المرور",
    accountType: "نوع الحساب",
    submitLogin: "دخول",
    google: "الدخول بحساب جوجل",
    toSignup: "ليس لديك حساب؟ إنشاء حساب جديد",
  },
  add: {
    title: "إضافة سكن",
    hint: "يظهر إعلانك للطلاب بعد مراجعة الإدارة واعتماده.",
    submit: "إرسال للمراجعة",
  },
  form: {
    listingTitle: "عنوان الإعلان",
    type: "نوع السكن",
    pricePerBed: "السعر الشهري للسرير (جنيه)",
    residence: "نوع الإقامة",
    beds: "عدد الأسرة المتاحة",
    rooms: "عدد الغرف",
    details: "تفاصيل",
    amenities: "المرافق والخدمات",
    otherAmenities: "مرافق أخرى",
    otherAmenitiesPh: "مثال: سطح، حديقة",
    photos: "صور السكن (تقدر تختار أكثر من صورة)",
    listingTitlePh: "مثال: غرفة قريبة من المجمع النظري",
    pricePerBedOwner: "السعر للسرير (جنيه)",
    ownerName: "اسم صاحب السكن",
    phone: "رقم الهاتف",
    whatsapp: "رقم واتساب (لو مختلف)",
  },
  amenity: {
    water: "المياه",
    electricity: "الكهرباء",
    gas: "الغاز الطبيعي",
    internet: "الإنترنت / Wi-Fi",
    washer: "الغسالة",
    fridge: "الثلاجة",
    iron: "المكواة",
    stove: "البوتاجاز",
    heater: "السخان",
    ac: "التكييف",
    fans: "المراوح",
    elevator: "المصعد",
    furniture: "الأثاث",
    kitchen: "المطبخ",
    privateBath: "حمام خاص",
    security: "الأمن / حارس",
    parking: "موقف سيارات",
  },
  mine: {
    title: "إعلاناتي",
    incoming: "طلبات الاهتمام الواردة",
    incomingHint: "طلبات الطلاب على إعلاناتك.",
  },
  admin: {
    title: "لوحة الإدارة",
    pending: "إعلانات قيد المراجعة",
    requests: "طلبات الاهتمام",
    requestsHint: "آخر 50 طلب من الطلاب.",
    addForOwner: "إضافة إعلان نيابة عن مالك",
    addForOwnerHint: "لصاحب سكن مش عايز يعمل حساب. الإعلان بيتنشر معتمد، وبيانات التواصل بتتسجل هنا وبتظهر للطالب بعد الموافقة على طلبه.",
    publish: "نشر الإعلان",
    users: "المستخدمون",
    usersHint: "آخر 100 حساب. الإيقاف بيمنع الحساب من إضافة إعلانات أو طلبات جديدة.",
    settings: "إعدادات المنصة",
    settingsHint: "الحدود اللي بتطبق على كل المستخدمين.",
  },
  notifs: {
    title: "الإشعارات",
    markAll: "تحديد الكل كمقروء",
  },
  how: {
    title: "كيف تعمل سَكَنِي",
    intro: "سَكَنِي وسيط رقمي للربط بين الطلاب ومقدمي السكن في دمنهور. مجانية بالكامل، ومفيش عمولة ولا دفع داخل الموقع.",
    s1Title: "1. صاحب السكن يضيف إعلانه",
    s1Sub: "بالصور والسعر وعدد الأسرة والمرافق",
    s2Title: "2. الإدارة تراجع الإعلان",
    s2Sub: "عشان تضمن إن البيانات واضحة ومطابقة",
    s3Title: "3. الطالب يتصفح ويبعت طلب اهتمام",
    s3Sub: "بعدد الأسرة وموعد الانتقال",
    s4Title: "4. الإدارة تتأكد من التوافر وتوافق",
    s4Sub: "وبعد الموافقة بس تظهر بيانات التواصل",
    s5Title: "5. الاتفاق بين الطالب وصاحب السكن",
    s5Sub: "المعاينة والتعاقد والدفع خارج المنصة",
    notice: "سَكَنِي مش بتضمن إتمام التأجير، ومفيش أي مبالغ بتتدفع من خلالها.",
    faq: "أسئلة شائعة",
    q1: "هل الخدمة مجانية؟",
    a1: "أيوه، مجانية بالكامل في المرحلة الحالية: مفيش رسوم إعلان ولا عمولة ولا حجز.",
    q2: "هل بيانات التواصل ظاهرة للكل؟",
    a2: "لأ. رقم صاحب السكن بيظهر بس للطالب اللي طلبه اتوافق عليه، عشان نقلل الاتصالات العشوائية.",
    q3: "كم طلب اهتمام أقدر أبعت؟",
    a3: "حالياً طلب واحد في نفس الوقت، وده حد بتحدده الإدارة ويمكن زيادته بعدين.",
    q4: "أنا صاحب سكن ومش عايز أعمل حساب، أعمل إيه؟",
    a4: "تواصل معنا على واتساب والإدارة تقدر تضيف إعلانك نيابة عنك.",
  },
  account: {
    title: "بياناتي",
    hint: "البيانات دي بتظهر للإدارة، وبتستخدم في طلبات الاهتمام وبيانات التواصل.",
    myRequests: "طلباتي",
    myRequestsHint: "حالة طلبات الاهتمام اللي بعتها، وبيانات التواصل بعد الموافقة.",
  },
  support: {
    aria: "تواصل مع الدعم",
    label: "💬 تواصل معنا",
  },
  footer: {
    tagline: "— منصة سكن طلابي في دمنهور",
    note: "وسيط للربط بين الطلاب ومقدمي السكن · مجاني · التعاقد خارج المنصة",
  },
};

export function t(path) {
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), T);
}

export function applyTexts(root = document) {
  root.querySelectorAll("[data-t]").forEach((el) => {
    const v = t(el.dataset.t);
    if (typeof v === "string") el.textContent = v;
  });
  root.querySelectorAll("[data-t-ph], [data-t-placeholder]").forEach((el) => {
    const v = t(el.dataset.tPh || el.dataset.tPlaceholder);
    if (typeof v === "string") el.placeholder = v;
  });
  root.querySelectorAll("[data-t-title]").forEach((el) => {
    const v = t(el.dataset.tTitle);
    if (typeof v === "string") el.title = v;
  });
  root.querySelectorAll("[data-t-alt]").forEach((el) => {
    const v = t(el.dataset.tAlt);
    if (typeof v === "string") el.alt = v;
  });
  if (T.meta && T.meta.title) document.title = T.meta.title;
}
