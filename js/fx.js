// Visual-only helpers: scroll reveal. No data or logic here.
const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SEL = ".lcard,.card,.req,.notif,.stat,.feat,.step,.cta-band,.sec-head";
if (!reduce && "IntersectionObserver" in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });
  const seen = new WeakSet();
  const scan = (root) => {
    root.querySelectorAll(SEL).forEach((el, i) => {
      if (seen.has(el) || el.closest("[hidden]")) return;
      seen.add(el);
      el.classList.add("reveal");
      el.style.transitionDelay = Math.min(i % 6, 5) * 60 + "ms";
      io.observe(el);
    });
  };
  new MutationObserver(() => scan(document.body)).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  scan(document.body);
}
