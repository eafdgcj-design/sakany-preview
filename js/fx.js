// Visual-only helpers: scroll reveal on marketing sections (data-rv). No data or logic here.
// Data lists (.lcard, .req, .notif, .stat) render instantly — content must never wait on animation.
const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SEL = "[data-rv] .trust-item, [data-rv] .step, [data-rv] .sec-head, .cta-band";
if (!reduce && "IntersectionObserver" in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -4% 0px", threshold: 0.05 });
  const seen = new WeakSet();
  const scan = (root) => {
    root.querySelectorAll(SEL).forEach((el, i) => {
      if (seen.has(el) || el.closest("[hidden]")) return;
      seen.add(el);
      el.classList.add("reveal");
      el.style.transitionDelay = Math.min(i % 4, 3) * 50 + "ms";
      io.observe(el);
    });
  };
  new MutationObserver(() => scan(document.body)).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  scan(document.body);
}
