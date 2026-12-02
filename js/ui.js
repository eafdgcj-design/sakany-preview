import { T } from "./texts.js?v=4";
import { esc, labels, RESIDENCE, isTest, photoUrl, AMENITIES } from "./util.js";

export function card(l, opts = {}) {
  const cover = (l.photos && l.photos.length) ? `<img src="${photoUrl(l.photos[0])}" alt="" loading="lazy">` : `<span>${T.js.ui_01}</span>`;
  return `<div class="lcard${opts.clickable ? " clickable" : ""}${l.featured ? " featured" : ""}"${opts.clickable ? ` data-open="${l.id}"` : ""}>
    <div class="limg">${cover}${l.featured ? `<span class="fbadge">★ ${T.featured.badge}</span>` : ""}</div>
    <div class="lbody">
      <b>${esc(l.title)}</b>
      <div class="tags">
        <span class="tag">${esc(l.area)}</span>
        <span class="tag type">${esc(l.type)}</span>
        <span class="tag res">${esc(RESIDENCE[l.residence_type] || "")}</span>
        ${opts.status ? `<span class="tag ${l.status}">${labels[l.status]}</span>` : ""}
        ${isTest(l) ? `<span class="tag test">${T.js.listings_27}</span>` : ""}
      </div>
      <div class="price">${esc(l.price_egp)} ${T.js.listings_28}</div>
      <div class="details">${l.beds_available ? `${esc(l.beds_available)} ${T.js.ui_02}` : ""}${l.rooms ? ` · ${esc(l.rooms)} ${T.js.ui_03}` : ""}</div>
      ${opts.clickable ? `<div class="open-hint">${T.js.ui_04}</div>` : ""}
      ${opts.owner ? `<div class="actions">
        ${l.status === "approved" ? `<button class="reject" data-pause="${l.id}">${T.js.ui_05}</button>` : ""}
        ${l.status === "paused" ? `<button class="approve" data-resume="${l.id}">${T.js.ui_06}</button>` : ""}
        <button class="reject" data-del="${l.id}">${T.js.ui_07}</button>
      </div>` : ""}
      ${opts.feature ? `<div class="actions"><button class="${l.featured ? "unfeat" : "feat"}" data-feature="${l.id}" data-on="${l.featured ? "0" : "1"}">${l.featured ? T.featured.off : T.featured.on}</button></div>` : ""}
      ${opts.admin ? `<div class="actions">
        <button class="approve" data-approve="${l.id}">${T.js.ui_08}</button>
        <button class="reject" data-reject="${l.id}">${T.js.admin_10}</button>
      </div>` : ""}
    </div>
  </div>`;
}

export function amenityGrid(l) {
  const a = l.amenities || {};
  const rows = AMENITIES.map(([k, label]) => {
    const on = a[k] === true;
    return `<div class="am ${on ? "on" : "off"}"><span class="dot"></span>${label}<small>${on ? T.js.ui_09 : T.js.ui_10}</small></div>`;
  }).join("");
  const other = l.other_amenities ? `<div class="am other"><span class="dot"></span>${T.js.ui_11}<small>${esc(l.other_amenities)}</small></div>` : "";
  return `<div class="amgrid">${rows}${other}</div>`;
}
