(function () {
    var header = document.getElementById('siteHeader');
    var toggle = document.getElementById('headerToggle');
    var logo = document.getElementById('headerLogo');
    var nav = document.getElementById('headerNav');
    var travelSq = document.getElementById('headerTravelSq');

    if (!header || !toggle || !logo || !nav || !travelSq) return;

    var isOpen = false;
    var animating = false;

    function onScroll() {
        if (window.scrollY > 20) {
            header.classList.add('has-scrolled');
        } else if (!isOpen) {
            header.classList.remove('has-scrolled');
        }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    function openMenu() {
        if (animating || isOpen) return;
        animating = true;
        isOpen = true;

        var toggleRect = toggle.getBoundingClientRect();
        var logoRect = logo.getBoundingClientRect();
        var sqSize = 24;

        // Snap square to toggle center — no transition
        travelSq.style.transition = 'none';
        travelSq.style.left = (toggleRect.left + toggleRect.width / 2 - sqSize / 2) + 'px';
        travelSq.style.top = (toggleRect.top + toggleRect.height / 2 - sqSize / 2) + 'px';
        travelSq.style.transform = 'rotate(0deg) scale(1)';
        travelSq.style.opacity = '1';

        // Double rAF ensures the no-transition state is painted before we set transitions
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                var tx = logoRect.left + logoRect.width / 2 - sqSize / 2;
                var ty = logoRect.top + logoRect.height / 2 - sqSize / 2;

                travelSq.style.transition =
                    'left 0.48s cubic-bezier(0.4, 0, 0.2, 1), ' +
                    'top 0.48s cubic-bezier(0.4, 0, 0.2, 1), ' +
                    'transform 0.48s ease, ' +
                    'opacity 0.18s ease 0.3s';
                travelSq.style.left = tx + 'px';
                travelSq.style.top = ty + 'px';
                travelSq.style.transform = 'rotate(720deg) scale(0)';
                travelSq.style.opacity = '0';
            });
        });

        toggle.classList.add('is-open');
        header.classList.add('menu-open');

        setTimeout(function () {
            nav.classList.add('is-open');
            animating = false;
        }, 400);
    }

    function closeMenu() {
        if (animating || !isOpen) return;
        animating = true;
        isOpen = false;

        nav.classList.remove('is-open');
        header.classList.remove('menu-open');
        toggle.classList.remove('is-open');

        if (window.scrollY <= 20) {
            header.classList.remove('has-scrolled');
        }

        setTimeout(function () {
            animating = false;
        }, 320);
    }

    toggle.addEventListener('click', function () {
        if (isOpen) closeMenu();
        else openMenu();
    });

    nav.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isOpen) closeMenu();
    });
})();

(function () {
    var nodes = document.querySelectorAll('.js-email');
    if (!nodes.length) return;
    nodes.forEach(function (el) {
        var user = el.getAttribute('data-user');
        var domain = el.getAttribute('data-domain');
        if (!user || !domain) return;
        var addr = user + '@' + domain;
        el.setAttribute('href', 'mailto:' + addr);
        if (el.getAttribute('data-keep-text') === null) el.textContent = addr;
    });
})();
