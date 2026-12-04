/* =========================================================
   Shine & Sila – Wedding Invitation
   main.js – site logic (no animation timelines here)
   ---------------------------------------------------------
   1. CONFIG
   2. Helpers & animation hooks
   3. Music
   4. Countdowns (hero split-flap + event cards)
   6. Couple "Read more"
   7. Calendar (.ics) downloads
   9. Gallery lightbox
   11. Share
   ========================================================= */
(function () {
    'use strict';

    /* ===== 1. CONFIG ===== */
    const CONFIG = {
        couple: 'Shine & Sila',
        music: {
            src: 'assets/audio/wedding-song.mp3',
            title: 'Our Song',
            volume: 0.5,
            fadeInMs: 2000
        },
        events: [
            {
                id: 'bride',
                title: "Shine & Sila Wedding - Bride's Function",
                label: "Bride's Function",
                start: '2026-12-23T11:00:00+05:30',
                end: '2026-12-23T11:30:00+05:30',
                location: 'Kottayil Convention Centre, Edathara, Parali, Palakkad, Kerala 678611, India'
            },
            {
                id: 'groom',
                title: "Shine & Sila Wedding - Groom's Function",
                label: "Groom's Function",
                start: '2026-12-26T18:00:00+05:30',
                end: '2026-12-26T23:30:00+05:30',
                location: 'Parish Hall, St Joseph Syro-Malabar Church, Poovathussery'
            }
        ],
        shareMessage: "You're invited to Shine & Sila's wedding! 23 Dec 2026 (Bride's Function) & 26 Dec 2026 (Groom's Function). Details: "
    };

    /* ===== 2. HELPERS & ANIMATION HOOKS ===== */
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const pad = n => String(n).padStart(2, '0');
    const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const store = {
        load(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch (e) { return []; } },
        save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage full / private mode */ } }
    };

    // animations.js registers optional effects on window.WeddingFX.
    // fx() calls one if it exists and returns its result (undefined otherwise),
    // so every feature still works when GSAP or animations.js fails to load.
    window.WeddingFX = window.WeddingFX || {};
    const fx = (name, ...args) => {
        const fn = window.WeddingFX[name];
        if (typeof fn !== 'function') return undefined;
        try { return fn(...args); } catch (err) { console.warn('[WeddingFX] ' + name, err); return undefined; }
    };

    window.WeddingConfig = CONFIG;

    /* ===== 3. MUSIC ===== */
    const Music = (() => {
        const audio = $('#bgMusic');
        const player = $('#musicPlayer');
        const btn = $('#musicBtn');
        const icon = btn.querySelector('i');
        const state = $('#musicState');
        const volume = $('#volume');
        let target = CONFIG.music.volume;
        let fadeTimer = null;

        if (audio.getAttribute('src') !== CONFIG.music.src) audio.src = CONFIG.music.src;
        audio.volume = target;
        $('#musicTitle').textContent = CONFIG.music.title;

        function render() {
            const playing = !audio.paused;
            player.classList.toggle('is-playing', playing);
            icon.className = playing ? 'fas fa-pause' : 'fas fa-play';
            btn.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
            btn.setAttribute('aria-pressed', String(playing));
            state.textContent = playing ? 'Now playing' : 'Paused';
        }

        function fadeIn() {
            clearInterval(fadeTimer);
            const steps = 20;
            let i = 0;
            audio.volume = 0;
            fadeTimer = setInterval(() => {
                i++;
                audio.volume = Math.min(target, target * (i / steps));
                if (i >= steps) clearInterval(fadeTimer);
            }, CONFIG.music.fadeInMs / steps);
        }

        function play(withFade) {
            player.classList.remove('is-nudge');
            if (withFade && !REDUCED) fadeIn(); else audio.volume = target;
            const p = audio.play();
            if (p && p.catch) {
                p.catch(() => {
                    // Autoplay blocked: draw attention to the play button instead.
                    clearInterval(fadeTimer);
                    audio.volume = target;
                    player.classList.add('is-nudge');
                });
            }
        }

        function pause() { clearInterval(fadeTimer); audio.pause(); }
        function toggle() { if (audio.paused) play(false); else pause(); }

        btn.addEventListener('click', toggle);
        volume.addEventListener('input', e => {
            target = parseFloat(e.target.value);
            clearInterval(fadeTimer);
            audio.volume = target;
        });
        audio.addEventListener('play', render);
        audio.addEventListener('pause', render);
        render();

        return { play, pause, toggle, audio };
    })();
    window.WeddingMusic = Music;

    /* ===== 4. COUNTDOWNS ===== */
    const Countdown = (() => {
        const hero = $('#heroCountdown');
        const flips = {};

        // Build the 4 layers of each split-flap digit.
        $$('.flip', hero).forEach(el => {
            el.innerHTML =
                '<div class="flip__half flip__half--top"><span>00</span></div>' +
                '<div class="flip__half flip__half--bottom"><span>00</span></div>' +
                '<div class="flip__half flip__half--top flip__flap"><span>00</span></div>' +
                '<div class="flip__half flip__half--bottom flip__flap"><span>00</span></div>';
            const s = el.querySelectorAll('span');
            flips[el.dataset.u] = { el, top: s[0], bottom: s[1], flapTop: s[2], flapBottom: s[3], value: null, timer: null };
        });

        function setFlip(f, value) {
            if (f.value === value) return;
            const old = f.value;
            f.value = value;
            clearTimeout(f.timer);

            // First paint, reduced motion or hidden tab: swap instantly.
            if (old === null || REDUCED || document.hidden) {
                f.top.textContent = f.bottom.textContent = f.flapTop.textContent = f.flapBottom.textContent = value;
                f.el.classList.remove('is-flipping');
                return;
            }
            f.top.textContent = value;          // revealed behind the falling flap
            f.bottom.textContent = old;         // still visible until the lower flap lands
            f.flapTop.textContent = old;        // falls away
            f.flapBottom.textContent = value;   // drops into place
            f.el.classList.remove('is-flipping');
            void f.el.offsetWidth;              // restart CSS animation
            f.el.classList.add('is-flipping');
            f.timer = setTimeout(() => {
                f.bottom.textContent = value;
                f.flapTop.textContent = value;
                f.el.classList.remove('is-flipping');
            }, 620);
        }

        function split(ms) {
            return {
                d: Math.floor(ms / 864e5),
                h: Math.floor(ms / 36e5) % 24,
                m: Math.floor(ms / 6e4) % 60,
                s: Math.floor(ms / 1e3) % 60
            };
        }

        function tick() {
            const now = Date.now();

            // Hero: count down to the next upcoming event.
            const next = CONFIG.events.find(ev => new Date(ev.start).getTime() > now);
            if (next) {
                const v = split(new Date(next.start).getTime() - now);
                Object.keys(flips).forEach(u => setFlip(flips[u], pad(v[u])));
                hero.setAttribute('aria-label', 'Countdown to the ' + next.label);
            } else {
                Object.keys(flips).forEach(u => setFlip(flips[u], '00'));
                hero.setAttribute('aria-label', 'The celebrations have begun');
            }
        }

        tick();
        setInterval(tick, 1000);
    })();

    /* ===== 6. COUPLE "READ MORE" ===== */
    (() => {
        const buttons = $$('.read-more');

        function check() {
            buttons.forEach(btn => {
                const q = document.getElementById(btn.getAttribute('aria-controls'));
                if (btn.getAttribute('aria-expanded') === 'true') return;
                btn.hidden = q.scrollHeight <= q.clientHeight + 2;
            });
        }

        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                const q = document.getElementById(btn.getAttribute('aria-controls'));
                const expand = btn.getAttribute('aria-expanded') !== 'true';
                q.classList.toggle('is-clamped', !expand);
                btn.setAttribute('aria-expanded', String(expand));
                btn.textContent = expand ? 'Read less' : 'Read more';
                fx('quoteToggle', q);
                if (window.ScrollTrigger) window.ScrollTrigger.refresh();
            });
        });

        check();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(check);
        window.addEventListener('resize', check);
    })();

    /* ===== 7. CALENDAR (.ics) ===== */
    (() => {
        const toICS = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
        const icsEsc = s => s.replace(/([,;\\])/g, '\\$1');

        $$('[data-ics]').forEach(btn => {
            btn.addEventListener('click', () => {
                const ev = CONFIG.events.find(e => e.id === btn.dataset.ics);
                if (!ev) return;
                const ics = [
                    'BEGIN:VCALENDAR',
                    'VERSION:2.0',
                    'PRODID:-//Shine and Sila//Wedding//EN',
                    'CALSCALE:GREGORIAN',
                    'BEGIN:VEVENT',
                    'UID:' + ev.id + '-shine-sila-2026@wedding',
                    'DTSTAMP:' + toICS(Date.now()),
                    'DTSTART:' + toICS(ev.start),
                    'DTEND:' + toICS(ev.end),
                    'SUMMARY:' + icsEsc(ev.title),
                    'LOCATION:' + icsEsc(ev.location),
                    'DESCRIPTION:' + icsEsc('We would love to celebrate with you! ' + location.href.split('#')[0]),
                    'BEGIN:VALARM',
                    'TRIGGER:-P1D',
                    'ACTION:DISPLAY',
                    'DESCRIPTION:' + icsEsc(ev.title + ' is tomorrow'),
                    'END:VALARM',
                    'END:VEVENT',
                    'END:VCALENDAR'
                ].join('\r\n');
                const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = 'shine-sila-' + ev.id + '-function.ics';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            });
        });
    })();

    /* ===== 9. GALLERY LIGHTBOX ===== */
    (() => {
        const items = $$('.gallery-item');
        const lb = $('#lightbox');
        const img = $('#lbImg');
        const counter = $('#lbCounter');
        let index = 0;
        let lastFocus = null;

        function show(i, dir) {
            index = (i + items.length) % items.length;
            const src = items[index].querySelector('img');
            img.src = src.currentSrc || src.src;
            img.alt = src.alt;
            counter.textContent = (index + 1) + ' / ' + items.length;
            if (dir) fx('lightboxChange', img, dir);
        }

        function open(i) {
            lastFocus = document.activeElement;
            show(i);
            lb.hidden = false;
            document.documentElement.classList.add('is-locked');
            fx('lightboxOpen', items[index].querySelector('img'), img, lb);
            $('#lbClose').focus({ preventScroll: true });
        }

        function close() {
            const finish = () => {
                lb.hidden = true;
                if (!document.getElementById('intro')) document.documentElement.classList.remove('is-locked');
                if (lastFocus) lastFocus.focus({ preventScroll: true });
            };
            if (!fx('lightboxClose', lb, finish)) finish();
        }

        items.forEach((it, i) => it.addEventListener('click', () => open(i)));
        $('#lbClose').addEventListener('click', close);
        $('#lbPrev').addEventListener('click', () => show(index - 1, -1));
        $('#lbNext').addEventListener('click', () => show(index + 1, 1));
        lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lightbox__figure')) close(); });

        document.addEventListener('keydown', e => {
            if (lb.hidden) return;
            if (e.key === 'Escape') close();
            else if (e.key === 'ArrowLeft') show(index - 1, -1);
            else if (e.key === 'ArrowRight') show(index + 1, 1);
            else if (e.key === 'Tab') {                 // keep focus inside the dialog
                const f = $$('button', lb);
                const first = f[0], last = f[f.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        });

        // Swipe on touch devices
        let sx = 0, sy = 0;
        lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
        lb.addEventListener('touchend', e => {
            const dx = e.changedTouches[0].clientX - sx;
            const dy = e.changedTouches[0].clientY - sy;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        }, { passive: true });
    })();

    /* ===== 11. SHARE ===== */
    (() => {
        const pageUrl = () => location.href.split('#')[0];
        const copyBtn = $('#shareCopy');
        const copyText = $('#copyText');
        let copyTimer;

        function copy(text) {
            if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
            return new Promise((resolve, reject) => {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                const ok = document.execCommand('copy');
                ta.remove();
                if (ok) resolve(); else reject(new Error('copy failed'));
            });
        }

        function copied() {
            copyBtn.classList.add('is-copied');
            copyText.textContent = 'Link Copied!';
            clearTimeout(copyTimer);
            copyTimer = setTimeout(() => {
                copyBtn.classList.remove('is-copied');
                copyText.textContent = 'Copy Link';
            }, 2000);
        }

        $('#shareWhatsApp').addEventListener('click', () => {
            window.open('https://wa.me/?text=' + encodeURIComponent(CONFIG.shareMessage + pageUrl()), '_blank', 'noopener');
        });

        copyBtn.addEventListener('click', () => {
            copy(pageUrl()).then(copied, () => window.prompt('Copy this link:', pageUrl()));
        });

        $('#shareInstagram').addEventListener('click', () => {
            const go = () => window.open('https://www.instagram.com/', '_blank', 'noopener');
            copy(pageUrl()).then(() => { copied(); go(); }, () => { window.prompt('Copy this link:', pageUrl()); go(); });
        });

        const native = $('#shareNative');
        if (navigator.share) {
            native.hidden = false;
            native.addEventListener('click', () => {
                navigator.share({ title: "Shine & Sila | We're Getting Married", text: CONFIG.shareMessage, url: pageUrl() }).catch(() => {});
            });
        }
    })();
})();
