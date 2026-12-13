(() => {
    const root = document.documentElement;
    const views = document.querySelector('.view-controls');
    const viewSelect = document.getElementById('site-view');
    const motionButton = document.getElementById('motion-toggle');
    const menu = document.getElementById('menu-toggle');
    const navList = document.getElementById('nav-list');
    const navLinks = navList.querySelectorAll('a');
    const compact = matchMedia('(max-width: 48rem)');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const forcedColors = matchMedia('(forced-colors: active)');
    const forest = window.createChristinaForest?.();
    let garden;
    let routeAnimation;
    let menuOpen = false;
    let shownURL = new URL(location.href);
    let pending = 0;
    let main = document.getElementById('main-content');
    const routes = new Set([...navLinks].map(link => route(new URL(link.href))));
    const documents = new Map();
    const positions = new Map();
    const cacheLimit = 5;
    const locationLimit = 24;
    const initial = { title: document.title, main: main.outerHTML };
    let scrollObserver;

    function remember(map, key, value, limit) {
        map.delete(key);
        map.set(key, value);
        if (map.size > limit) map.delete(map.keys().next().value);
        return value;
    }

    function savePreference(key, value) {
        try { localStorage.setItem(key, value); } catch {}
    }

    function isPaused() {
        return root.dataset.motion === 'paused' || (root.dataset.motion !== 'playing' && reducedMotion.matches);
    }

    function syncMotion() {
        const paused = isPaused();
        const forestView = root.dataset.view === 'christina' && !forcedColors.matches;
        motionButton.textContent = paused ? 'Resume motion' : 'Pause motion';
        if (paused || forcedColors.matches) routeAnimation?.cancel();
        if (!garden && !forcedColors.matches && window.Path2D) garden = window.createChristinaGarden?.();
        garden?.setAmbient(root.dataset.view === 'accessible');
        garden?.setPaused(paused || forcedColors.matches);
        forest?.setState(forestView, paused);
    }

    function setMenu(open) {
        menuOpen = open && compact.matches;
        menu.hidden = !compact.matches;
        menu.setAttribute('aria-expanded', String(menuOpen));
        navList.hidden = compact.matches && !menuOpen;
    }

    function route(url) {
        return url.pathname.replace(/\/index(?:\.html)?$/, '/').replace(/\.html$/, '').replace(/\/$/, '') || '/';
    }

    function key(url) {
        return route(url) + url.search;
    }

    function syncPage() {
        for (const link of navLinks) {
            const active = route(new URL(link.href)) === route(shownURL);
            link.classList.toggle('active', active);
            if (active) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        }
        scrollObserver?.disconnect();
        if (window.IntersectionObserver) {
            scrollObserver = new IntersectionObserver((entries, observer) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('in-view');
                        observer.unobserve(entry.target);
                    }
                }
            }, { threshold: .08, rootMargin: '0px 0px -5% 0px' });
            for (const section of main.querySelectorAll('.timeline-list, .mission-content, .service-card, .about-section .section-header')) {
                scrollObserver.observe(section);
            }
        }
    }

    function requestPage(url) {
        const id = key(url);
        if (documents.has(id)) return remember(documents, id, documents.get(id), cacheLimit);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);
        const request = fetch(url, { signal: controller.signal }).then(async response => {
            if (!response.ok || new URL(response.url).origin !== location.origin) throw new Error('Page could not be loaded');
            const template = document.createElement('template');
            template.innerHTML = await response.text();
            const nextMain = template.content.querySelector('main#main-content');
            const title = template.content.querySelector('title');
            if (!nextMain || !title) throw new Error('Page is missing its main content');
            return { title: title.textContent, main: nextMain.outerHTML, url: response.url };
        }).catch(error => {
            if (documents.get(id) === request) documents.delete(id);
            throw error;
        }).finally(() => clearTimeout(timeout));
        return remember(documents, id, request, cacheLimit);
    }

    function startsFlight(link) {
        if (!garden) return;
        const box = link.getBoundingClientRect();
        garden.launch(box.left + box.width / 2, box.top + box.height / 2);
    }

    function settleScroll(url, position) {
        let target;
        if (url.hash) {
            try { target = document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch {}
        }
        const focus = target || main;
        if (focus !== main && !focus.hasAttribute('tabindex')) focus.setAttribute('tabindex', '-1');
        focus.focus({ preventScroll: true });
        if (position !== undefined) window.scrollTo(0, position);
        else if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
    }

    async function navigate(url, link, fromHistory = false) {
        const id = ++pending;
        if (link) startsFlight(link);
        const restore = fromHistory ? positions.get(url.href) : undefined;
        remember(positions, shownURL.href, window.scrollY, locationLimit);
        if (key(shownURL) === key(url)) {
            setMenu(false);
            if (!fromHistory && shownURL.hash && !url.hash) {
                history.pushState(null, '', url);
                shownURL = url;
            } else if (fromHistory) {
                shownURL = url;
            }
            settleScroll(url, restore);
            garden?.reveal();
            return;
        }

        try {
            const page = await requestPage(url);
            if (pending !== id) return;
            const template = document.createElement('template');
            template.innerHTML = page.main;
            const nextMain = template.content.firstElementChild;
            if (!fromHistory) {
                const destination = new URL(page.url || url);
                destination.hash = url.hash;
                history.pushState(null, '', destination);
            }
            const currentURL = new URL(location.href);
            shownURL = currentURL;
            setMenu(false);
            main.replaceWith(nextMain);
            main = nextMain;
            document.title = page.title;
            syncPage();
            settleScroll(currentURL, restore);
            garden?.reveal();
            if (!isPaused() && !forcedColors.matches && main.animate && !url.hash && !fromHistory) {
                routeAnimation = main.animate([
                    { clipPath: 'polygon(0 0, calc(100% - 24px) 0, calc(100% - 24px) 12px, calc(100% - 12px) 12px, calc(100% - 12px) 24px, 100% 24px, 100% 100%, 0 100%)' },
                    { clipPath: 'polygon(0 0, 100% 0, 100% 0, 100% 0, 100% 0, 100% 0, 100% 100%, 0 100%)' },
                ], { duration: 185, easing: 'steps(6, end)' });
            }
        } catch {
            if (pending !== id) return;
            if (fromHistory) location.reload();
            else location.assign(url);
        }
    }

    function internalURL(link) {
        if (!link || link.target || link.hasAttribute('download') || link.protocol !== 'http:' && link.protocol !== 'https:') return null;
        const url = new URL(link.href);
        if (url.origin !== location.origin || !routes.has(route(url))) return null;
        return url;
    }

    function prefetch(event) {
        const url = internalURL(event.target.closest('a'));
        if (!url || key(url) === key(shownURL) || navigator.connection?.saveData) return;
        requestPage(url).catch(() => {});
    }

    viewSelect.value = root.dataset.view;
    views.hidden = false;
    setMenu(false);
    syncPage();
    syncMotion();
    root.dataset.ready = '';
    remember(documents, key(shownURL), Promise.resolve({ ...initial, url: shownURL.href }), cacheLimit);
    viewSelect.addEventListener('change', () => {
        root.dataset.view = viewSelect.value;
        savePreference('christina-view', viewSelect.value);
        garden?.setView();
        syncMotion();
    });
    motionButton.addEventListener('click', () => {
        root.dataset.motion = isPaused() ? 'playing' : 'paused';
        savePreference('christina-motion', root.dataset.motion);
        syncMotion();
    });
    menu.addEventListener('click', () => setMenu(!menuOpen));
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && menuOpen) {
            setMenu(false);
            menu.focus();
        }
    });
    compact.addEventListener('change', () => setMenu(false));
    reducedMotion.addEventListener('change', syncMotion);
    forcedColors.addEventListener('change', syncMotion);

    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    history.scrollRestoration = 'manual';
    document.addEventListener('focusin', prefetch);
    document.addEventListener('pointerover', event => {
        if (event.pointerType === 'mouse') prefetch(event);
    }, { passive: true });
    document.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch' && event.isPrimary) prefetch(event);
    }, { passive: true });
    document.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        const link = event.target.closest('a');
        const url = internalURL(link);
        if (!url) return;
        if (key(url) === key(shownURL) && link.getAttribute('href').startsWith('#')) {
            ++pending;
            return;
        }
        event.preventDefault();
        navigate(url, link);
    });
    window.addEventListener('popstate', () => {
        const url = new URL(location.href);
        if (url.hash === '#news') {
            location.replace('news-events.html');
        } else if (routes.has(route(url))) {
            navigate(url, key(url) === key(shownURL) ? null : document.querySelector('.brand a'), true);
        } else {
            location.reload();
        }
    });
    window.addEventListener('hashchange', () => {
        if (key(new URL(location.href)) === key(shownURL)) shownURL = new URL(location.href);
    });
})();
