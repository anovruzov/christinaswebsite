(() => {
    const root = document.documentElement;
    root.dataset.preferences = '';
    window.addEventListener('load', () => {
        if (!root.hasAttribute('data-ready')) delete root.dataset.preferences;
    }, { once: true });
    try {
        const view = localStorage.getItem('christina-view');
        if (['professional', 'christina', 'accessible'].includes(view)) {
            root.dataset.view = view;
        }
        const motion = localStorage.getItem('christina-motion');
        if (motion === 'paused' || motion === 'playing') root.dataset.motion = motion;
    } catch {}
    if (location.hash === '#news') location.replace('news-events.html');
})();
