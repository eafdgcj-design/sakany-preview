import { esc, labels, RESIDENCE, isTest, photoUrl, AMENITIES } from "./util.js";

export function card(l, opts = {}) {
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

export function amenityGrid(l) {
  const a = l.amenities || {};
  const rows = AMENITIES.map(([k, label]) => {
    const on = a[k] === true;
    return `<div class="am ${on ? "on" : "off"}"><span class="dot"></span>${label}<small>${on ? "متوفر" : "غير متوفر"}</small></div>`;
  }).join("");
  const other = l.other_amenities ? `<div class="am other"><span class="dot"></span>مرافق أخرى<small>${esc(l.other_amenities)}</small></div>` : "";
  return `<div class="amgrid">${rows}${other}</div>`;
}
