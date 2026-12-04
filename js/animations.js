/* =========================================================
   Shine & Sila – Wedding Invitation
   animations.js – every motion effect lives here
   ---------------------------------------------------------
   0.  Setup, feature detection, helpers
   1.  FX particle engine (confetti / petals / hearts)
   2.  initIntro()          – preloader + envelope opening
   3.  initHero()           – hero entrance, Ken Burns, parallax
   4.  initPetals()         – ambient petals + gold sparkles
   4b. initAmbient()        – fireflies (minnaminungu) + a few jasmine blossoms
   5.  initScrollReveals()  – section-by-section reveals
   6.  initGalleryFX()      – tilt + lightbox FLIP
   7.  initFormFX()         – RSVP hearts, guestbook drop-in
   8.  initScrollUI()       – progress bar, navbar hide/show, back-to-top
   9.  initNavIndicator()   – sliding active-link underline
   10. initRipple()         – button ripple
   11. initCursor()         – custom cursor (desktop)
   12. Boot
   ---------------------------------------------------------
   If GSAP fails to load, nothing is ever hidden: the intro
   falls back to a simple fade and the content stays visible.
   ========================================================= */
(function () {
    'use strict';

    /* ===== 0. SETUP ===== */
    const W = window.WeddingFX = window.WeddingFX || {};
    const doc = document.documentElement;
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const rand = (a, b) => a + Math.random() * (b - a);

    const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const FINE = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const LOW = !FINE || (navigator.hardwareConcurrency || 8) <= 4 || window.innerWidth < 768;
    const HAS_GSAP = typeof window.gsap !== 'undefined';
    const HAS_ST = HAS_GSAP && typeof window.ScrollTrigger !== 'undefined';
    const Music = window.WeddingMusic;

    if (HAS_ST) { gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true }); }   // URL-bar show/hide must not re-layout
    if (HAS_GSAP) gsap.defaults({ ease: 'power3.out' });

    // Split text into words (kept together) of individually animatable characters.
    function splitChars(el) {
        if (el.dataset.split) return $$('.char', el);
        const text = el.textContent.trim();
        el.setAttribute('aria-label', text);
        el.textContent = '';
        text.split(' ').forEach((word, i, arr) => {
            const w = document.createElement('span');
            w.style.display = 'inline-block';
            w.style.whiteSpace = 'nowrap';
            w.setAttribute('aria-hidden', 'true');
            [...word].forEach(ch => {
                const c = document.createElement('span');
                c.className = 'char';
                c.textContent = ch;
                w.appendChild(c);
            });
            el.appendChild(w);
            if (i < arr.length - 1) el.appendChild(document.createTextNode(' '));
        });
        el.dataset.split = '1';
        return $$('.char', el);
    }

    // Disable CSS transitions on elements GSAP is driving; returns an "unlock" function.
    function guard(els) {
        els = [].concat(els).filter(Boolean);
        els.forEach(e => e.classList.add('gsap-anim'));
        return () => els.forEach(e => e.classList.remove('gsap-anim'));
    }

    // Prepare an SVG shape for a stroke "draw" animation; returns its length.
    function prepDraw(el, fallback) {
        let len = fallback || 1000;
        try { if (!fallback && el.getTotalLength) len = Math.ceil(el.getTotalLength()) + 2; } catch (e) { /* text etc. */ }
        el.style.strokeDasharray = len;
        el.style.strokeDashoffset = len;
        return len;
    }

    // One-shot scroll-triggered timeline.
    function onEnter(trigger, build, start) {
        if (!HAS_ST || !document.querySelector(trigger)) return null;
        const tl = gsap.timeline({ scrollTrigger: { trigger, start: start || 'top 82%', once: true } });
        build(tl);
        return tl;
    }

    /* ===== 1. FX PARTICLE ENGINE ===== */
    const FX = (() => {
        const canvas = $('#fxCanvas');
        if (!canvas) return { burst() {} };
        const ctx = canvas.getContext('2d');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const COLORS = {
            confetti: ['#C5A059', '#D4B483', '#E9CC8E', '#8B6A2E', '#FFFFFF', '#5C6B5A'],
            petal: ['#F2D4D7', '#EBC3C8', '#F7E4DC', '#E7B8BE'],
            heart: ['#C2707A', '#E8A0A8', '#D4B483', '#E8D5D0']
        };
        let parts = [];
        let raf = 0;

        function resize() {
            canvas.width = window.innerWidth * dpr;
            canvas.height = window.innerHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();
        window.addEventListener('resize', resize);

        function drawPetal(s) {
            ctx.beginPath();
            ctx.moveTo(0, -s);
            ctx.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.6, s * 0.7, 0, s);
            ctx.bezierCurveTo(-s * 0.6, s * 0.7, -s * 0.9, -s * 0.6, 0, -s);
            ctx.fill();
        }
        function drawHeart(s) {
            ctx.beginPath();
            ctx.moveTo(0, -s * 0.2);
            ctx.bezierCurveTo(0, -s * 0.5, -s * 0.5, -s * 0.5, -s * 0.5, -s * 0.2);
            ctx.bezierCurveTo(-s * 0.5, s * 0.1, 0, s * 0.3, 0, s * 0.5);
            ctx.bezierCurveTo(0, s * 0.3, s * 0.5, s * 0.1, s * 0.5, -s * 0.2);
            ctx.bezierCurveTo(s * 0.5, -s * 0.5, 0, -s * 0.5, 0, -s * 0.2);
            ctx.fill();
        }

        function tick() {
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            parts = parts.filter(p => p.life < p.ttl && p.y < window.innerHeight + 60 && p.y > -120);
            parts.forEach(p => {
                p.life++;
                p.vx *= p.drag;
                p.vy = p.vy * p.drag + p.g;
                p.x += p.vx + Math.sin(p.life * 0.05 + p.seed) * p.sway;
                p.y += p.vy;
                p.rot += p.vr;
                const fade = p.life > p.ttl * 0.7 ? 1 - (p.life - p.ttl * 0.7) / (p.ttl * 0.3) : 1;
                ctx.save();
                ctx.globalAlpha = Math.max(0, fade);
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.color;
                if (p.kind === 'confetti') {
                    ctx.scale(1, Math.cos(p.life * 0.18 + p.seed));
                    ctx.fillRect(-p.size / 2, -p.size * 0.22, p.size, p.size * 0.44);
                } else if (p.kind === 'petal') {
                    ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.cos(p.life * 0.06 + p.seed)));
                    drawPetal(p.size);
                } else {
                    drawHeart(p.size);
                }
                ctx.restore();
            });
            if (parts.length) raf = requestAnimationFrame(tick);
            else { raf = 0; ctx.clearRect(0, 0, window.innerWidth, window.innerHeight); }
        }

        function burst(x, y, opts) {
            if (REDUCED) return;
            const o = Object.assign({ count: 60, kinds: ['confetti'], power: 1 }, opts);
            const count = LOW ? Math.ceil(o.count / 2) : o.count;
            for (let i = 0; i < count; i++) {
                const kind = o.kinds[i % o.kinds.length];
                const a = rand(0, Math.PI * 2);
                const sp = rand(3, 10) * o.power;
                const p = {
                    kind, x, y,
                    vx: Math.cos(a) * sp,
                    vy: Math.sin(a) * sp - 4 * o.power,
                    g: 0.2, drag: 0.975, sway: 0,
                    rot: rand(0, 6.28), vr: rand(-0.2, 0.2),
                    size: rand(6, 11), seed: rand(0, 6.28),
                    life: 0, ttl: rand(110, 170),
                    color: COLORS[kind][Math.floor(Math.random() * COLORS[kind].length)]
                };
                if (kind === 'petal') { p.g = 0.06; p.drag = 0.96; p.sway = 0.8; p.size = rand(6, 10); p.vr = rand(-0.05, 0.05); }
                if (kind === 'heart') {
                    p.vx = rand(-2.5, 2.5) * o.power; p.vy = rand(-6, -2.5) * o.power;
                    p.g = -0.02; p.drag = 0.97; p.sway = 0.5; p.size = rand(10, 18); p.vr = rand(-0.03, 0.03); p.rot = rand(-0.3, 0.3);
                }
                parts.push(p);
            }
            if (!raf) raf = requestAnimationFrame(tick);
        }

        return { burst };
    })();
    W.burst = FX.burst;

    /* ===== 2. INTRO ===== */
    let heroStarted = false;
    let startHero = () => {};       // replaced by initHero()

    function initIntro() {
        const intro = $('#intro');
        if (!intro) { startHero(); return; }

        const preloader = $('#preloader');
        const fill = $('#preloaderFill');
        const stage = $('#introStage');
        const envelopeWrap = $('#envelopeWrap');
        const envelope = $('#envelope');
        const seal = $('#seal');
        const hint = $('#tapHint');
        let finished = false;

        doc.classList.add('is-locked');

        const setProgress = p => { fill.style.transform = 'scaleX(' + p + ')'; };

        function loadAssets() {
            const tasks = [];
            const img = $('#heroImg');
            tasks.push(new Promise(r => {
                if (img.complete && img.naturalWidth) r();
                else { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }
            }));
            const audio = $('#bgMusic');
            tasks.push(new Promise(r => {
                if (audio.readyState >= 3) r();
                else ['canplaythrough', 'loadeddata', 'error'].forEach(ev => audio.addEventListener(ev, r, { once: true }));
            }));
            if (document.fonts && document.fonts.ready) tasks.push(document.fonts.ready);
            let done = 0;
            tasks.forEach(t => t.then(() => setProgress(++done / tasks.length)));
            // Never wait forever (iOS won't preload audio before a tap).
            return Promise.race([Promise.all(tasks), wait(3500)]).then(() => setProgress(1));
        }

        function finish() {
            if (finished) return;
            finished = true;
            intro.remove();
            doc.classList.remove('is-locked');
            try { sessionStorage.setItem('introSeen', '1'); } catch (e) { /* private mode */ }
            if (HAS_ST) ScrollTrigger.refresh();
            startHero();
        }

        /* -- Fallback: no GSAP -- */
        if (!HAS_GSAP) {
            loadAssets().then(() => {
                preloader.style.display = 'none';
                intro.classList.add('is-ready');
            });
            const go = withMusic => {
                if (withMusic && Music) Music.play(true);
                intro.style.transition = 'opacity .6s';
                intro.style.opacity = '0';
                setTimeout(finish, 600);
            };
            envelope.addEventListener('click', () => go(true), { once: true });
            return;
        }

        const rings = $$('.monogram__ring', preloader);
        const monoText = $('.monogram__text', preloader);
        rings.forEach(r => prepDraw(r, Math.ceil(2 * Math.PI * parseFloat(r.getAttribute('r'))) + 2));
        prepDraw(monoText, 900);
        gsap.set(monoText, { fillOpacity: 0 });

        let seen = false;
        try { seen = sessionStorage.getItem('introSeen') === '1'; } catch (e) { /* ignore */ }

        /* -- Returning visitor: 1 s version -- */
        if (seen) {
            const tl = gsap.timeline();
            tl.to(rings, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut', stagger: 0.08 })
              .to(monoText, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' }, 0)
              .to(monoText, { fillOpacity: 1, duration: 0.25 }, 0.45);
            Promise.all([tl.then(), Promise.race([loadAssets(), wait(700)])]).then(() => {
                gsap.to(intro, { opacity: 0, duration: 0.4, ease: 'power2.inOut', onComplete: finish });
                if (Music) Music.play(true);       // may be blocked: the player then pulses
            });
            return;
        }

        /* -- Reduced motion: simple fades -- */
        if (REDUCED) {
            gsap.set([rings, monoText], { strokeDashoffset: 0, fillOpacity: 1 });
            loadAssets().then(() => {
                gsap.to(preloader, { autoAlpha: 0, duration: 0.4 });
                gsap.to(stage, { autoAlpha: 1, duration: 0.5, delay: 0.2 });
            });
            const go = withMusic => {
                if (withMusic && Music) Music.play(false);
                gsap.to(intro, { opacity: 0, duration: 0.5, onComplete: finish });
            };
            envelope.addEventListener('click', () => go(true), { once: true });
            return;
        }

        /* -- Full cinematic sequence -- */
        const flap = $('#envelopeFlap');
        const card = $('#inviteCard');
        const back = $('.envelope__back', envelope);
        const pocket = $('.envelope__pocket', envelope);
        const sealL = $('.seal__half--l', seal);
        const sealR = $('.seal__half--r', seal);
        const sealMono = $('.seal__mono', seal);
        const cardChars = $$('.js-split', card).flatMap(splitChars);
        const photo = $('.invite-card__photo', card);
        gsap.set(cardChars, { opacity: 0, y: 10 });
        gsap.set(photo, { opacity: 0, scale: 0.88 });
        gsap.set(stage, { autoAlpha: 0 });

        let bob = null;
        let opened = false;

        // Step 1 – monogram is drawn while assets load
        const draw = gsap.timeline();
        draw.to(rings, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', stagger: 0.15 })
            .to(monoText, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut' }, 0.1)
            .to(monoText, { fillOpacity: 1, duration: 0.4, ease: 'power2.out' }, 1.0);

        Promise.all([draw.then(), loadAssets()]).then(() => {
            // Step 2–3 – monogram out, envelope floats in
            gsap.timeline()
                .to('.monogram', { scale: 0.6, opacity: 0, duration: 0.5, ease: 'power2.in' })
                .to(['.preloader__bar', '.preloader__label'], { opacity: 0, duration: 0.3 }, 0)
                .set(preloader, { display: 'none' })
                .set(stage, { autoAlpha: 1 })
                .from(envelopeWrap, { y: () => window.innerHeight * 0.6, rotation: -4, opacity: 0, duration: 1.1, ease: 'power3.out' })
                .from(hint, { opacity: 0, y: 12, duration: 0.5, stagger: 0.1 }, '-=0.35')
                .add(() => {
                    bob = gsap.to(envelope, { y: -6, duration: 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1 });
                    seal.focus({ preventScroll: true });
                });
        });

        // Step 4–8 – the opening, after a tap
        function open() {
            if (opened) return;
            opened = true;
            if (bob) bob.kill();
            if (Music) Music.play(true);
            seal.disabled = true;
            seal.classList.add('is-broken');

            const tl = gsap.timeline();
            tl.to(hint, { opacity: 0, y: 10, duration: 0.3, ease: 'power2.in' })
              .to(envelope, { y: 0, duration: 0.3 }, 0)
              // seal cracks into two halves that fall away
              .to(sealMono, { opacity: 0, scale: 0.5, duration: 0.25, ease: 'power2.in' }, 0)
              .to(sealL, { x: -46, y: 110, rotation: -55, opacity: 0, duration: 0.75, ease: 'power2.in' }, 0.05)
              .to(sealR, { x: 46, y: 120, rotation: 50, opacity: 0, duration: 0.75, ease: 'power2.in' }, 0.05)
              // flap opens in 3D; goes behind the card at 90°
              .to(flap, { rotationX: 180, duration: 0.8, ease: 'power2.inOut' }, 0.4)
              .set(flap, { zIndex: 1 }, 0.8)
              // card slides up out of the pocket
              .to(card, { yPercent: () => (card.offsetHeight > card.offsetWidth ? -30 : -62), duration: 0.85, ease: 'power3.out' }, 1.15)
              .to(photo, { opacity: 1, scale: 1, duration: 0.7, ease: 'power3.out' }, 1.25)
              .to(cardChars, { opacity: 1, y: 0, duration: 0.45, stagger: 0.03, ease: 'power3.out' }, 1.45)
              .set(card, { zIndex: 8 }, 1.95)
              // envelope drops away, card grows to the centre of the screen
              .to([back, pocket, flap], { y: 70, opacity: 0, duration: 0.6, ease: 'power2.in' }, 1.95)
              .to(card, {
                  yPercent: 0,
                  y: () => {
                      const r = envelope.getBoundingClientRect();
                      return window.innerHeight / 2 - (r.top + card.offsetTop + card.offsetHeight / 2);
                  },
                  scale: () => Math.min(1.35, (window.innerWidth * 0.92) / card.offsetWidth, (window.innerHeight * 0.86) / card.offsetHeight),
                  duration: 0.9,
                  ease: 'power3.inOut'
              }, 1.95)
              .add(reveal, 3.0);
        }

        // Step 7 – circle wipe from the centre
        function reveal() {
            const hole = { r: 0 };
            const maxR = Math.hypot(window.innerWidth, window.innerHeight) / 2 + 40;
            const setHole = r => {
                const g = 'radial-gradient(circle at 50% 50%, transparent ' + r + 'px, #000 ' + (r + 1) + 'px)';
                intro.style.webkitMaskImage = g;
                intro.style.maskImage = g;
            };
            setTimeout(startHero, 150);
            gsap.timeline({ onComplete: finish })
                .to(card, { scale: '+=0.25', opacity: 0, duration: 0.8, ease: 'power2.inOut' }, 0)
                .to(hole, { r: maxR, duration: 0.9, ease: 'power2.inOut', onUpdate: () => setHole(hole.r) }, 0);
        }

        envelope.addEventListener('click', open);
    }

    /* ===== 3. HERO ===== */
    function initHero() {
        if (!HAS_GSAP) return;
        const img = $('#heroImg');
        const content = $('#heroContent');
        const amp = $('.hero-amp text');

        const tl = gsap.timeline({ paused: true });

        if (REDUCED) {
            tl.from(content, { opacity: 0, duration: 0.6 });
        } else {
            prepDraw(amp, 420);
            gsap.set(amp, { fillOpacity: 0 });
            const unlockNav = guard($$('.hero-actions .btn'));
            tl.eventCallback('onComplete', unlockNav);

            tl.fromTo(img,
                { scale: 1.15, filter: LOW ? 'none' : 'blur(8px)' },
                { scale: 1, filter: LOW ? 'none' : 'blur(0px)', duration: 2.5, ease: 'power3.out', clearProps: 'filter', onComplete: kenBurns }, 0)
              .from(content, { opacity: 0, y: 30, duration: 1 }, 0.2)
              .fromTo('#heroSubtitle', { letterSpacing: '0.05em', opacity: 0 }, { letterSpacing: '0.35em', opacity: 1, duration: 1.3 }, 0.35)
              .from('.hero-title .mask__inner', { yPercent: 115, duration: 1.1, stagger: 0.15 }, 0.5)
              .to(amp, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut' }, 0.65)
              .to(amp, { fillOpacity: 1, duration: 0.5, ease: 'power2.out' }, 1.45)
              .from('.hero-tagline', { opacity: 0, y: 12, duration: 0.8 }, 0.8)
              .from('.date-box', { rotationX: -90, opacity: 0, duration: 0.9, stagger: 0.15 }, 0.95)
              .from('.date-box__place', { opacity: 0, y: 8, duration: 0.6, stagger: 0.15 }, 1.3)
              .from('.hero-dates__sep', { scaleY: 0, duration: 0.6 }, 1.05)
              .from('#heroCountdown .flip', { yPercent: 120, opacity: 0, duration: 0.8, stagger: 0.08, ease: 'back.out(1.6)' }, 1.1)
              .from('.countdown__label', { opacity: 0, duration: 0.5, stagger: 0.05 }, 1.35)
              .from('.hero-actions .btn', { scale: 0.8, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'back.out(2)', clearProps: 'transform' }, 1.4)
              .from('.scroll-down', { opacity: 0, y: -10, duration: 0.6 }, 1.7);

            // Parallax (desktop only): on phones, scroll-linked transforms lag behind native touch
            // scrolling and make the photo jitter or leave gaps, so the hero just scrolls naturally there.
            if (HAS_ST && window.matchMedia('(min-width: 1024px) and (pointer: fine)').matches) {
                const hero = $('#home');
                gsap.to('#heroMedia', {
                    y: () => hero.offsetHeight * 0.5, ease: 'none',
                    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true }
                });
                gsap.to('.hero__inner', {
                    y: () => hero.offsetHeight * 0.2, ease: 'none',
                    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true }
                });
            }
        }

        function kenBurns() {
            if (REDUCED) return;
            gsap.to(img, { scale: 1.07, xPercent: -1.5, yPercent: -1, duration: 20, ease: 'sine.inOut', yoyo: true, repeat: -1 });
        }

        startHero = () => {
            if (heroStarted) return;
            heroStarted = true;
            tl.play();
        };
    }

    /* ===== 4. AMBIENT PETALS + SPARKLES ===== */
    function initPetals() {
        const canvas = $('#petalsCanvas');
        const hero = $('#home');
        if (!canvas || !hero || REDUCED) return;

        const ctx = canvas.getContext('2d');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const colors = ['#F2D4D7', '#EBC3C8', '#F7E4DC', '#E7B8BE', '#FBEFEA'];
        const nPetals = LOW ? 9 : 22;
        const nSparks = LOW ? 4 : 12;
        let w = 0, h = 0, raf = 0, running = false, visible = true;

        function resize() {
            w = hero.clientWidth;
            h = hero.clientHeight;
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();

        const newPetal = initial => ({
            x: rand(0, w), y: initial ? rand(-h * 0.3, h) : rand(-60, -20),
            s: rand(6, 11), vy: rand(0.35, 0.9), sway: rand(0.4, 1.1),
            ph: rand(0, 6.28), rot: rand(0, 6.28), vr: rand(-0.02, 0.02), flip: rand(0, 6.28),
            c: colors[Math.floor(Math.random() * colors.length)]
        });
        const petals = Array.from({ length: nPetals }, () => newPetal(true));
        const sparks = Array.from({ length: nSparks }, () => ({ x: rand(0, 1), y: rand(0, 0.85), r: rand(0.8, 2), ph: rand(0, 6.28), sp: rand(0.01, 0.03) }));

        function frame() {
            ctx.clearRect(0, 0, w, h);

            // gold sparkles: slow twinkle
            sparks.forEach(s => {
                s.ph += s.sp;
                const a = (Math.sin(s.ph) + 1) / 2;
                const x = s.x * w, y = s.y * h;
                ctx.fillStyle = '#D4B483';
                ctx.globalAlpha = a * 0.25;
                ctx.beginPath(); ctx.arc(x, y, s.r * 3.5, 0, Math.PI * 2); ctx.fill();
                ctx.globalAlpha = a * 0.9;
                ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
            });

            // petals: fall, sway, tumble
            petals.forEach(p => {
                p.ph += 0.015; p.flip += 0.03; p.rot += p.vr;
                p.y += p.vy;
                p.x += Math.sin(p.ph) * p.sway * 0.6;
                if (p.y > h + 20) Object.assign(p, newPetal(false));
                ctx.save();
                ctx.globalAlpha = 0.85;
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.flip)));
                ctx.fillStyle = p.c;
                ctx.beginPath();
                ctx.moveTo(0, -p.s);
                ctx.bezierCurveTo(p.s * 0.9, -p.s * 0.6, p.s * 0.6, p.s * 0.7, 0, p.s);
                ctx.bezierCurveTo(-p.s * 0.6, p.s * 0.7, -p.s * 0.9, -p.s * 0.6, 0, -p.s);
                ctx.fill();
                ctx.restore();
            });
            ctx.globalAlpha = 1;
            raf = requestAnimationFrame(frame);
        }

        const start = () => { if (!running) { running = true; raf = requestAnimationFrame(frame); } };
        const stop = () => { running = false; cancelAnimationFrame(raf); };
        const sync = () => (visible && !document.hidden ? start() : stop());

        if ('IntersectionObserver' in window) {
            new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(hero);
        }
        document.addEventListener('visibilitychange', sync);
        window.addEventListener('resize', resize);
        sync();
    }


    /* ===== 4b. AMBIENT: fireflies (minnaminungu) + a few jasmine blossoms. Kept deliberately sparse. ===== */
    function initAmbient() {
        if (REDUCED) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'fall-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const N_FLY = LOW ? 7 : 12;
        const N_JAS = LOW ? 2 : 3;
        const N_PET = LOW ? 10 : 16;
        const petalColors = ['#F2B8C2', '#EBA9B6', '#F5C9D0', '#E89CAB', '#F7D6DB'];
        let w = 0, h = 0, raf = 0, running = false;
        let lastScroll = window.scrollY, push = 0, t = 0;

        function resize() {
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();

        // Firefly: wanders on a slowly turning path and blinks on and off
        const makeFly = () => ({
            fly: true,
            x: rand(0, w), y: rand(0, h),
            r: rand(2.4, 3.8), sp: rand(0.25, 0.55),
            ang: rand(0, 6.28), angv: 0,
            tw: rand(0, 6.28), dtw: rand(0.018, 0.034)
        });
        // Jasmine: falls slowly
        const makeJas = initial => ({
            fly: false,
            x: rand(0, w), y: initial ? rand(-40, h) : rand(-90, -30),
            r: rand(6, 9), vy: rand(0.4, 0.75),
            sway: rand(0.3, 0.8), ph: rand(0, 6.28), dph: rand(0.008, 0.02),
            rot: rand(0, 6.28), vr: rand(-0.012, 0.012),
            flip: rand(0, 6.28), vf: rand(0.008, 0.02)
        });
        // Pink petal: drifts down all over the site
        const makePetal = initial => ({
            fly: false, petal: true,
            x: rand(0, w), y: initial ? rand(-40, h) : rand(-90, -30),
            r: rand(6, 10), vy: rand(0.5, 1.0),
            sway: rand(0.5, 1.1), ph: rand(0, 6.28), dph: rand(0.008, 0.02),
            rot: rand(0, 6.28), vr: rand(-0.02, 0.02),
            flip: rand(0, 6.28), vf: rand(0.02, 0.04),
            c: petalColors[Math.floor(Math.random() * petalColors.length)]
        });
        const items = [
            ...Array.from({ length: N_FLY }, makeFly),
            ...Array.from({ length: N_PET }, () => makePetal(true)),
            ...Array.from({ length: N_JAS }, () => makeJas(true))
        ];
        items.forEach((it, i) => { it.keep = i % 5 < 2; it.vis = 1; });   // 40% stay below the hero

        function drawPetal(it) {
            const r = it.r;
            ctx.globalAlpha = 0.85 * it.vis;
            ctx.rotate(it.rot);
            ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(it.flip)));
            ctx.fillStyle = it.c;
            ctx.beginPath();
            ctx.moveTo(0, -r);
            ctx.bezierCurveTo(r * 0.9, -r * 0.6, r * 0.6, r * 0.7, 0, r);
            ctx.bezierCurveTo(-r * 0.6, r * 0.7, -r * 0.9, -r * 0.6, 0, -r);
            ctx.fill();
        }

        function drawFly(it) {
            const b = (0.12 + 0.88 * Math.pow(Math.max(0, Math.sin(it.tw)), 3)) * it.vis;   // blink
            const R = it.r * 5;
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
            g.addColorStop(0, 'rgba(240, 180, 40, ' + (0.8 * b).toFixed(3) + ')');
            g.addColorStop(0.4, 'rgba(225, 160, 30, ' + (0.3 * b).toFixed(3) + ')');
            g.addColorStop(1, 'rgba(225, 160, 30, 0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255, 244, 185, ' + (0.35 + 0.65 * b).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(0, 0, it.r * 0.6, 0, Math.PI * 2); ctx.fill();
        }

        // Small jasmine: five slim cream petals, golden centre
        function drawJasmine(it) {
            const r = it.r;
            ctx.globalAlpha = 0.95 * it.vis;
            ctx.rotate(it.rot);
            ctx.scale(1, 0.5 + 0.5 * Math.abs(Math.cos(it.flip)));
            ctx.fillStyle = '#FFFDF6';
            ctx.strokeStyle = 'rgba(197, 160, 89, 0.7)';
            ctx.lineWidth = 0.9;
            for (let i = 0; i < 5; i++) {
                ctx.save();
                ctx.rotate(i * Math.PI * 2 / 5);
                ctx.beginPath();
                ctx.ellipse(0, -r * 0.55, r * 0.3, r * 0.62, 0, 0, Math.PI * 2);
                ctx.fill(); ctx.stroke();
                ctx.restore();
            }
            ctx.fillStyle = '#D4B483';
            ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
        }

        function frame() {
            t += 0.004;
            const sy = window.scrollY;
            push = push * 0.92 + (sy - lastScroll) * 0.04;
            push = Math.max(-6, Math.min(6, push));
            lastScroll = sy;
            const wind = Math.sin(t) * 0.2;
            const away = sy > h * 0.6;                       // scrolled past the opening screen

            ctx.clearRect(0, 0, w, h);
            items.forEach((it, i) => {
                it.vis += (((!away || it.keep) ? 1 : 0) - it.vis) * 0.04;
                if (it.fly) {
                    it.tw += it.dtw;
                    it.angv += (rand(-1, 1) * 0.012 - it.angv * 0.06);   // smooth wandering
                    it.ang += it.angv;
                    it.x += Math.cos(it.ang) * it.sp;
                    it.y += Math.sin(it.ang) * it.sp - 0.08 + push * 0.3;
                    if (it.x < -20) it.x = w + 20; else if (it.x > w + 20) it.x = -20;
                    if (it.y < -20) it.y = h + 20; else if (it.y > h + 20) it.y = -20;
                } else {
                    it.ph += it.dph; it.rot += it.vr; it.flip += it.vf;
                    it.y += it.vy + push * 0.5;
                    it.x += Math.sin(it.ph) * it.sway * 0.6 + wind;
                    if (it.y > h + 40 || it.y < -140) items[i] = Object.assign(it, it.petal ? makePetal(false) : makeJas(false));
                    if (it.x > w + 30) it.x = -30; else if (it.x < -30) it.x = w + 30;
                }
                if (it.vis < 0.02) return;
                ctx.save();
                ctx.translate(it.x, it.y);
                if (it.fly) drawFly(it); else if (it.petal) drawPetal(it); else drawJasmine(it);
                ctx.restore();
            });
            raf = requestAnimationFrame(frame);
        }

        const start = () => { if (!running) { running = true; lastScroll = window.scrollY; raf = requestAnimationFrame(frame); } };
        const stop = () => { running = false; cancelAnimationFrame(raf); };
        document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
        window.addEventListener('resize', resize);
        start();
    }

    /* ===== 5. SCROLL REVEALS ===== */
    function initScrollReveals() {
        if (!HAS_ST) return;

        // Reduced motion: plain opacity fades only
        if (REDUCED) {
            $$('.section-header, .profile-card, .couple-heart, .event-timeline, .event-card, .card-form, .gallery-item, .wish-card, .share, .footer > *')
                .forEach(el => gsap.from(el, { opacity: 0, duration: 0.6, scrollTrigger: { trigger: el, start: 'top 92%', once: true } }));
            return;
        }

        /* -- Section headers: masked h2, growing divider -- */
        $$('.section-header').forEach(header => {
            const h2 = $('h2', header);
            h2.innerHTML = '<span class="mask"><span class="mask__inner">' + h2.innerHTML + '</span></span>';
            const tl = gsap.timeline({ scrollTrigger: { trigger: header, start: 'top 85%', once: true } });
            tl.from($('.ornament', header), { scale: 0, opacity: 0, duration: 0.7, ease: 'back.out(2)' })
              .from($('.mask__inner', header), { yPercent: 110, duration: 1 }, 0.1)
              .from($('.divider', header), { scaleX: 0, duration: 0.9, ease: 'power2.inOut' }, 0.35)
              .from($('p', header), { opacity: 0, y: 14, duration: 0.8 }, 0.5);
        });

        /* -- Arch dividers: open outward from the centre -- */
        $$('.wave-divider').forEach(div => {
            gsap.from(div, {
                clipPath: 'inset(0% 50% 0% 50%)', duration: 1.5, ease: 'power2.inOut', clearProps: 'clipPath',
                scrollTrigger: { trigger: div.closest('.section'), start: 'top 95%', once: true }
            });
        });

        /* -- Couple -- */
        const RING = Math.ceil(2 * Math.PI * 96) + 2;
        $$('.profile-card').forEach(card => {
            const left = card.dataset.side === 'left';
            const unlock = guard([card, $('.btn', card)]);
            const ring = $('.portrait__ring circle', card);
            prepDraw(ring, RING);
            gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 82%', once: true } })
                .from(card, { x: left ? -80 : 80, opacity: 0, duration: 1.1 })
                .fromTo($('.portrait__img', card), { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(50% at 50% 50%)', duration: 1.1, clearProps: 'clipPath' }, 0.3)
                .to(ring, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' }, 0.25)
                .from([$('h3', card), $('.profile-role', card), $('.quote-wrap', card), $('.btn', card)], { opacity: 0, y: 16, duration: 0.7, stagger: 0.08, clearProps: 'transform,opacity' }, 0.5)
                .add(() => { unlock(); gsap.set(card, { clearProps: 'transform,opacity' }); });
        });

        const heartIcon = $('.couple-heart__icon');
        if (heartIcon) {
            gsap.timeline({ scrollTrigger: { trigger: '#coupleHeart', start: 'top 85%', once: true } })
                .from(heartIcon, { scale: 0, rotation: -30, duration: 0.8, ease: 'back.out(2)' })
                .from('.couple-heart__line', { opacity: 0, duration: 0.6 }, 0.2)
                .add(heartBeat, 0.8);
            heartIcon.addEventListener('mouseenter', heartBeat);
        }

        /* -- Events: unfolding cards -- */

        $$('.event-card').forEach((card, i) => {
            const unlock = guard([card, ...$$('.event-actions .btn', card)]);
            gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 85%', once: true } })
                .from(card, { rotationY: -90, opacity: 0, duration: 1.2, delay: window.innerWidth >= 860 ? i * 0.25 : 0 })
                .from($('.event-date', card), { scale: 0.7, opacity: 0, duration: 0.7, ease: 'back.out(1.8)' }, '-=0.6')
                .from($$('.event-detail i', card), { scale: 0, opacity: 0, duration: 0.5, ease: 'back.out(2)', stagger: 0.1 }, '-=0.55')
                .from($$('.event-detail > div', card), { x: 24, opacity: 0, duration: 0.6, stagger: 0.1 }, '<0.1')
                .from($$('.event-actions .btn', card), { y: 16, opacity: 0, duration: 0.5, stagger: 0.06, clearProps: 'transform,opacity' }, '-=0.3')
                .add(() => { unlock(); gsap.set(card, { clearProps: 'transform,opacity' }); });
        });

        /* -- RSVP / guestbook forms + share block -- */
        ['.share'].forEach(sel => {
            onEnter(sel, tl => tl.from(sel, { y: 60, opacity: 0, duration: 1 }), 'top 88%');
        });

        /* -- Gallery: photos are "tossed" onto the page one after another -- */
        const photos = $$('.gallery-item');
        if (photos.length) {
            const unlock = guard(photos);
            gsap.timeline({ scrollTrigger: { trigger: '#gallery-grid', start: 'top 85%', once: true } })
                .from(photos, {
                    y: 110, x: i => (i % 2 ? 60 : -60), rotation: i => (i % 2 ? 14 : -14),
                    scale: 0.8, opacity: 0, duration: 1.2, stagger: 0.18, ease: 'back.out(1.4)'
                })
                .add(() => { unlock(); gsap.set(photos, { clearProps: 'transform,opacity' }); });
        }

        /* -- Guestbook: existing wishes fade in -- */
        onEnter('#wishesList', tl => tl.from('#wishesList > *', { y: 24, opacity: 0, duration: 0.6, stagger: 0.08, clearProps: 'transform,opacity' }), 'top 90%');

        /* -- Footer: vine, script names written on -- */
        const stem = $('.vine-stem');
        const leaves = $$('.vine-leaf');
        const names = $('.footer__names text');
        if (stem && names) {
            prepDraw(stem);
            prepDraw(names, 1600);
            gsap.set(names, { fillOpacity: 0 });
            gsap.timeline({ scrollTrigger: { trigger: '.footer', start: 'top 88%', once: true } })
                .to(stem, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' })
                .from(leaves, { scale: 0, transformOrigin: '50% 50%', duration: 0.5, stagger: 0.1, ease: 'back.out(2)' }, 0.4)
                .to(names, { strokeDashoffset: 0, duration: 2.2, ease: 'power2.inOut' }, 0.2)
                .to(names, { fillOpacity: 1, duration: 0.8, ease: 'power2.out' }, 1.8)
                .from('.footer > p', { opacity: 0, y: 12, duration: 0.6, stagger: 0.12 }, 1.2);
        }
    }

    // Heart between the couple cards: two beats, then three floating hearts.
    function heartBeat() {
        const icon = $('.couple-heart__icon');
        if (!icon || !HAS_GSAP || REDUCED) return;
        if (icon._beating) return;
        icon._beating = true;
        gsap.timeline({ onComplete: () => { icon._beating = false; } })
            .to(icon, { scale: 1.25, duration: 0.16, ease: 'power2.out' })
            .to(icon, { scale: 1, duration: 0.22, ease: 'power2.in' })
            .to(icon, { scale: 1.18, duration: 0.16, ease: 'power2.out' })
            .to(icon, { scale: 1, duration: 0.3, ease: 'power2.inOut' });
        for (let i = 0; i < 3; i++) {
            const h = document.createElement('i');
            h.className = 'fas fa-heart float-heart';
            icon.appendChild(h);
            gsap.fromTo(h,
                { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: 0.5, opacity: 0.9 },
                { x: rand(-34, 34), y: rand(-90, -60), scale: rand(0.9, 1.3), opacity: 0, duration: 1.6, delay: 0.25 + i * 0.2, ease: 'power2.out', onComplete: () => h.remove() });
        }
    }

    /* ===== 6. GALLERY FX ===== */
    function initGalleryFX() {
        // 3D tilt following the cursor (desktop)
        if (FINE && !REDUCED) {
            $$('.gallery-item').forEach(it => {
                it.addEventListener('mousemove', e => {
                    const r = it.getBoundingClientRect();
                    const px = (e.clientX - r.left) / r.width - 0.5;
                    const py = (e.clientY - r.top) / r.height - 0.5;
                    it.style.transform = 'perspective(900px) rotateX(' + (-py * 12).toFixed(2) + 'deg) rotateY(' + (px * 12).toFixed(2) + 'deg)';
                });
                it.addEventListener('mouseleave', () => { it.style.transform = ''; });
            });
        }

        if (!HAS_GSAP) return;

        // FLIP: the clicked thumbnail grows into the full view
        W.lightboxOpen = (thumb, img, lb) => {
            gsap.killTweensOf([lb, img]);
            gsap.set(lb, { opacity: 1 });
            gsap.fromTo(lb, { backgroundColor: 'rgba(22, 26, 21, 0)' }, { backgroundColor: 'rgba(22, 26, 21, 0.94)', duration: 0.45, ease: 'power2.out', clearProps: 'backgroundColor' });
            gsap.from(['.lightbox__close', '.lightbox__nav', '.lightbox__counter'], { opacity: 0, duration: 0.4, delay: 0.35, clearProps: 'opacity' });
            if (REDUCED) { gsap.from(img, { opacity: 0, duration: 0.3 }); return; }

            const run = () => {
                const from = thumb.getBoundingClientRect();
                const to = img.getBoundingClientRect();
                if (!to.width || !from.width) return;
                gsap.fromTo(img,
                    { x: from.left - to.left, y: from.top - to.top, scaleX: from.width / to.width, scaleY: from.height / to.height, transformOrigin: '0 0' },
                    { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.65, ease: 'power3.inOut', clearProps: 'transform,transformOrigin' });
            };
            if (img.complete && img.naturalWidth) run();
            else { gsap.set(img, { opacity: 0 }); img.addEventListener('load', () => { gsap.set(img, { opacity: 1 }); run(); }, { once: true }); }
        };

        W.lightboxChange = (img, dir) => {
            gsap.fromTo(img, { opacity: 0, x: dir * 50 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power3.out', clearProps: 'transform,opacity' });
        };

        W.lightboxClose = (lb, done) => {
            gsap.to(lb, { opacity: 0, duration: 0.3, ease: 'power2.in', onComplete: () => { gsap.set(lb, { clearProps: 'opacity' }); done(); } });
            return true;
        };
    }

    /* ===== 7. FORM FX ===== */
    function initFormFX() {
        // RSVP sent: burst of hearts from the button (check-mark is drawn in CSS)
        W.rsvpSent = btn => {
            const r = btn.getBoundingClientRect();
            FX.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 26, kinds: ['heart', 'heart', 'confetti'], power: 0.8 });
        };

        if (!HAS_GSAP) return;

        // Guestbook: new wish drops in, others slide down (FLIP)
        W.wishAdd = (list, el, insert) => {
            const kids = [...list.children];
            const before = new Map(kids.map(k => [k, k.getBoundingClientRect().top]));
            insert();
            if (REDUCED) { gsap.from(el, { opacity: 0, duration: 0.4 }); return true; }
            kids.forEach(k => {
                if (!k.isConnected) return;
                const dy = before.get(k) - k.getBoundingClientRect().top;
                if (dy) gsap.from(k, { y: dy, duration: 0.7, ease: 'power3.out', clearProps: 'transform' });
            });
            gsap.from(el, { y: -50, opacity: 0, scale: 0.95, duration: 0.9, ease: 'back.out(1.6)', clearProps: 'transform,opacity' });
            return true;
        };
    }

    /* ===== 8. SCROLL UI ===== */
    function initScrollUI() {
        const bar = $('#scrollProgress');
        const top = $('#toTop');
        const music = $('#musicPlayer');
        const ring = $('#toTopRing');
        const C = 2 * Math.PI * 21;
        let ticking = false;

        ring.style.strokeDasharray = C;

        function update() {
            ticking = false;
            const y = window.scrollY;
            const max = doc.scrollHeight - window.innerHeight;
            const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;

            bar.style.transform = 'scaleX(' + p + ')';
            ring.style.strokeDashoffset = C * (1 - p);
            top.classList.toggle('is-visible', y > 600);
            // music button stays out of the way on the opening (hero) screen
            if (music) music.classList.toggle('is-away', y < window.innerHeight * 0.6);
        }

        window.addEventListener('scroll', () => {
            if (!ticking) { ticking = true; requestAnimationFrame(update); }
        }, { passive: true });
        window.addEventListener('resize', update);
        update();

        top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }));
    }

    /* ===== 9. NAV INDICATOR ===== */
    function initNavIndicator() {
        const ind = $('#navIndicator');
        if (!ind) return;
        let active = $('.nav-links a.is-active');

        function place() {
            if (!active) return;
            ind.style.transform = 'translateX(' + active.offsetLeft + 'px) scaleX(' + (active.offsetWidth / 100) + ')';
        }

        W.navActive = a => { active = a; place(); };
        window.addEventListener('resize', place);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
        place();
    }

    /* ===== 10. RIPPLE ===== */
    function initRipple() {
        if (REDUCED) return;
        document.addEventListener('pointerdown', e => {
            const btn = e.target.closest('.btn');
            if (!btn || btn.id === 'shareCopy') return;
            const r = btn.getBoundingClientRect();
            const size = Math.max(r.width, r.height);
            const s = document.createElement('span');
            s.className = 'ripple';
            s.style.width = s.style.height = size + 'px';
            s.style.left = (e.clientX - r.left - size / 2) + 'px';
            s.style.top = (e.clientY - r.top - size / 2) + 'px';
            btn.appendChild(s);
            setTimeout(() => s.remove(), 700);
        });
    }

    /* ===== 11. CUSTOM CURSOR ===== */
    function initCursor() {
        if (!FINE || REDUCED) return;
        const dot = $('#cursorDot');
        const ring = $('#cursorRing');
        if (!dot || !ring) return;
        doc.classList.add('has-cursor');

        let mx = -100, my = -100, rx = -100, ry = -100;
        let raf = 0;

        function loop() {
            rx += (mx - rx) * 0.18;
            ry += (my - ry) * 0.18;
            ring.style.transform = 'translate(' + rx + 'px,' + ry + 'px)';
            raf = (Math.abs(mx - rx) > 0.1 || Math.abs(my - ry) > 0.1) ? requestAnimationFrame(loop) : 0;
        }

        window.addEventListener('mousemove', e => {
            mx = e.clientX; my = e.clientY;
            if (!doc.classList.contains('cursor-on')) { rx = mx; ry = my; doc.classList.add('cursor-on'); }
            dot.style.transform = 'translate(' + mx + 'px,' + my + 'px)';
            if (!raf) raf = requestAnimationFrame(loop);
        }, { passive: true });

        document.addEventListener('mouseover', e => {
            ring.classList.toggle('is-hover', !!e.target.closest('a, button, label, select, .gallery-item, img'));
        });
        document.addEventListener('mouseleave', () => doc.classList.remove('cursor-on'));
    }

    /* ===== 12. BOOT ===== */
    initHero();
    initScrollReveals();
    initGalleryFX();
    initFormFX();
    initPetals();
    initAmbient();
    initScrollUI();
    initNavIndicator();
    initRipple();
    initCursor();
    initIntro();               // last: it calls startHero() when done

    // Re-measure trigger positions once fonts and images have settled.
    if (HAS_ST) {
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
        window.addEventListener('load', () => ScrollTrigger.refresh());
    }
})();
