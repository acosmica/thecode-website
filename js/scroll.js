(function () {
  const hero = document.getElementById('hero');
  const root = document.documentElement;
  const stickyWrap = hero ? hero.querySelector('.sticky-wrap') : null;
  const textVideo = document.getElementById('textVideo');
  const bgVideo = document.getElementById('bgVideo');
  const squareVideo = document.getElementById('squareVideo');
  if (!hero) return;

  // Force the browser to start downloading the video immediately, regardless of
  // preload heuristics. All three share the same URL so only one network request fires.
  [textVideo, squareVideo, bgVideo].forEach(v => { if (v) v.load(); });

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const easeIn = (t) => t * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 2);

  function getLogoWidthVw() {
    return window.innerWidth < 768 ? 80 : 50;
  }
  const BASE_CX_FACTOR = (696 - 560) / 1120;
  const BASE_SQUARE_FACTOR = 146.1 / 1120;

  // Phase boundaries (scroll progress 0..1). Hero is 600vh, scrollable ~500vh.
  // Values chosen so absolute scroll distances for the existing thecode animation
  // stay similar to before (37.5/112.5/212.5vh) while leaving room for the phrase.
  const A_END = 0.075;         // text grows + square starts detaching here
  const B_END = 0.225;         // mask scale transition end (text fade soon after)
  const MASK_GROW_END = 0.40;  // mask reaches max size; full video revealed
  const SQUARE_FINAL_END = 0.46;  // square fully at final position — after thecode is out of view
  const PHRASE_START = 0.40;   // phrase begins right as video reveal completes (earlier)
  const PHRASE_END = 1.0;      // phrase animation runs all the way to end of hero

  // Mask scale (multiplier on baseline mask-size)
  const SCALE_AT_A_END = 2.0;  // text width = 2 * 50vw = 100vw (covers window)
  const SCALE_AT_B_END = 3.0;  // text width = 150vw (= window + 50% wider — text-fade threshold)
  const SCALE_MAX = 6.0;       // text well beyond viewport; bg-video has fully revealed by now

  // Text-mask layer fades only above this threshold; bg-video fades in over same window
  const FADE_START_VW = 150;   // mask width at which text shape begins to dissolve
  const FADE_END_VW   = 260;   // mask width at which text is gone, full video visible

  // Final square state (lower-right corner, 80x80 px)
  const FINAL_SQUARE_PX = 80;
  const FINAL_MARGIN_PX = 32;  // distance from viewport edge
  const FINAL_ROTATE_DEG = 1080;  // clockwise (positive)
  function getFinalCxVw() {
    return (window.innerWidth / 2 - FINAL_SQUARE_PX / 2 - FINAL_MARGIN_PX) / window.innerWidth * 100;
  }
  function getFinalCyVh() {
    return (window.innerHeight / 2 - FINAL_SQUARE_PX / 2 - FINAL_MARGIN_PX) / window.innerHeight * 100;
  }

  // ---- Video bootstrap & sync ----
  // textVideo is the single decode source. squareVideo and bgVideo consume its
  // captureStream() so the browser only decodes the file once — no decoder-budget
  // stalls and perfect sync with zero drift. Safari fallback plays separately.
  let allVideosStarted = false;
  let usingCaptureStream = false;
  let scrollHintTimeout = null;

  function startAllVideosIfNeeded() {
    if (allVideosStarted) return;
    allVideosStarted = true;
    try {
      textVideo.currentTime = 0;
      textVideo.play().catch(() => {});

      if (typeof textVideo.captureStream === 'function') {
        usingCaptureStream = true;
        const stream = textVideo.captureStream();
        [squareVideo, bgVideo].forEach(v => {
          if (!v) return;
          v.srcObject = stream;
          v.play().catch(() => {});
        });
      } else {
        // Safari: play each independently and keep them synced manually
        [squareVideo, bgVideo].forEach(v => {
          if (!v) return;
          v.currentTime = 0;
          v.play().catch(() => {});
        });
      }
    } catch (e) {}
  }

  function playInitialScrollHint(onComplete) {
    if (!stickyWrap) return;
    if (window.scrollY > 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    stickyWrap.classList.add('scroll-hint-active');
    stickyWrap.addEventListener('animationend', function handleHintEnd() {
      stickyWrap.classList.remove('scroll-hint-active');
      stickyWrap.removeEventListener('animationend', handleHintEnd);
      if (typeof onComplete === 'function') onComplete();
    });
  }

  function clearScrollHintLoop() {
    if (scrollHintTimeout) {
      clearTimeout(scrollHintTimeout);
      scrollHintTimeout = null;
    }
    if (stickyWrap) stickyWrap.classList.remove('scroll-hint-active');
  }

  function scheduleScrollHintBurst(delayMs) {
    clearScrollHintLoop();
    scrollHintTimeout = window.setTimeout(function runBurst() {
      if (!stickyWrap) return;
      if (window.scrollY > 2) {
        clearScrollHintLoop();
        return;
      }
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      playInitialScrollHint(function queueNextCycle() {
        scrollHintTimeout = window.setTimeout(function nextCycle() {
          scheduleScrollHintBurst(0);
        }, 10000);
      });
    }, delayMs);
  }

  function restartScrollHintLoop() {
    if (!stickyWrap) return;
    if (window.scrollY > 2) {
      clearScrollHintLoop();
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    scheduleScrollHintBurst(5000);
  }

  // Only needed for the Safari fallback path
  function syncAllVideos() {
    if (!allVideosStarted || usingCaptureStream || !textVideo) return;
    const t = textVideo.currentTime;
    [squareVideo, bgVideo].forEach(v => {
      if (!v) return;
      try {
        if (v.paused) v.play().catch(() => {});
        if (Math.abs(v.currentTime - t) > 0.5) v.currentTime = t;
      } catch (e) {}
    });
  }
  setInterval(syncAllVideos, 1000);

  let ticking = false;

  function update() {
    ticking = false;

    const rect = hero.getBoundingClientRect();
    const scrollable = hero.offsetHeight - window.innerHeight;
    const scrolled = clamp(-rect.top, 0, scrollable);
    const p = scrollable > 0 ? scrolled / scrollable : 0;

    const logoVw = getLogoWidthVw();

    // ===== Freeze "thecode" at the midpoint between the video's end and the
    // subtitle's start. The phrase is normally fixed at bottom:10vh of the
    // viewport; once the hero animation is complete we translate it so its
    // center sits at that midpoint document Y, then let it scroll with the page.
    // Done FIRST — before the square block below reads #phraseOGap's rect — so the
    // square targets the slot at this frame's phrase position, not last frame's.
    // A stale read here is what made the word and the square drift apart. =====
    const phraseEl = document.getElementById('phrase');
    const subtitleEl = document.querySelector('.hero-subtitle');
    let phraseAnchorTyPx = 0;
    if (phraseEl && subtitleEl) {
      const scrollY = window.scrollY;
      const winH = window.innerHeight;
      const heroBottomDocY = hero.getBoundingClientRect().bottom + scrollY;
      const subtitleTopDocY = subtitleEl.getBoundingClientRect().top + scrollY;
      const midpointDocY = (heroBottomDocY + subtitleTopDocY) / 2;

      const phraseH = phraseEl.offsetHeight;
      const phraseFixedTopPx = winH - winH * 0.10 - phraseH;        // bottom:10vh top edge
      const phraseCurrentDocY = scrollY + phraseFixedTopPx;
      const phraseTargetTopDocY = midpointDocY - phraseH / 2;       // center on midpoint
      const fullAnchorTy = phraseTargetTopDocY - phraseCurrentDocY;

      // Transition zone right after the hero scroll completes (50vh of scroll)
      const heroEndScroll = hero.offsetHeight - winH;
      const transitionZone = winH * 0.5;
      const overshoot = scrollY - heroEndScroll;
      const tProg = clamp(overshoot / transitionZone, 0, 1);
      phraseAnchorTyPx = lerp(0, fullAnchorTy, easeInOut(tProg));
    }
    root.style.setProperty('--phrase-anchor-ty', phraseAnchorTyPx.toFixed(2) + 'px');

    // ===== Compute mask scale based on phase =====
    let currentScale;
    if (p <= A_END) {
      const a = p / A_END;
      currentScale = lerp(1, SCALE_AT_A_END, easeOut(a));
    } else if (p <= B_END) {
      const b = (p - A_END) / (B_END - A_END);
      currentScale = lerp(SCALE_AT_A_END, SCALE_AT_B_END, easeInOut(b));
    } else if (p <= MASK_GROW_END) {
      const c = (p - B_END) / (MASK_GROW_END - B_END);
      currentScale = lerp(SCALE_AT_B_END, SCALE_MAX, easeIn(c));
    } else {
      currentScale = SCALE_MAX;
    }

    const maskSizeVw = logoVw * currentScale;

    // ===== White fill on text — fades during phase A (white -> transparent reveals video through mask) =====
    const a = clamp(p / A_END, 0, 1);
    const ae = easeOut(a);
    const whiteTextOpacity = 1 - ae;

    // ===== Text mask layer (the video container): hidden initially; reveals through phase A as
    // white-difference layer fades. Later fades back to 0 when mask exceeds 1.5x window width. =====
    const fadeT = clamp((maskSizeVw - FADE_START_VW) / (FADE_END_VW - FADE_START_VW), 0, 1);
    const textLayerOpacity = ae * (1 - fadeT);
    const bgVideoOpacity = fadeT;

    // ===== Menu fades in as soon as the thecode text has fully disappeared =====
    const menuOpacity = clamp((fadeT - 0.85) / 0.15, 0, 1);

    // Start all three videos together the moment white text begins to fade
    if (p > 0) startAllVideosIfNeeded();

    // ===== Square =====
    // Phase A: tracks text scale/position, white fades 1->0, video layer fades 0->1 (mirrors text)
    // Phase B: detaches to corner, rotates; white fades back 0->1, video fades back 1->0
    // After B: white solid square at corner (video hidden)
    let sqW_vw, sqCx_vw, sqCy_vw, sqRotate, whiteSqOpacity, squareLayerOpacity;
    const finalW_vw = FINAL_SQUARE_PX / window.innerWidth * 100;
    const finalCx = getFinalCxVw();
    const finalCy = getFinalCyVh();

    if (p <= A_END) {
      sqW_vw = logoVw * BASE_SQUARE_FACTOR * currentScale;
      sqCx_vw = logoVw * BASE_CX_FACTOR * currentScale;
      sqCy_vw = 0;
      sqRotate = 0;
      whiteSqOpacity = whiteTextOpacity;
      squareLayerOpacity = ae;
    } else if (p <= SQUARE_FINAL_END) {
      const b = (p - A_END) / (SQUARE_FINAL_END - A_END);
      const be = easeInOut(b);
      const startW = logoVw * BASE_SQUARE_FACTOR * SCALE_AT_A_END;
      const startCx = logoVw * BASE_CX_FACTOR * SCALE_AT_A_END;
      sqW_vw = lerp(startW, finalW_vw, be);
      sqCx_vw = lerp(startCx, finalCx, be);
      sqCy_vw = lerp(0, finalCy, be);
      sqRotate = lerp(0, FINAL_ROTATE_DEG, be);
      whiteSqOpacity = be;
      squareLayerOpacity = 1 - be;
    } else {
      sqW_vw = finalW_vw;
      sqCx_vw = finalCx;
      sqCy_vw = finalCy;
      sqRotate = FINAL_ROTATE_DEG;
      whiteSqOpacity = 1;
      squareLayerOpacity = 0;

      // ===== Square slides from corner to the "o" slot in the phrase's "code" =====
      // Slide starts as the line collapse begins and finishes during the final tightening.
      // Mapped to phrase sp ≈ 0.80 -> 0.95 (PHRASE_START=0.40, PHRASE_END=1.0 => p 0.88 -> 0.97)
      const sqSlide = clamp((p - 0.88) / 0.09, 0, 1);
      if (sqSlide > 0) {
        const sse = easeInOut(sqSlide);
        const oGap = document.getElementById('phraseOGap');
        if (oGap) {
          const r = oGap.getBoundingClientRect();
          const targetCx = (r.left + r.width / 2 - window.innerWidth / 2) / window.innerWidth * 100;
          // Letter x-height center sits slightly below the inline-block box center —
          // shift the square's target down by ~5% of slot height for visual alignment.
          const targetCy = (r.top + r.height * 0.55 - window.innerHeight / 2) / window.innerHeight * 100;
          // Square fills the slot exactly — it takes the "o"'s space, so gaps
          // around the square equal the gaps between the other letters.
          const targetW = r.width / window.innerWidth * 100;
          sqW_vw = lerp(finalW_vw, targetW, sse);
          sqCx_vw = lerp(finalCx, targetCx, sse);
          sqCy_vw = lerp(finalCy, targetCy, sse);
          sqRotate = lerp(FINAL_ROTATE_DEG, FINAL_ROTATE_DEG + 360, sse);
        }
      }
    }

    // ===== Phrase phase — everything stays in the phrase; transitions overlap gradually =====
    // sp = phrase sub-progress 0..1, mapped to scroll PHRASE_START..PHRASE_END
    let phraseInnerTy = 110, phraseInnerOp = 0;
    let w1Ty = 0, w1Op = 1;       // "places"
    let w2Ty = 110, w2Op = 0;     // "ideas"
    let w3Ty = 110, w3Op = 0;     // "memories"
    let sw1Ty = 0, sw1Op = 1;     // "we"
    let sw2Ty = 110, sw2Op = 0;   // "the"
    let phraseOLetterOp = 1;      // the "o" letter in "code"

    // End-transition widths (defaults match natural typography during the phrase)
    let phraseStaticRollMinW = 0;     // 0 → slot follows "we"'s natural width
    let phraseStaticGapW = 0.27;      // em — natural space width
    let phraseRollingH = 1.0;         // em — rolling-line height (collapses as memories exits)

    if (p >= PHRASE_START) {
      const sp = clamp((p - PHRASE_START) / (PHRASE_END - PHRASE_START), 0, 1);

      // 1. Phrase rolls in (sp 0 -> 0.15)
      const phraseIn = clamp(sp / 0.15, 0, 1);
      phraseInnerTy = lerp(110, 0, easeOut(phraseIn));
      phraseInnerOp = easeOut(phraseIn);

      // 2. "places" -> "ideas" (sp 0.25 -> 0.40)
      const swap1 = clamp((sp - 0.25) / 0.15, 0, 1);
      if (swap1 > 0) {
        const se = easeInOut(swap1);
        w1Ty = lerp(0, -110, se);
        w1Op = 1 - se;
        w2Ty = lerp(110, 0, se);
        w2Op = se;
      }

      // 3. "ideas" -> "memories" (sp 0.50 -> 0.65)
      const swap2 = clamp((sp - 0.50) / 0.15, 0, 1);
      if (swap2 > 0) {
        const se = easeInOut(swap2);
        w2Ty = lerp(0, -110, se);
        w2Op = 1 - se;
        w3Ty = lerp(110, 0, se);
        w3Op = se;
      }

      // ===== End stage A: memories scrolls out, line collapses, "we" → "the" =====
      // All happen together — as memories scrolls and the rolling line shrinks,
      // the bottom-anchored phrase drops "we code" down into the vacated space,
      // and within the static line "we" rolls out while "the" rolls in.

      // 4. "memories" rolls up & fades + rolling line height collapses (sp 0.72 -> 0.86)
      const memOut = clamp((sp - 0.72) / 0.14, 0, 1);
      if (memOut > 0) {
        const me = easeInOut(memOut);
        w3Ty = lerp(0, -110, me);
        w3Op = 1 - me;
        phraseRollingH = lerp(1.0, 0, me);
      }

      // 5. "we" rolls up & fades (sp 0.72 -> 0.84)
      const weOut = clamp((sp - 0.72) / 0.12, 0, 1);
      if (weOut > 0) {
        const wo = easeInOut(weOut);
        sw1Ty = lerp(0, -110, wo);
        sw1Op = 1 - wo;
      }

      // 6. "the" rolls in + slot widens to accommodate it (sp 0.76 -> 0.86)
      // sw2's opacity ramp is delayed so it stays invisible while it's still
      // below the slot (in the rolling-line area) and only becomes visible as
      // it approaches its final slot position.
      const theIn = clamp((sp - 0.76) / 0.10, 0, 1);
      if (theIn > 0) {
        const ti = easeInOut(theIn);
        sw2Ty = lerp(110, 0, ti);
        sw2Op = clamp((ti - 0.4) / 0.6, 0, 1);
        phraseStaticRollMinW = lerp(0, 1.35, ti);
      }

      // ===== End stage B: "code" → "thecode" (sp 0.86 -> 0.95) =====
      // After "the" lands, the gap closes and the "o" letter fades out as the
      // square slides in. The slot stays at the "o"'s natural width so the
      // square ends up exactly where the "o" was — same spacing as t-h-e and d-e.
      const tighten = clamp((sp - 0.86) / 0.09, 0, 1);
      if (tighten > 0) {
        const tg = easeInOut(tighten);
        phraseStaticGapW = lerp(0.27, 0.18, tg);
        phraseOLetterOp = 1 - tg;
      }
    }

    // Viewport-slice for squareVideo: position the full-viewport video so it shows
    // the same region as the background at the square's current viewport position,
    // then counter-rotate so the content stays viewport-aligned as the square spins.
    const sqW_px = sqW_vw * window.innerWidth / 100;
    const sqCx_px = sqCx_vw * window.innerWidth / 100;
    const sqCy_px = sqCy_vw * window.innerHeight / 100;
    const sqVideoLeft = sqW_px / 2 - window.innerWidth / 2 - sqCx_px;
    const sqVideoTop  = sqW_px / 2 - window.innerHeight / 2 - sqCy_px;
    root.style.setProperty('--sq-video-left', sqVideoLeft.toFixed(2) + 'px');
    root.style.setProperty('--sq-video-top',  sqVideoTop.toFixed(2)  + 'px');
    root.style.setProperty('--sq-video-origin-x', (50 + sqCx_vw).toFixed(3) + '%');
    root.style.setProperty('--sq-video-origin-y', (50 + sqCy_vw).toFixed(3) + '%');

    root.style.setProperty('--mask-size', maskSizeVw.toFixed(2) + 'vw');
    root.style.setProperty('--white-text-opacity', whiteTextOpacity.toFixed(4));
    root.style.setProperty('--white-square-opacity', whiteSqOpacity.toFixed(4));
    root.style.setProperty('--text-layer-opacity', textLayerOpacity.toFixed(4));
    root.style.setProperty('--square-layer-opacity', squareLayerOpacity.toFixed(4));
    root.style.setProperty('--bg-video-opacity', bgVideoOpacity.toFixed(4));
    root.style.setProperty('--menu-opacity', menuOpacity.toFixed(4));
    root.style.setProperty('--square-w', sqW_vw.toFixed(3) + 'vw');
    root.style.setProperty('--square-cx', sqCx_vw.toFixed(3) + 'vw');
    root.style.setProperty('--square-cy', sqCy_vw.toFixed(3) + 'vh');
    root.style.setProperty('--square-rotate', sqRotate.toFixed(2) + 'deg');
    root.style.setProperty('--phrase-inner-ty', phraseInnerTy.toFixed(2) + '%');
    root.style.setProperty('--phrase-inner-op', phraseInnerOp.toFixed(4));
    root.style.setProperty('--w1-ty', w1Ty.toFixed(2) + '%');
    root.style.setProperty('--w1-op', w1Op.toFixed(4));
    root.style.setProperty('--w2-ty', w2Ty.toFixed(2) + '%');
    root.style.setProperty('--w2-op', w2Op.toFixed(4));
    root.style.setProperty('--w3-ty', w3Ty.toFixed(2) + '%');
    root.style.setProperty('--w3-op', w3Op.toFixed(4));
    root.style.setProperty('--sw1-ty', sw1Ty.toFixed(2) + '%');
    root.style.setProperty('--sw1-op', sw1Op.toFixed(4));
    root.style.setProperty('--sw2-ty', sw2Ty.toFixed(2) + '%');
    root.style.setProperty('--sw2-op', sw2Op.toFixed(4));
    root.style.setProperty('--phrase-o-op', phraseOLetterOp.toFixed(4));
    root.style.setProperty('--phrase-static-roll-min-w', phraseStaticRollMinW.toFixed(3) + 'em');
    root.style.setProperty('--phrase-static-gap-w', phraseStaticGapW.toFixed(3) + 'em');
    root.style.setProperty('--phrase-rolling-h', phraseRollingH.toFixed(3) + 'em');
  }

  function onScroll() {
    if (!ticking) {
      requestAnimationFrame(update);
      ticking = true;
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
  restartScrollHintLoop();
})();
