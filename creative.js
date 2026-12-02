/* ---------- kiki (jagged) outlines ---------- */
// Any element with class "kikiBox" gets a spiky outline drawn around it.
// It is generated from the element's size, so the spikes stay the same size at any width.

const SVG_NS = 'http://www.w3.org/2000/svg';
const JAG_PAD = 30;          // room around the box for spikes to poke into

function seededRandom(seed) { // small deterministic RNG so the outline doesn't change on every resize
    return function () {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

function buildJaggedPoints(w, h, seed) {
    const TOOTH = 26;        // roughly how wide each spike is
    const MIN_SPIKE = 8;     // spike length range (px)
    const MAX_SPIKE = 22;

    // clockwise around the box: start, end, outward direction
    const sides = [
        { from: [0, 0], to: [w, 0], out: [0, -1], len: w },
        { from: [w, 0], to: [w, h], out: [1, 0],  len: h },
        { from: [w, h], to: [0, h], out: [0, 1],  len: w },
        { from: [0, h], to: [0, 0], out: [-1, 0], len: h }
    ];

    const pts = [];

    sides.forEach((side, sideIndex) => {
        const rand = seededRandom(seed + sideIndex * 7919); // own RNG per side keeps each spike stable as the box resizes
        const n = Math.max(2, Math.round(side.len / TOOTH));
        const dx = side.to[0] - side.from[0];
        const dy = side.to[1] - side.from[1];

        for (let i = 0; i < n; i++) {
            // valley (sits on the box edge, nudged slightly inwards; corners stay exact)
            const vt = i / n;
            const inset = i === 0 ? 0 : rand() * 3;
            pts.push([
                side.from[0] + dx * vt - side.out[0] * inset,
                side.from[1] + dy * vt - side.out[1] * inset
            ]);

            // spike (random position between valleys, random length, points outwards)
            const pt = (i + 0.25 + rand() * 0.5) / n;
            const spike = MIN_SPIKE + rand() * (MAX_SPIKE - MIN_SPIKE);
            pts.push([
                side.from[0] + dx * pt + side.out[0] * spike,
                side.from[1] + dy * pt + side.out[1] * spike
            ]);
        }
    });

    return pts;
}

function attachKikiOutline(box, seed) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('kikiSvg');
    svg.setAttribute('aria-hidden', 'true');
    const polygon = document.createElementNS(SVG_NS, 'polygon');
    svg.appendChild(polygon);
    box.insertBefore(svg, box.firstChild);

    function draw() {
        const w = box.offsetWidth;
        const h = box.offsetHeight;
        const pts = buildJaggedPoints(w, h, seed);

        svg.setAttribute('width', w + JAG_PAD * 2);
        svg.setAttribute('height', h + JAG_PAD * 2);
        svg.setAttribute('viewBox', `0 0 ${w + JAG_PAD * 2} ${h + JAG_PAD * 2}`);
        svg.style.left = `${-JAG_PAD}px`;
        svg.style.top = `${-JAG_PAD}px`;

        polygon.setAttribute('points', pts.map(p => `${(p[0] + JAG_PAD).toFixed(1)},${(p[1] + JAG_PAD).toFixed(1)}`).join(' '));
    }

    new ResizeObserver(draw).observe(box);
    draw();
}

document.querySelectorAll('.kikiBox').forEach((box, i) => attachKikiOutline(box, 1337 + i * 101));


/* ---------- collapsible sections ---------- */
// <section class="collapsible"> with a .sectionToggle button. Sections start open.

document.querySelectorAll('.collapsible').forEach(section => {
    const toggle = section.querySelector('.sectionToggle');
    if (!toggle) return;

    toggle.addEventListener('click', () => {
        const isCollapsed = section.classList.toggle('collapsed');
        toggle.setAttribute('aria-expanded', String(!isCollapsed));

        // a player you can no longer see shouldn't keep playing
        if (isCollapsed) {
            section.querySelectorAll('audio').forEach(audio => audio.pause());
            // other media (video etc.) listens for this and stops itself
            section.querySelectorAll('.mediaSlot > *').forEach(node => node.dispatchEvent(new Event('pause')));
        }
    });
});


/* ---------- music ---------- */
// reads ./creative.json -> { "music": [{ "name": "", "filename": "", "date": "" }, ...] }
// audio files are loaded from ./audio/music/<filename>

const CREATIVE_JSON = './creative.json';
const MUSIC_PATH = './audio/music/';
const IMAGES_PATH = './images/creative/';   // relative paths, so they also work from a github pages subfolder

// the json is fetched once and shared by music + images
let creativeDataPromise = null;
function getCreativeData() {
    if (!creativeDataPromise) {
        creativeDataPromise = fetch(CREATIVE_JSON).then(response => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.json();
        });
    }
    return creativeDataPromise;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// "october 2026" -> a sortable number (year * 12 + month). Anything unreadable returns -1 and sinks to the bottom.
function dateValue(dateString) {
    const match = String(dateString || '').trim().toLowerCase().match(/^([a-z]+)\.?\s+(\d{4})$/);
    const month = match ? MONTHS.indexOf(match[1].slice(0, 3)) : -1;

    if (month === -1) {
        console.warn(`Could not read date "${dateString}", expected e.g. "october 2026"`);
        return -1;
    }
    return parseInt(match[2], 10) * 12 + month;
}

function showMusicMessage(container, text) {
    const p = document.createElement('p');
    p.className = 'musicMessage';
    p.textContent = text;
    container.appendChild(p);
}

/* ---------- custom audio player ---------- */
const ICONS = {
    play:    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>',
    pause:   '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/></svg>',
    volHigh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    volLow:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="M15.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    volMute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9z"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    dots:    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></svg>'
};

const SPEEDS = [1, 1.25, 1.5, 2, 0.5, 0.75];

function el(tag, className, attrs) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (attrs) Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
}

function iconButton(label) {
    const btn = el('button', 'cpBtn', { type: 'button', 'aria-label': label });
    return btn;
}

function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) return '--:--';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
}

const clamp01 = n => Math.min(1, Math.max(0, n));

// a bar you can click, drag or use with the arrow keys. onChange gets 0-1, onStep gets -1 or +1
function createSlider(label, onChange, onStep) {
    const slider = el('div', 'cpSlider', { role: 'slider', tabindex: '0', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' });
    const track = el('div', 'cpTrack');
    const fill = el('div', 'cpFill');
    const thumb = el('div', 'cpThumb');
    track.appendChild(fill);
    slider.appendChild(track);
    slider.appendChild(thumb);

    let dragging = false;

    function fromEvent(e) {
        const rect = track.getBoundingClientRect();
        return rect.width ? clamp01((e.clientX - rect.left) / rect.width) : 0;
    }

    slider.addEventListener('pointerdown', e => {
        dragging = true;
        slider.setPointerCapture(e.pointerId);
        onChange(fromEvent(e));
    });
    slider.addEventListener('pointermove', e => { if (dragging) onChange(fromEvent(e)); });
    const stop = () => { dragging = false; };
    slider.addEventListener('pointerup', stop);
    slider.addEventListener('pointercancel', stop);

    slider.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { onStep(1); e.preventDefault(); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { onStep(-1); e.preventDefault(); }
    });

    return {
        el: slider,
        isDragging: () => dragging,
        set(fraction) {
            const pct = `${clamp01(fraction) * 100}%`;
            fill.style.width = pct;
            thumb.style.left = pct;
            slider.setAttribute('aria-valuenow', String(Math.round(clamp01(fraction) * 100)));
        }
    };
}

function createPlayer(src) {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    audio.src = src;

    const player = el('div', 'cplayer');

    // play / pause
    const playBtn = iconButton('Play');
    playBtn.innerHTML = ICONS.play;

    // time
    const time = el('span', 'cpTime');

    // seek bar
    const seek = createSlider(
        'Seek',
        fraction => {
            if (!isFinite(audio.duration)) return;
            audio.currentTime = fraction * audio.duration;
            seek.set(fraction);
            updateTime();
        },
        dir => {
            if (!isFinite(audio.duration)) return;
            audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + dir * 5));
        }
    );

    // volume (button toggles mute, hover/focus shows the slider)
    const vol = el('div', 'cpVol');
    const volBtn = iconButton('Mute');
    const volPanel = el('div', 'cpPanel cpVolPanel');
    const volSlider = createSlider(
        'Volume',
        fraction => {
            audio.volume = fraction;
            audio.muted = fraction === 0;
        },
        dir => {
            audio.volume = clamp01(audio.volume + dir * 0.05);
            audio.muted = audio.volume === 0;
        }
    );
    volPanel.appendChild(volSlider.el);
    vol.appendChild(volPanel);
    vol.appendChild(volBtn);

    // three dots menu (speed + download)
    const menu = el('div', 'cpMenu');
    const menuBtn = iconButton('More options');
    menuBtn.innerHTML = ICONS.dots;
    menuBtn.setAttribute('aria-haspopup', 'true');
    menuBtn.setAttribute('aria-expanded', 'false');

    const menuPanel = el('div', 'cpPanel');
    const speedItem = el('button', 'cpMenuItem', { type: 'button' });
    const downloadItem = el('a', 'cpMenuItem', { href: src, download: '' });
    downloadItem.textContent = 'download';
    menuPanel.appendChild(speedItem);
    menuPanel.appendChild(downloadItem);
    menu.appendChild(menuPanel);
    menu.appendChild(menuBtn);

    player.append(playBtn, time, seek.el, vol, menu, audio);

    /* ----- updating the display ----- */
    function updateTime() {
        time.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
    }

    function updateVolumeIcon() {
        const level = audio.muted ? 0 : audio.volume;
        volBtn.innerHTML = level === 0 ? ICONS.volMute : level < 0.5 ? ICONS.volLow : ICONS.volHigh;
        volBtn.setAttribute('aria-label', audio.muted ? 'Unmute' : 'Mute');
        volSlider.set(level);
    }

    function updatePlayIcon() {
        playBtn.innerHTML = audio.paused ? ICONS.play : ICONS.pause;
        playBtn.setAttribute('aria-label', audio.paused ? 'Play' : 'Pause');
    }

    function updateSpeed() {
        speedItem.textContent = `speed: ${audio.playbackRate}x`;
    }

    function updateSeek() {
        if (seek.isDragging()) return;
        seek.set(isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration : 0);
    }

    /* ----- wiring ----- */
    playBtn.addEventListener('click', () => {
        if (audio.paused) audio.play().catch(err => console.error('Could not play:', err));
        else audio.pause();
    });

    audio.addEventListener('play', () => {
        // only one track plays at a time
        document.querySelectorAll('#musicList audio').forEach(other => {
            if (other !== audio) other.pause();
        });
        updatePlayIcon();
    });
    audio.addEventListener('pause', updatePlayIcon);
    audio.addEventListener('ended', updatePlayIcon);
    audio.addEventListener('timeupdate', () => { updateTime(); updateSeek(); });
    audio.addEventListener('loadedmetadata', () => { updateTime(); updateSeek(); });
    audio.addEventListener('durationchange', () => { updateTime(); updateSeek(); });
    audio.addEventListener('volumechange', updateVolumeIcon);

    volBtn.addEventListener('click', () => {
        audio.muted = !audio.muted;
        if (!audio.muted && audio.volume === 0) audio.volume = 0.5;
    });

    speedItem.addEventListener('click', () => {
        const next = (SPEEDS.indexOf(audio.playbackRate) + 1) % SPEEDS.length;
        audio.playbackRate = SPEEDS[next];
        updateSpeed();
    });

    function setMenu(open) {
        menu.classList.toggle('open', open);
        menuBtn.setAttribute('aria-expanded', String(open));
    }
    menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
    downloadItem.addEventListener('click', () => setMenu(false));
    document.addEventListener('click', e => { if (!menu.contains(e.target)) setMenu(false); });
    menu.addEventListener('keydown', e => { if (e.key === 'Escape') { setMenu(false); menuBtn.focus(); } });

    updateTime();
    updateSeek();
    updatePlayIcon();
    updateVolumeIcon();
    updateSpeed();

    return player;
}

function createMusicItem(track) {
    const item = document.createElement('div');
    item.className = 'musicItem';

    const title = document.createElement('span');
    title.className = 'musicTitle';
    title.textContent = track.date ? `${track.name} - ${track.date}` : track.name;

    item.appendChild(title);
    item.appendChild(createPlayer(MUSIC_PATH + encodeURIComponent(track.filename)));
    return item;
}

async function loadMusic() {
    const container = document.getElementById('musicList');
    if (!container) return;

    try {
        const data = await getCreativeData();
        const tracks = data.music;

        if (!Array.isArray(tracks) || tracks.length === 0) {
            showMusicMessage(container, 'Nothing here yet, check back soon!');
            return;
        }

        // newest first (same month keeps the order from the json)
        const sorted = [...tracks].sort((a, b) => dateValue(b.date) - dateValue(a.date));

        sorted.forEach(track => container.appendChild(createMusicItem(track)));

    } catch (error) {
        console.error('Could not load music:', error);
        showMusicMessage(container, 'Could not load the music list right now.');
    }
}

loadMusic();


/* ---------- images ---------- */
// reads "images" from ./creative.json -> [{ "name": "", "filename": "", "date": "" }, ...]
// files are loaded from ./images/creative/<filename>. Each one is a plain link, so clicking opens the file in a new tab.
// The path is relative, so the browser resolves it against the current page and it works on github pages too.

const IMAGE_SEED = 2026;   // change this number to get a different (but still fixed) order

// Fisher-Yates shuffle using the seeded generator from the top of this file,
// so the order is "random" but identical on every visit and every device
function shuffleWithSeed(list, seed) {
    const rand = seededRandom(seed);
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

function createImageItem(image) {
    const link = document.createElement('a');
    link.className = 'galleryItem';
    link.href = IMAGES_PATH + encodeURIComponent(image.filename);
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', image.name || image.filename);

    const img = document.createElement('img');
    img.alt = image.name || '';
    img.decoding = 'async';
    img.addEventListener('load', () => {
        // let the grid size this tile to the real shape of the picture
        if (img.naturalWidth && img.naturalHeight) {
            link.style.setProperty('--ar', (img.naturalWidth / img.naturalHeight).toFixed(4));
        }
    });
    img.addEventListener('error', () => link.remove());
    img.src = link.href;

    const caption = document.createElement('div');
    caption.className = 'galleryCaption';

    const name = document.createElement('span');
    name.className = 'galleryName';
    name.textContent = image.name || '';
    caption.appendChild(name);

    if (image.date) {
        const date = document.createElement('span');
        date.className = 'galleryDate';
        date.textContent = image.date;
        caption.appendChild(date);
    }

    link.appendChild(img);
    link.appendChild(caption);
    return link;
}

async function loadImages() {
    const container = document.getElementById('imageGrid');
    if (!container) return;

    try {
        const data = await getCreativeData();
        const images = data.images;

        if (!Array.isArray(images) || images.length === 0) {
            showMusicMessage(container, 'Nothing here yet, check back soon!');
            return;
        }

        shuffleWithSeed(images, IMAGE_SEED).forEach(image => container.appendChild(createImageItem(image)));

    } catch (error) {
        console.error('Could not load images:', error);
        showMusicMessage(container, 'Could not load the images right now.');
    }
}

loadImages();


/* ---------- other things to ponder ---------- */
// reads "misc" from ./creative.json -> [{ "title": "", "date": "", "description": "", "media": { "type": "...", ... } }, ...]
// "media" is optional. Each media type has a renderer below that returns one DOM node.
// To support a new kind of media: add a function to MEDIA_RENDERERS, nothing else needs to change.
// A renderer can listen for a "pause" event on its node, which is fired when the section is collapsed.

const MEDIA_RENDERERS = {
    // { "type": "youtube", "id": "dQw4w9WgXcQ" }
    youtube(media) {
        const frame = el('div', 'mediaFrame');
        const iframe = el('iframe', null, {
            src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(media.id)}?enablejsapi=1`,
            title: media.title || 'YouTube video',
            loading: 'lazy',
            allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen',
            allowfullscreen: ''
        });
        frame.appendChild(iframe);

        frame.addEventListener('pause', () => {
            if (iframe.contentWindow) {
                iframe.contentWindow.postMessage(
                    JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*'
                );
            }
        });
        return frame;
    }
    // image(media) { ... }
    // link(media)  { ... }
};

function createMediaNode(media) {
    if (!media || !media.type) return null;
    const render = MEDIA_RENDERERS[media.type];
    if (!render) {
        console.warn(`Unknown media type "${media.type}"`);
        return null;
    }
    return render(media);
}

function createPonderItem(item) {
    const row = el('article', 'ponderItem');

    const text = el('div', 'ponderText');
    const title = el('h3', 'ponderTitle');
    title.textContent = item.title || '';
    const desc = el('p', 'ponderDesc');
    desc.textContent = item.description || '';
    text.appendChild(title);
    if (item.date) {
        const date = el('span', 'ponderDate');
        date.textContent = item.date;
        text.appendChild(date);
    }
    text.appendChild(desc);
    row.appendChild(text);

    const mediaNode = createMediaNode(item.media);
    if (mediaNode) {
        const slot = el('div', 'mediaSlot');
        slot.appendChild(mediaNode);
        row.appendChild(slot);
    } else {
        row.classList.add('noMedia');
    }
    return row;
}

async function loadPonder() {
    const container = document.getElementById('ponderList');
    if (!container) return;

    try {
        const data = await getCreativeData();
        const items = data.misc;

        if (!Array.isArray(items) || items.length === 0) {
            showMusicMessage(container, 'Nothing here yet, check back soon!');
            return;
        }
        items.forEach(item => container.appendChild(createPonderItem(item)));

    } catch (error) {
        console.error('Could not load ponder items:', error);
        showMusicMessage(container, 'Could not load this section right now.');
    }
}

loadPonder();


/* ---------- footer email marquee ---------- */
// Takes the single .footerEmail link in the footer and repeats it across the whole width.
// Two identical groups are placed side by side and the CSS slides them left by half the track, so it loops seamlessly.

const MARQUEE_SPEED = 60;   // pixels per second

(function setupMarquee() {
    const marquee = document.getElementById('footerMarquee');
    const original = marquee && marquee.querySelector('.footerEmail');
    if (!marquee || !original) return;

    const email = original.cloneNode(true);

    function makeItem(isFirst) {
        const item = document.createElement('span');
        item.className = 'marqueeItem';

        const link = email.cloneNode(true);
        if (!isFirst) {                       // only the first copy is seen by keyboards / screen readers
            link.setAttribute('tabindex', '-1');
            link.setAttribute('aria-hidden', 'true');
        }
        item.appendChild(link);

        return item;
    }

    function makeGroup(count, isFirstGroup) {
        const group = document.createElement('div');
        group.className = 'marqueeGroup';
        for (let i = 0; i < count; i++) group.appendChild(makeItem(isFirstGroup && i === 0));
        return group;
    }

    function build() {
        marquee.textContent = '';

        // measure one item, then repeat it enough times for a group to be wider than the screen
        const probeTrack = document.createElement('div');
        probeTrack.className = 'marqueeTrack';
        probeTrack.style.animation = 'none';
        const probe = makeGroup(1, false);
        probeTrack.appendChild(probe);
        marquee.appendChild(probeTrack);
        const itemWidth = probe.offsetWidth || 1;
        marquee.textContent = '';

        const count = Math.max(1, Math.ceil(marquee.clientWidth / itemWidth) + 1);

        const track = document.createElement('div');
        track.className = 'marqueeTrack';
        track.appendChild(makeGroup(count, true));
        track.appendChild(makeGroup(count, false));
        track.style.setProperty('--marquee-duration', `${(itemWidth * count) / MARQUEE_SPEED}s`);
        marquee.appendChild(track);
    }

    let lastWidth = 0;
    new ResizeObserver(() => {
        if (marquee.clientWidth === lastWidth) return;   // only rebuild when the width changes
        lastWidth = marquee.clientWidth;
        build();
    }).observe(marquee);

    build();
})();


/* ---------- cursor hover state for links/buttons ---------- */
// The browser doesn't fire mouse events while the page scrolls under a still mouse, so we remember the
// last mouse position and re-check what's under it on mousemove, scroll, resize and when sections open/close.
const customCursor = document.getElementById('cursor');
const PRESSABLE = '#returnLink, .sectionToggle, .footerEmail, .galleryItem, .cpBtn, .cpSlider, .cpMenuItem';

if (customCursor) {
    let mouseX = null;
    let mouseY = null;
    let queued = false;

    function updatePressable() {
        queued = false;
        if (mouseX === null) return;
        const under = document.elementFromPoint(mouseX, mouseY);
        customCursor.classList.toggle('pressable', !!(under && under.closest(PRESSABLE)));
    }

    function queueUpdate() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(updatePressable);
    }

    document.addEventListener('mousemove', e => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        queueUpdate();
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
        mouseX = null;
        mouseY = null;
        customCursor.classList.remove('pressable');
    });

    window.addEventListener('scroll', queueUpdate, { passive: true });
    window.addEventListener('resize', queueUpdate);
    document.addEventListener('transitionrun', queueUpdate);   // sections opening/closing move things under the mouse
    document.addEventListener('transitionend', queueUpdate);
}
