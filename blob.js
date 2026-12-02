// "bouba" blob: the outline wobbles organically, the element itself never moves.

const blobLink = document.getElementById('creativeBlob');
const blobPath = document.getElementById('blobPath');

if (blobLink && blobPath) {

    const POINTS = 8;          // more points = lumpier outline
    const CENTER = 100;        // viewBox is 0 0 200 200
    const BASE_RADIUS = 72;
    const WOBBLE = 13;         // how far each lump can push in/out
    const SPEED = 0.0006;      // overall speed (lower = calmer)

    // each point gets its own phase and speed so the motion never looks synchronised
    const lumps = Array.from({ length: POINTS }, (_, i) => ({
        angle: (i / POINTS) * Math.PI * 2,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.9,
        phase2: Math.random() * Math.PI * 2,
        speed2: 1.3 + Math.random() * 1.1
    }));

    function buildPath(time) {
        const pts = lumps.map(l => {
            const r = BASE_RADIUS
                + Math.sin(time * SPEED * l.speed + l.phase) * WOBBLE
                + Math.sin(time * SPEED * l.speed2 + l.phase2) * (WOBBLE * 0.35);
            return [CENTER + Math.cos(l.angle) * r, CENTER + Math.sin(l.angle) * r];
        });

        // closed Catmull-Rom spline converted to cubic beziers -> smooth, round, no corners
        let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
        for (let i = 0; i < POINTS; i++) {
            const p0 = pts[(i - 1 + POINTS) % POINTS];
            const p1 = pts[i];
            const p2 = pts[(i + 1) % POINTS];
            const p3 = pts[(i + 2) % POINTS];

            const c1x = p1[0] + (p2[0] - p0[0]) / 6;
            const c1y = p1[1] + (p2[1] - p0[1]) / 6;
            const c2x = p2[0] - (p3[0] - p1[0]) / 6;
            const c2y = p2[1] - (p3[1] - p1[1]) / 6;

            d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
        }
        return d + ' Z';
    }

    // draw once so there is something visible straight away
    blobPath.setAttribute('d', buildPath(0));

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!reduceMotion) {
        let running = false;
        let frameId;

        function frame(time) {
            blobPath.setAttribute('d', buildPath(time));
            frameId = requestAnimationFrame(frame);
        }

        // only animate while the blob is on screen (saves work next to the canvas/three.js stuff)
        new IntersectionObserver((entries) => {
            const visible = entries[0].isIntersecting;
            if (visible && !running) {
                running = true;
                frameId = requestAnimationFrame(frame);
            } else if (!visible && running) {
                running = false;
                cancelAnimationFrame(frameId);
            }
        }).observe(blobLink);
    }

    // custom cursor hover state, same as the other links
    const customCursor = document.getElementById('cursor');
    if (customCursor) {
        blobLink.addEventListener('mouseover', () => customCursor.classList.add('pressable'));
        blobLink.addEventListener('mouseleave', () => customCursor.classList.remove('pressable'));
    }
}
