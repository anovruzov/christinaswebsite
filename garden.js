window.createChristinaGarden = function () {
    function layer(id) {
        const canvas = document.createElement('canvas');
        canvas.id = id;
        canvas.setAttribute('aria-hidden', 'true');
        const ctx = canvas.getContext('2d', { alpha: true });
        if (ctx) document.body.append(canvas);
        return { canvas, ctx };
    }

    const botany = layer('botany');
    const garden = layer('garden');
    const flight = layer('flight');
    if (!botany.ctx || !garden.ctx || !flight.ctx) {
        for (const { canvas } of [botany, garden, flight]) canvas.remove();
        return null;
    }

    const root = document.documentElement;
    const tau = Math.PI * 2;
    const motion = { start: 0, reveal: 0, x: 0, y: 0 };
    const pointer = { x: -500, y: -500 };
    const compact = matchMedia('(max-width: 48rem)');
    let width, height, palette, previousPalette, paletteStart = 0, frame = 0, seen = 0;
    let visibleTime = 2000, lastBotany = -1000, budget = 0, slowFrames = 0, fastFrames = 0, light = false;
    let paused = true;
    let ambient = root.dataset.view !== 'christina';

    let seed = 0x2c15;
    const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const wings = new Path2D('M0 0C-10-2-23-6-26-18C-31-33-21-29-13-22C-6-16-2-7 0 0ZM0 0C-10-4-27-4-25 7C-22 22-8 14 0 0Z');
    const veins = new Path2D('M0 0C-8-10-16-12-24-24M0 0C-9-6-18-5-24-15M0 0C-7 3-15 4-22 10M0 0C-7 1-10 9-17 14');
    const body = new Path2D('M0-6V7M0-4Q-1-10-5-11M0-4Q1-10 5-11');
    const butterflies = Array.from({ length: 5 }, (_, i) => ({
        phase: random() * tau,
        speed: .28 + random() * .19,
        y: .21 + i * .15,
        size: .46 + random() * .29,
        xOld: 0,
        yOld: 0,
        dx: 0,
        dy: 0,
        trail: Array.from({ length: 5 }, () => ({ x: 0, y: 0, born: -10000 })),
        trailStep: 0,
        lastDot: 0,
    }));
    const stems = Array.from({ length: 13 }, (_, i) => ({
        side: i % 2 === 0 ? 1 : -1,
        y: .04 + (i % 7) / 6.4,
        reach: .042 + random() * .105,
        rise: .12 + random() * .27,
        crook: .64 + random() * .33,
        phase: random() * tau,
        wait: (i % 6) * 480,
        leafSize: .7 + random() * .5,
    }));
    const petals = Array.from({ length: 26 }, (_, i) => ({
        side: i % 2 === 0 ? 1 : -1,
        stagger: random() * .46,
        lift: 12 + random() * 40,
        rotation: random() * tau,
        size: 1.2 + random() * 2.8,
    }));

    function readPalette() {
        const css = getComputedStyle(root);
        return {
            line: css.getPropertyValue('--garden').trim(),
            stroke: css.getPropertyValue('--wings').trim(),
            wash: css.getPropertyValue('--wing-fill').trim(),
            strength: root.dataset.view === 'christina' ? 1.34 : 1,
        };
    }

    function setView() {
        previousPalette = palette;
        palette = readPalette();
        paletteStart = performance.now();
        lastBotany = -1000;
        if (paused || document.hidden) paintStill();
    }

    function sizeLayer({ canvas, ctx }, pixels) {
        const dpr = Math.min(devicePixelRatio || 1, 1.45, Math.sqrt(pixels / (width * height)));
        canvas.width = Math.max(1, Math.round(width * dpr));
        canvas.height = Math.max(1, Math.round(height * dpr));
        ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    }

    function resize() {
        width = Math.max(1, document.documentElement.clientWidth);
        height = Math.max(1, window.innerHeight);
        if (ambient) {
            sizeLayer(botany, 890000);
            sizeLayer(garden, 1050000);
        }
        if (motion.start) sizeLayer(flight, 1050000);
        paintStill();
        lastBotany = -1000;
    }

    function drawBotany(time, staticView) {
        const ctx = botany.ctx;
        ctx.clearRect(0, 0, width, height);
        ctx.strokeStyle = palette.line;
        ctx.lineWidth = 1;
        const count = light ? 7 : stems.length;
        for (let i = 0; i < count; i++) {
            const s = stems[i];
            const grow = staticView ? 1 : Math.min(1, Math.max(0, (time - s.wait) / 10500));
            const breeze = staticView ? 0 : Math.sin(time * .00038 + s.phase) * 3;
            const x = s.side > 0 ? -6 : width + 6;
            const y = height * s.y;
            const reach = Math.min(width * s.reach, 165) * s.side;
            const rise = Math.min(height * s.rise, 245);
            ctx.globalAlpha = .2 * palette.strength;
            ctx.beginPath();
            ctx.moveTo(x, y);
            for (let j = 1; j <= 10; j++) {
                const p = j / 10 * grow;
                ctx.lineTo(x + reach * Math.sin(p * s.crook * 1.65) + p * breeze, y - p * rise);
            }
            ctx.stroke();
            ctx.globalAlpha = .24 * palette.strength;
            for (let j = 1; j <= 7; j++) {
                const p = j / 8;
                const opening = staticView ? 1 : .86 + .14 * Math.sin(time * .00021 + s.phase + p * 2.8);
                const bloom = Math.min(opening, (grow - p) * 9);
                if (bloom <= 0) break;
                const tx = x + reach * Math.sin(p * s.crook * 1.65) + p * breeze;
                const ty = y - p * rise;
                const length = (24 - j * 1.7) * s.leafSize * bloom;
                const side = j % 2 ? s.side : -s.side;
                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.quadraticCurveTo(tx + side * length * .2, ty - length * .78, tx + side * length, ty - length * .91);
                ctx.quadraticCurveTo(tx + side * length * .87, ty - length * .14, tx, ty);
                ctx.lineTo(tx + side * length, ty - length * .91);
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;
    }

    function butterfly(ctx, x, y, scale, angle, flap, opacity, colors) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(scale, scale);
        if (!light) {
            ctx.save();
            ctx.translate(1, 4);
            ctx.scale(flap, 1);
            ctx.globalAlpha = opacity * .12;
            ctx.fillStyle = colors.stroke;
            ctx.fill(wings);
            ctx.scale(-1, 1);
            ctx.fill(wings);
            ctx.restore();
        }
        ctx.strokeStyle = colors.stroke;
        ctx.fillStyle = colors.wash;
        ctx.globalAlpha = opacity;
        ctx.lineWidth = 1.16;
        ctx.stroke(body);
        for (let side = -1; side <= 1; side += 2) {
            ctx.save();
            ctx.scale(side * (side < 0 ? flap : .22 + .78 * flap), 1);
            ctx.globalAlpha = opacity * .59;
            ctx.fill(wings);
            ctx.globalAlpha = opacity;
            ctx.stroke(wings);
            ctx.globalAlpha = opacity * .72;
            ctx.stroke(veins);
            ctx.restore();
        }
        ctx.restore();
    }

    function drawGarden(time, dt, frameTime, staticView) {
        const ctx = garden.ctx;
        const seconds = time / 1000;
        const mix = previousPalette && !staticView ? Math.min(1, (frameTime - paletteStart) / 450) : 1;
        const small = compact.matches;
        const count = light || small ? 3 : butterflies.length;
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < count; i++) {
            const b = butterflies[i];
            const phase = b.phase + seconds * b.speed;
            const lane = small ? 19 : width * .11;
            const sx = i % 2 ? width - lane : lane;
            const x = sx + Math.sin(phase) * Math.min(125, width * (small ? .021 : .091)) + Math.sin(phase * 2.3) * (small ? 2 : 12);
            const y = height * b.y + Math.cos(phase * 1.47) * Math.min(67, height * .086);
            const px = x - pointer.x;
            const py = y - pointer.y;
            const near = Math.max(0, 1 - (px * px + py * py) / 14641);
            const ease = Math.min(1, dt * .006);
            b.dx += (near * px * .42 - b.dx) * ease;
            b.dy += (near * py * .42 - b.dy) * ease;
            const bx = Math.max(12, Math.min(width - 12, x + b.dx * (small ? .22 : 1)));
            const by = Math.max(24, Math.min(height - 24, y + b.dy));
            const flap = staticView ? .82 : .26 + .74 * Math.abs(Math.cos(seconds * (5 + b.speed) + b.phase));
            const tilt = Math.sin(phase * 1.25) * .62;
            const alpha = .49 * palette.strength;
            if (!staticView && !light && time - b.lastDot > 310) {
                const dot = b.trail[b.trailStep];
                dot.x = b.xOld;
                dot.y = b.yOld;
                dot.born = time;
                b.trailStep = (b.trailStep + 1) % b.trail.length;
                b.lastDot = time;
            }
            if (!staticView && !light) {
                ctx.fillStyle = palette.stroke;
                for (const dot of b.trail) {
                    const age = (time - dot.born) / 1450;
                    if (age < 1) {
                        ctx.globalAlpha = (1 - age) * .32;
                        ctx.fillRect(dot.x - age * 7, dot.y + age * 13, 1.8 - age, 1.8 - age);
                    }
                }
                ctx.globalAlpha = 1;
            }
            const scale = b.size * (small ? .72 : 1);
            if (mix < 1) butterfly(ctx, bx, by, scale, tilt, flap, alpha * (1 - mix), previousPalette);
            butterfly(ctx, bx, by, scale, tilt, flap, alpha * mix, palette);
            b.xOld = bx;
            b.yOld = by;
        }
    }

    function drawFlight(now) {
        const ctx = flight.ctx;
        ctx.clearRect(0, 0, width, height);
        const age = Math.max(0, now - motion.start);
        const t = Math.min(age / 760, 1);
        const left = motion.x;
        const targetX = left < width * .55 ? width + 55 : -55;
        if (t < 1) {
            const x = left + (targetX - left) * t;
            const y = motion.y + (height * .42 - motion.y) * t + Math.sin(t * Math.PI) * Math.min(height * .16, 128);
            const opacity = Math.min(1, t * 12 + .18, (1 - t) * 7);
            const count = light ? 12 : petals.length;
            for (let i = 0; i < count; i++) {
                const p = petals[i];
                const lag = t - p.stagger * .53;
                if (lag <= 0) continue;
                const morph = Math.min(1, lag * 2.6 + (motion.reveal ? .3 : 0));
                const px = left + (targetX - left) * lag;
                const py = motion.y + (height * .42 - motion.y) * lag + Math.sin(lag * Math.PI) * Math.min(height * .16, 128);
                ctx.save();
                ctx.translate(px, py + p.side * p.lift * morph);
                ctx.rotate(p.rotation + morph * 2);
                ctx.globalAlpha = opacity * .73;
                ctx.fillStyle = palette.stroke;
                if (morph < .37) {
                    ctx.fillRect(-p.size, -p.size, p.size * 1.4, p.size * 1.4);
                } else {
                    ctx.beginPath();
                    ctx.ellipse(0, 0, p.size * 1.42, p.size * .48, 0, 0, tau);
                    ctx.fill();
                }
                ctx.restore();
            }
            butterfly(ctx, x, y, Math.min(1.45, width / 380) + Math.sin(t * Math.PI) * .66,
                targetX > left ? .97 : -.97, .28 + .72 * Math.abs(Math.cos(age * .027)), opacity, palette);
        }
        if (motion.reveal) {
            const p = Math.max(0, Math.min(1, (now - motion.reveal) / 430));
            if (p < 1) {
                const cy = Math.min(height * .33, 255);
                ctx.fillStyle = palette.stroke;
                ctx.globalAlpha = (1 - p) * .52;
                for (let i = 0; i < 12; i++) {
                    const dot = petals[i];
                    const a = i * tau / 12;
                    const r = 17 + p * (dot.lift + 40);
                    ctx.beginPath();
                    ctx.ellipse(width * .52 + Math.cos(a) * r * 1.65, cy + Math.sin(a) * r,
                        dot.size * (1 + p * .48), dot.size * .52, a + p, 0, tau);
                    ctx.fill();
                }
                ctx.globalAlpha = 1;
            }
        }
        if (age >= 760 && (!motion.reveal || now - motion.reveal >= 430)) clearFlight();
    }

    function clearFlight() {
        motion.start = motion.reveal = 0;
        flight.canvas.width = flight.canvas.height = 1;
        flight.canvas.hidden = true;
    }

    function paintStill() {
        if (!ambient) return;
        drawBotany(visibleTime, paused);
        drawGarden(visibleTime, 0, performance.now(), paused);
    }

    function draw(now) {
        frame = 0;
        if (ambient) drawAmbient(now);
        if (motion.start) drawFlight(now);
        if (ambient || motion.start) frame = requestAnimationFrame(draw);
    }

    function drawAmbient(now) {
        const dt = seen ? Math.min(now - seen, 80) : 16.67;
        seen = now;
        visibleTime += dt;
        if (dt > 23) {
            slowFrames++;
            fastFrames = 0;
        } else {
            slowFrames = Math.max(0, slowFrames - 1);
            fastFrames++;
        }
        if (slowFrames > 12) light = true;
        if (fastFrames > 180) light = false;
        budget += dt;
        if (!light || motion.start || budget >= 32) {
            drawGarden(visibleTime, Math.min(budget, 110), now, false);
            budget = 0;
        }
        if (now - lastBotany >= (light ? 250 : 125)) {
            drawBotany(visibleTime, false);
            lastBotany = now;
        }
    }

    function sync() {
        cancelAnimationFrame(frame);
        frame = seen = 0;
        if (paused || document.hidden) {
            if (motion.start) clearFlight();
            if (!document.hidden) paintStill();
        } else if (ambient || motion.start) {
            frame = requestAnimationFrame(draw);
        }
    }

    function launch(x, y) {
        if (paused || document.hidden) return;
        motion.start = performance.now();
        motion.reveal = 0;
        motion.x = x;
        motion.y = y;
        flight.canvas.hidden = false;
        sizeLayer(flight, 1050000);
        if (!frame) frame = requestAnimationFrame(draw);
    }

    function reveal() {
        if (motion.start) motion.reveal = performance.now();
    }

    palette = readPalette();
    clearFlight();
    showAmbient();
    resize();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch' || paused || !ambient) return;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
    }, { passive: true });
    document.addEventListener('pointerout', event => {
        if (!event.relatedTarget) pointer.x = pointer.y = -500;
    });
    function showAmbient() {
        for (const { canvas } of [botany, garden]) {
            canvas.hidden = !ambient;
            if (!ambient) canvas.width = canvas.height = 1;
        }
    }

    return {
        launch, reveal, setView,
        setAmbient(value) {
            if (ambient === value) return;
            ambient = value;
            showAmbient();
            if (ambient) resize();
            sync();
        },
        setPaused(value) {
            paused = value;
            pointer.x = pointer.y = -500;
            sync();
        },
    };
};
