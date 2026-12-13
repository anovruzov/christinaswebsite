window.createChristinaForest = function () {
    const scene = document.getElementById('christina-forest');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const reducedData = matchMedia('(prefers-reduced-data: reduce)');
    const connection = navigator.connection;
    const sourceRoot = new URL('forest/', document.currentScript?.src || document.baseURI);
    let active = false;
    let paused = false;
    let visible = !('IntersectionObserver' in window);
    let loaded = document.readyState === 'complete';
    let video, currentSize, pendingSize, cancel, generation = 0;

    function usePosterOnly() {
        return reducedMotion.matches || reducedData.matches || connection?.saveData;
    }

    function shouldPlay() {
        return active && !paused && visible && !document.hidden && !usePosterOnly();
    }

    function clearIdle() {
        if (cancel) cancel();
        cancel = null;
        pendingSize = undefined;
        generation++;
    }

    function removeVideo() {
        if (!video) return;
        video.pause();
        video.remove();
        video.replaceChildren();
        video.load();
        video = currentSize = undefined;
    }

    function file(size, ext) {
        return new URL(`canopy-${size}.${ext}`, sourceRoot).href;
    }

    function attach(size) {
        const next = document.createElement('video');
        next.defaultMuted = next.muted = next.loop = next.playsInline = true;
        next.preload = 'auto';
        next.disablePictureInPicture = true;
        for (const [ext, type] of [['mp4', 'video/mp4'], ['webm', 'video/webm; codecs="vp9"']]) {
            const source = document.createElement('source');
            source.type = type;
            source.src = file(size, ext);
            next.append(source);
        }
        next.addEventListener('playing', () => {
            if (next !== video) return;
            if (shouldPlay()) next.classList.add('is-playing');
            else next.pause();
        });
        scene.append(next);
        return next;
    }

    function sync() {
        if (!active || usePosterOnly()) {
            clearIdle();
            removeVideo();
            return;
        }
        if (!loaded || !shouldPlay()) {
            clearIdle();
            video?.pause();
            return;
        }
        const size = getComputedStyle(scene).getPropertyValue('--forest-size').trim();
        if (size === currentSize) {
            clearIdle();
            if (video.paused) video.play().catch(() => {});
            return;
        }
        if (size === pendingSize) return;
        clearIdle();
        pendingSize = size;
        const request = generation;
        const loadVideo = async () => {
            cancel = null;
            const poster = new Image();
            poster.src = file(size, 'webp');
            await poster.decode?.().catch(() => {});
            if (request !== generation || !shouldPlay()) return;
            pendingSize = undefined;
            removeVideo();
            video = attach(size);
            currentSize = size;
            video.play().catch(() => {});
        };
        if ('requestIdleCallback' in window) {
            const idle = requestIdleCallback(loadVideo, { timeout: 1500 });
            cancel = () => cancelIdleCallback(idle);
        } else {
            const timer = setTimeout(loadVideo, 380);
            cancel = () => clearTimeout(timer);
        }
    }

    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
        }, { threshold: .01 }).observe(scene);
    }
    window.addEventListener('load', () => { loaded = true; sync(); }, { once: true });
    window.addEventListener('resize', sync, { passive: true });
    document.addEventListener('visibilitychange', sync);
    reducedMotion.addEventListener('change', sync);
    reducedData.addEventListener('change', sync);
    connection?.addEventListener('change', sync);

    return {
        setState(nextActive, nextPaused) {
            active = nextActive;
            paused = nextPaused;
            sync();
        },
    };
};
