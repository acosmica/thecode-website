(function () {
    'use strict';

    var heroTitle = document.querySelector('.brands-hero-title');
    var brandsHero = document.querySelector('.brands-hero');
    var cursor = document.querySelector('.brands-cursor');

    // ── Logo cursor — follows mouse, inverts colors via mix-blend-mode ────────
    if (cursor) {
        var targetX = 0, targetY = 0;
        var currentX = 0, currentY = 0;
        var cursorRaf = null;

        function tickCursor() {
            currentX += (targetX - currentX) * 0.14;
            currentY += (targetY - currentY) * 0.14;
            cursor.style.left = currentX + 'px';
            cursor.style.top = currentY + 'px';
            cursorRaf = requestAnimationFrame(tickCursor);
        }

        document.addEventListener('mousemove', function (e) {
            targetX = e.clientX;
            targetY = e.clientY;
            if (!cursor.classList.contains('is-visible')) {
                currentX = e.clientX;
                currentY = e.clientY;
                cursor.classList.add('is-visible');
                if (!cursorRaf) cursorRaf = requestAnimationFrame(tickCursor);
            }
        });

        document.addEventListener('mouseleave', function () {
            cursor.classList.remove('is-visible');
        });
    }

    // ── Scroll-driven title parallax (slides in from right) ──────────────────
    function updateTitleParallax() {
        if (!heroTitle || !brandsHero) return;
        var rect = brandsHero.getBoundingClientRect();
        var vh = window.innerHeight;
        var progress = 1 - (rect.top / vh);
        var clamped = Math.max(0, Math.min(1, progress));
        var eased = 1 - Math.pow(1 - clamped, 2);
        var x = (1 - eased) * 110;
        // Fade in only once the title is mostly within the viewport
        var opacity = Math.max(0, Math.min(1, (clamped - 0.35) / 0.4));
        heroTitle.style.transform = 'translateX(' + x + 'vw)';
        heroTitle.style.opacity = opacity;
    }

    // ── Scroll-reveal for other elements via IntersectionObserver ────────────
    var revealEls = document.querySelectorAll('.brands-reveal');

    var revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });

    revealEls.forEach(function (el, i) {
        el.style.transitionDelay = (i * 0.08) + 's';
        revealObserver.observe(el);
    });

    // ── Scroll listener ───────────────────────────────────────────────────────
    window.addEventListener('scroll', updateTitleParallax, { passive: true });
    updateTitleParallax();
})();
