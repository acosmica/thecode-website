(function () {
  var canvas = document.getElementById('footerTetrisBoard');
  var linesEl = document.getElementById('footerTetrisLines');
  var footer = document.querySelector('.site-footer');
  if (!canvas || !linesEl || !footer) return;

  linesEl.addEventListener('animationend', function () {
    linesEl.classList.remove('is-bumped');
  });

  // Quick pop on the points readout each time the score goes up.
  function bumpScore() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    linesEl.classList.remove('is-bumped');
    void linesEl.offsetWidth;               // reflow so the animation retriggers
    linesEl.classList.add('is-bumped');
  }

  var ctx = canvas.getContext('2d');
  var CELL = 34;          // target block size in CSS px — the well's columns/rows
  var COLS = 14, ROWS = 7; // are derived from the canvas size in resizeCanvas()

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FLASH_MS = reduce ? 0 : 120;

  // Tetromino set as square matrices — the standard seven plus V, a
  // permanently-vertical 1x4 bar.
  var SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    O: [[1, 1], [1, 1]],
    T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
    S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
    Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
    L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
    J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
    V: [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]]
  };
  var KEYS = ['I', 'O', 'T', 'S', 'Z', 'L', 'J', 'V'];

  // Piece colours are pulled live from the footer's light-leak image: each
  // piece gets a two-stop gradient sampled from two bright points in it.
  var bgPixels = null; // ImageData once the bg image has loaded & decoded
  (function loadBg() {
    var img = new Image();
    img.onload = function () {
      try {
        var oc = document.createElement('canvas');
        oc.width = img.naturalWidth;
        oc.height = img.naturalHeight;
        var octx = oc.getContext('2d');
        octx.drawImage(img, 0, 0);
        bgPixels = octx.getImageData(0, 0, oc.width, oc.height);
      } catch (e) { bgPixels = null; }
    };
    img.src = 'content/about-footer-bg.jpg';
  })();

  function hueOf(r, g, b) {
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d === 0) return -1;
    var hh;
    if (mx === r) hh = ((g - b) / d) % 6;
    else if (mx === g) hh = (b - r) / d + 2;
    else hh = (r - g) / d + 4;
    hh *= 60;
    return hh < 0 ? hh + 360 : hh;
  }

  function sampleColor() {
    if (!bgPixels) {
      return 'hsl(' + Math.floor(Math.random() * 360) + ', 65%, 58%)';
    }
    var d = bgPixels.data, w = bgPixels.width, h = bgPixels.height;
    // Pick a hue uniformly across the spectrum, then hunt for the image pixel
    // that best matches it — so every colour gets an even chance regardless of
    // how much of the image happens to be orange.
    var target = Math.random() * 360;
    var best = [170, 170, 170], bestScore = -1;
    for (var t = 0; t < 64; t++) {
      var i = ((Math.random() * h | 0) * w + (Math.random() * w | 0)) * 4;
      var r = d[i], g = d[i + 1], b = d[i + 2];
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx < 55) continue;                 // skip near-black
      var sat = (mx - mn) / mx;
      if (sat < 0.15) continue;              // skip washed-out
      var dh = Math.abs(hueOf(r, g, b) - target);
      if (dh > 180) dh = 360 - dh;
      var score = (180 - dh) + sat * 30;     // near target hue first, then vivid
      if (score > bestScore) { bestScore = score; best = [r, g, b]; }
    }
    // Nudge the winner toward the vividness of the source image.
    var avg = (best[0] + best[1] + best[2]) / 3, k = 1.3;
    function boost(c) { return Math.max(0, Math.min(255, Math.round(avg + (c - avg) * k))); }
    return 'rgb(' + boost(best[0]) + ',' + boost(best[1]) + ',' + boost(best[2]) + ')';
  }

  function makePaint() {
    return { a: sampleColor(), b: sampleColor() }; // exactly two colour stops
  }

  // The gradient descriptor stored on every cell of a piece: two colours plus
  // where this cell sits in the piece's width, so the whole piece renders as
  // one continuous left-to-right 2-colour gradient.
  function cellPaint(paint, off, span) {
    return { a: paint.a, b: paint.b, off: off, span: span };
  }

  // A row scores + clears once it holds this many blocks in an unbroken
  // horizontal run — no need to span the whole (very wide) footer.
  var MIN_RUN = 12;

  // Centre disc diameter as a fraction of the block, matched to thecode mark.
  var DISC_RATIO = 0.61;

  // Rows of well that sit ABOVE the canvas's top edge — the "behind the page"
  // shaft. A piece spawns fully inside it and is revealed a slice at a time as
  // it descends past the footer's top edge (the canvas clips everything above).
  var HIDDEN_ROWS = 4;

  var grid, current, bag, lines, dropInterval, baseDrop = 300, state;
  var LIMIT_ROW = 3;  // stack reaching this row (top of the visible footer) = reset
  var lastDrop = 0, lastSteer = 0, flashStart = 0, overStart = 0;
  var flashRows = [];
  var softDrop = false, steering = false, steerTarget = null;
  var pointerInFooter = false;
  var running = false, raf = 0;
  var cell = 32, floorOffset = 0, cssW = 0, cssH = 0;

  function makeGrid() {
    var g = [];
    for (var y = 0; y < ROWS; y++) g.push(new Array(COLS).fill(null));
    return g;
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function nextKey() {
    if (!bag || !bag.length) bag = shuffle(KEYS.slice());
    return bag.pop();
  }

  function makePiece(key) {
    var shape = SHAPES[key].map(function (r) { return r.slice(); });
    // Spawn at a random column so the idle (un-steered) pile spreads across the
    // full width instead of stacking up in the middle and topping out fast.
    var x = Math.floor(Math.random() * (COLS - shape[0].length + 1));
    // Start at the very top of the hidden shaft so the piece is fully off-canvas
    // and slides into view row by row.
    var y = 0;
    return { key: key, shape: shape, paint: makePaint(), x: x, y: y };
  }

  function bounds(shape) {
    var minX = 99, maxX = -99, minY = 99, maxY = -99;
    for (var y = 0; y < shape.length; y++) {
      for (var x = 0; x < shape[y].length; x++) {
        if (!shape[y][x]) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    return { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
  }

  function rotateCW(m) {
    var N = m.length, r = [];
    for (var y = 0; y < N; y++) {
      r[y] = [];
      for (var x = 0; x < N; x++) r[y][x] = m[N - 1 - x][y];
    }
    return r;
  }

  function collides(shape, px, py) {
    for (var cy = 0; cy < shape.length; cy++) {
      for (var cx = 0; cx < shape[cy].length; cx++) {
        if (!shape[cy][cx]) continue;
        var gx = px + cx, gy = py + cy;
        if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
        if (gy >= 0 && grid[gy][gx] != null) return true;
      }
    }
    return false;
  }

  function topOut() {
    // Any locked block at or above the top of the visible footer band.
    for (var y = 0; y <= LIMIT_ROW && y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) if (grid[y][x] != null) return true;
    }
    return false;
  }

  function spawn() {
    current = makePiece(nextKey());
    steerTarget = null;
    if (topOut() || collides(current.shape, current.x, current.y)) {
      state = 'over';
      overStart = performance.now();
    }
  }

  function reset() {
    grid = makeGrid();
    bag = [];
    lines = 0;
    linesEl.textContent = '0';
    dropInterval = baseDrop;
    state = 'playing';
    softDrop = false;
    spawn();
    lastDrop = performance.now();
  }

  function hasRun(row) {
    var run = 0;
    for (var x = 0; x < row.length; x++) {
      if (row[x] != null) {
        if (++run >= MIN_RUN) return true;
      } else {
        run = 0;
      }
    }
    return false;
  }

  function clearRows(rows) {
    rows.sort(function (a, b) { return a - b; });
    for (var i = 0; i < rows.length; i++) {
      grid.splice(rows[i] - i, 1);
      grid.unshift(new Array(COLS).fill(null));
    }
    lines += rows.length;
    linesEl.textContent = String(lines);
    bumpScore();
    dropInterval = Math.max(90, baseDrop - Math.floor(lines / 10) * 40);
  }

  function lock() {
    var bd = bounds(current.shape);
    var span = bd.maxX - bd.minX + 1;
    for (var cy = 0; cy < current.shape.length; cy++) {
      for (var cx = 0; cx < current.shape[cy].length; cx++) {
        if (!current.shape[cy][cx]) continue;
        var gy = current.y + cy;
        if (gy >= 0) grid[gy][current.x + cx] = cellPaint(current.paint, cx - bd.minX, span);
      }
    }
    var full = [];
    for (var y = 0; y < ROWS; y++) {
      if (hasRun(grid[y])) full.push(y);
    }
    if (full.length && !reduce) {
      state = 'flash';
      flashRows = full;
      flashStart = performance.now();
      return;
    }
    if (full.length) clearRows(full);
    spawn();
  }

  function move(dx) {
    if (state === 'playing' && !collides(current.shape, current.x + dx, current.y)) current.x += dx;
  }

  function tryRotate() {
    if (state !== 'playing' || current.key === 'V') return;
    var r = rotateCW(current.shape);
    var kicks = [0, -1, 1, -2, 2];
    for (var i = 0; i < kicks.length; i++) {
      if (!collides(r, current.x + kicks[i], current.y)) {
        current.shape = r;
        current.x += kicks[i];
        return;
      }
    }
  }

  function hardDrop() {
    if (state !== 'playing') return;
    while (!collides(current.shape, current.x, current.y + 1)) current.y++;
    lock();
    lastDrop = performance.now();
  }

  function update(now) {
    if (state === 'over') {
      if (now - overStart > 700) reset();
      return;
    }
    if (state === 'flash') {
      if (now - flashStart >= FLASH_MS) {
        clearRows(flashRows);
        flashRows = [];
        state = 'playing';
        spawn();
        lastDrop = now;
      }
      return;
    }

    if (steering && steerTarget != null && now - lastSteer > 45) {
      lastSteer = now;
      var b = bounds(current.shape);
      var pieceW = b.maxX - b.minX + 1;
      var desiredX = (steerTarget - Math.floor(pieceW / 2)) - b.minX;
      // Close the gap up to two columns per tick so the piece tracks the cursor.
      for (var st = 0; st < 2 && desiredX !== current.x; st++) {
        var dir = desiredX > current.x ? 1 : -1;
        if (collides(current.shape, current.x + dir, current.y)) break;
        current.x += dir;
      }
    }

    var interval = softDrop ? 55 : dropInterval;
    if (now - lastDrop >= interval) {
      lastDrop = now;
      if (!collides(current.shape, current.x, current.y + 1)) current.y++;
      else lock();
    }
  }

  function drawCell(gx, gy, paint, colorAlpha, whiteAlpha) {
    if (gy < 0) return;
    var px = gx * cell, py = gy * cell + floorOffset;
    // thecode mark: gradient block (two colours from the bg image, spanning the
    // whole piece), then a pure white keyline and a pure white centre disc.
    var x0 = px - paint.off * cell;
    var grad = ctx.createLinearGradient(x0, py, x0 + paint.span * cell, py);
    grad.addColorStop(0, paint.a);
    grad.addColorStop(1, paint.b);
    ctx.globalAlpha = colorAlpha;
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, cell, cell);
    ctx.globalAlpha = whiteAlpha;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
    ctx.beginPath();
    ctx.arc(px + cell / 2, py + cell / 2, cell * DISC_RATIO / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function draw() {
    var w = cell * COLS;
    ctx.clearRect(0, 0, cssW, cssH);

    // On top-out the whole field fades out before the reset.
    var fade = 1;
    if (state === 'over') {
      fade = Math.max(0, 1 - (performance.now() - overStart) / 600);
    }

    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        if (grid[y][x] != null) drawCell(x, y, grid[y][x], 0.95 * fade, fade);
      }
    }

    if (state === 'flash') {
      var p = FLASH_MS ? Math.max(0, 1 - (performance.now() - flashStart) / FLASH_MS) : 1;
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.85 * p) + ')';
      flashRows.forEach(function (ry) { ctx.fillRect(0, ry * cell + floorOffset, w, cell); });
    }

    if (state === 'playing') {
      var bd = bounds(current.shape);
      var span = bd.maxX - bd.minX + 1;
      for (var cy = 0; cy < current.shape.length; cy++) {
        for (var cx = 0; cx < current.shape[cy].length; cx++) {
          if (current.shape[cy][cx]) {
            drawCell(current.x + cx, current.y + cy,
              cellPaint(current.paint, cx - bd.minX, span), 0.95, 1);
          }
        }
      }
    }
  }

  function frame(now) {
    if (!running) return;
    update(now);
    draw();
    raf = requestAnimationFrame(frame);
  }

  function resizeCanvas() {
    var dpr = window.devicePixelRatio || 1;
    var host = canvas.parentElement;                 // .footer-tetris (the open column)
    var hostH = host.clientHeight || 220;
    // Reach up to the very top edge of <footer> — past its top padding — so a
    // piece surfaces at the footer section's first pixel, not below the padding.
    var topGap = Math.max(0, Math.round(
      host.getBoundingClientRect().top - footer.getBoundingClientRect().top));

    cssW = host.clientWidth || 600;
    var prevCols = COLS, prevRows = ROWS;
    COLS = Math.max(6, Math.round(cssW / CELL));
    cell = cssW / COLS;                              // columns fill the full width exactly

    // Fit a WHOLE number of rows between the footer's top edge and its base
    // line, and make the canvas exactly that tall — so pieces spawn flush at
    // the first pixel and rest flush on the base line, with no sub-cell sliver
    // spilling past either end.
    var fieldH = hostH + topGap;
    var visibleRows = Math.max(3, Math.floor(fieldH / cell));
    cssH = visibleRows * cell;

    // Anchor the canvas by its TOP to the footer's first pixel (CSS bottom:0 is
    // cleared here) — its bottom edge is now the Tetris base line.
    canvas.style.bottom = 'auto';
    canvas.style.top = (-topGap) + 'px';
    canvas.style.height = cssH + 'px';

    ROWS = visibleRows + HIDDEN_ROWS;                // extra rows live above the canvas
    // Grid row HIDDEN_ROWS == canvas y 0 == the footer's first pixel; the
    // bottom grid row's lower edge == cssH == the base line, exactly.
    floorOffset = -HIDDEN_ROWS * cell;
    // Game-over ceiling = the top edge of the visible footer band.
    LIMIT_ROW = HIDDEN_ROWS;
    // Gentle fall — unhurried, but a new piece still arrives every few seconds.
    baseDrop = Math.max(150, Math.round(3600 / ROWS));
    if (state === 'playing' || !state) dropInterval = baseDrop;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (grid && (COLS !== prevCols || ROWS !== prevRows)) reset();
  }

  function setActive(on) {
    if (on && !running) {
      running = true;
      resizeCanvas();
      reset();
      raf = requestAnimationFrame(frame);
    } else if (!on && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  // --- input ---------------------------------------------------------------
  window.addEventListener('keydown', function (e) {
    var engaged = pointerInFooter || document.activeElement === canvas;
    if (!engaged || !running) return;
    switch (e.key) {
      case 'ArrowLeft': e.preventDefault(); move(-1); break;
      case 'ArrowRight': e.preventDefault(); move(1); break;
      case 'ArrowUp': e.preventDefault(); tryRotate(); break;
      case 'ArrowDown': e.preventDefault(); softDrop = true; break;
      case ' ': case 'Spacebar': e.preventDefault(); hardDrop(); break;
    }
  });

  window.addEventListener('keyup', function (e) {
    if (e.key === 'ArrowDown') softDrop = false;
  });

  function onFooterMove(e) {
    pointerInFooter = true;
    if (!running || state !== 'playing') { steering = false; return; }
    var r = canvas.getBoundingClientRect();
    var col = Math.floor((e.clientX - r.left) / (r.width / COLS));
    steerTarget = Math.max(0, Math.min(COLS - 1, col));
    steering = true;
  }

  footer.addEventListener('mouseenter', function () { pointerInFooter = true; });
  footer.addEventListener('mouseleave', function () { pointerInFooter = false; steering = false; });
  footer.addEventListener('mousemove', onFooterMove);

  // Click anywhere over the footer = hard-drop the current piece where it is.
  footer.addEventListener('click', function () {
    if (pointerInFooter && running) hardDrop();
  });

  var mq = window.matchMedia('(min-width: 901px)');
  (mq.addEventListener ? mq.addEventListener('change', function (e) { setActive(e.matches); })
    : mq.addListener(function (e) { setActive(e.matches); }));
  window.addEventListener('resize', function () { if (running) resizeCanvas(); }, { passive: true });
  window.addEventListener('load', function () { if (running) resizeCanvas(); });

  setActive(mq.matches);
})();
