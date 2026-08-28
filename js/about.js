(function () {
  var section = document.getElementById('about');
  var heading = document.querySelector('.about-heading');
  if (!section || !heading) return;

  var root = document.documentElement;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.style.setProperty('--am-line1-x', '0px');
    root.style.setProperty('--am-line2-x', '0px');
    return;
  }

  // How far off-screen each line starts.
  var TRAVEL = 0;

  function measure() {
    // Push each line a full viewport-width-plus off to its side so it's fully
    // hidden at rest (the heading box also clips with overflow:hidden).
    TRAVEL = Math.max(window.innerWidth * 1.1, 500);
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  function update() {
    var vh = window.innerHeight;
    var top = heading.getBoundingClientRect().top;
    // Hold the lines off-screen until the heading has climbed to START (as a
    // fraction of viewport height) — smaller = more scrolling before they move —
    // then run the slide over RUN worth of further scroll.
    // With the shortened lead-in the heading sits ~0.58vh down at rest, so hold
    // the lines fully off to the sides until the user actually scrolls it up.
    var START = vh * 0.5;
    var RUN = vh * 0.5;
    var t = clamp((START - top) / RUN, 0, 1);
    var e = easeOut(t);
    root.style.setProperty('--am-line1-x', ((e - 1) * TRAVEL).toFixed(1) + 'px'); // from -TRAVEL
    root.style.setProperty('--am-line2-x', ((1 - e) * TRAVEL).toFixed(1) + 'px'); // from +TRAVEL
  }

  function onResize() {
    measure();
    update();
  }

  measure();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  update();
})();

/* Description paragraphs slide up + fade in, staggered, as they scroll into
   view. Reuses the shared .reveal-item / .is-visible transition from style.css. */
(function () {
  var paras = document.querySelectorAll('.about-description p');
  if (!paras.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  paras.forEach(function (p, i) {
    p.classList.add('reveal-item');
    p.style.transitionDelay = (i * 110) + 'ms';
  });

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

  paras.forEach(function (p) { observer.observe(p); });
})();

/* Collage prints slide up + untilt into their resting angle as they scroll in.
   The resting rotation lives in CSS (--rest-rot); this just toggles the classes. */
(function () {
  var imgs = document.querySelectorAll('.about-media img');
  if (!imgs.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  imgs.forEach(function (img, i) {
    img.classList.add('reveal-tilt');
    img.style.transitionDelay = (i * 140) + 'ms';
  });

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      // Ignore hits fired before the image has laid out (lazy img at height 0),
      // which would otherwise reveal both prints while still off-screen.
      if (!entry.isIntersecting || entry.boundingClientRect.height < 40) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.2, rootMargin: '0px 0px -60px 0px' });

  imgs.forEach(function (img) { observer.observe(img); });
})();
