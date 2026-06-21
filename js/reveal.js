(function () {
    if (!('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var cards = document.querySelectorAll('.project-card, .festival-card');

    // Assign stagger delays: narrow cards in same row offset by 80ms per column position
    var grids = document.querySelectorAll('.project-grid, .festivals-grid');
    grids.forEach(function (grid) {
        var children = Array.from(grid.querySelectorAll('.project-card, .festival-card'));
        var colIndex = 0;
        children.forEach(function (card) {
            if (card.classList.contains('project-card--wide')) {
                card.dataset.revealDelay = '0';
                colIndex = 0;
            } else {
                card.dataset.revealDelay = String(colIndex % 2 * 90);
                colIndex++;
            }
        });
    });

    cards.forEach(function (el) {
        el.classList.add('reveal-item');
        if (el.classList.contains('project-card--wide')) {
            el.classList.add('reveal-item--wide');
        }
    });

    var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var el = entry.target;
            var delay = parseInt(el.dataset.revealDelay || '0', 10);
            setTimeout(function () {
                el.classList.add('is-visible');
            }, delay);
            observer.unobserve(el);
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    cards.forEach(function (el) {
        observer.observe(el);
    });
})();
