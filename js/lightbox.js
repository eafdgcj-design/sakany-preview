// Lightbox for listing photos: tap a photo in .gallery to enlarge, arrows/swipe to move, tap outside or Esc to close.
let box, img, list = [], idx = 0, x0 = null;
function build() {
  box = document.createElement("div");
  box.className = "lightbox"; box.hidden = true;
  box.innerHTML = '<button class="lb-close" type="button">✕</button><button class="lb-prev" type="button">›</button><img alt=""><button class="lb-next" type="button">‹</button><div class="lb-count"></div>';
  document.body.appendChild(box);
  img = box.querySelector("img");
  box.querySelector(".lb-close").onclick = close;
  box.querySelector(".lb-prev").onclick = (e) => { e.stopPropagation(); show(idx - 1); };
  box.querySelector(".lb-next").onclick = (e) => { e.stopPropagation(); show(idx + 1); };
  box.onclick = (e) => { if (e.target === box) close(); };
  box.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
  });
  document.addEventListener("keydown", (e) => {
    if (box.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(idx + 1);
    if (e.key === "ArrowRight") show(idx - 1);
  });
}
function show(i) {
  idx = (i + list.length) % list.length;
  img.src = list[idx];
  box.querySelector(".lb-count").textContent = (idx + 1) + " / " + list.length;
  const multi = list.length > 1;
  box.querySelector(".lb-prev").style.display = multi ? "" : "none";
  box.querySelector(".lb-next").style.display = multi ? "" : "none";
}
function close() { box.hidden = true; img.removeAttribute("src"); document.body.classList.remove("lb-open"); }
document.addEventListener("click", (e) => {
  const t = e.target;
  if (!(t instanceof HTMLImageElement) || !t.closest(".gallery")) return;
  if (!box) build();
  list = [...t.closest(".gallery").querySelectorAll("img")].map((i) => i.src);
  document.body.classList.add("lb-open");
  box.hidden = false;
  show(list.indexOf(t.src));
});
