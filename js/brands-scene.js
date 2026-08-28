(function () {

    // ─── Project data ────────────────────────────────────────────────────────
    var BRANDS = [
        {
            title: 'são joão vaidebet',
            client: 'VaideBet · SoulJoão',
            year:   '2023',
            videoId: 'bv-0',
            pos:   [-3.0, 0.85,  0.15],
            scale:  1.40,
            baseRotX: -0.14,
            baseRotY:  0.18,
            floatPhase: 0.00,
            floatSpeed: 0.48
        },
        {
            title: 'interactive christmas',
            client: 'Coca-Cola',
            year:   '2023',
            gifId:  'bg-0',
            pos:   [ 0.00, 1.30, -0.45],
            scale:  1.20,
            baseRotX: -0.10,
            baseRotY:  0.00,
            floatPhase: 1.10,
            floatSpeed: 0.52
        },
        {
            title: 'memorize',
            client: 'Heineken Brasil',
            year:   '2022',
            videoId: 'bv-1',
            pos:   [ 3.0, 0.60, -0.25],
            scale:  1.20,
            baseRotX: -0.13,
            baseRotY: -0.18,
            floatPhase: 2.20,
            floatSpeed: 0.45
        },
        {
            title: 'store in store',
            client: 'Heineken Brasil',
            year:   '2021',
            videoId: 'bv-2',
            pos:   [-2.0, -1.35, -0.30],
            scale:  1.20,
            baseRotX:  0.09,
            baseRotY:  0.14,
            floatPhase: 0.80,
            floatSpeed: 0.55
        },
        {
            title: 'shine',
            client: 'Heineken Brasil · TIWA',
            year:   '2020',
            videoId: 'bv-3',
            pos:   [ 2.2, -1.20, -0.50],
            scale:  1.15,
            baseRotX:  0.07,
            baseRotY: -0.14,
            floatPhase: 1.80,
            floatSpeed: 0.50
        }
    ];

    // ─── Geometry constants (match SVG proportions) ───────────────────────────
    var HALF  = 0.85;          // outer half-size of the square face
    var HOLE  = 0.58;          // inner circle radius (≈ 68% of HALF → mirrors the SVG)
    var DEPTH = 0.45;          // extrusion depth

    // ─── State ────────────────────────────────────────────────────────────────
    var scene, camera, renderer, container;
    var boxes = [];
    var gifTextures = [];
    var hitPlanes = [];
    var raycaster, pointer;
    var mouse = { x: 0, y: 0 };
    var targetMouse = { x: 0, y: 0 };
    var hoveredIdx = -1;
    var rafId = null;
    var running = false;

    // ─── Init ─────────────────────────────────────────────────────────────────
    function init() {
        container = document.getElementById('brands3dContainer');
        if (!container || typeof THREE === 'undefined') return;

        var canvas = document.getElementById('brands3dCanvas');

        // Renderer
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setClearColor(0x000000, 1);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        resize();

        // Scene
        scene = new THREE.Scene();

        // Camera — pulled back to accommodate wider spread of larger boxes
        var w = container.clientWidth, h = container.clientHeight;
        camera = new THREE.PerspectiveCamera(62, w / h, 0.1, 100);
        camera.position.z = 7.0;

        // Lights — tuned for white matte frames so shading gives depth
        scene.add(new THREE.AmbientLight(0xffffff, 0.25));

        var key = new THREE.DirectionalLight(0xffffff, 2.8);
        key.position.set(5, 8, 6);
        scene.add(key);

        var fill = new THREE.DirectionalLight(0x88aaff, 0.9);
        fill.position.set(-6, -2, -5);
        scene.add(fill);

        var rim = new THREE.DirectionalLight(0xffffff, 1.2);
        rim.position.set(0, -10, -4);
        scene.add(rim);

        // Build frame geometry (shared across all boxes)
        var frameGeo = buildFrameGeometry();

        // Build boxes
        BRANDS.forEach(function (brand, i) {
            var texture = buildTexture(brand, i);
            var box = buildBox(brand, i, frameGeo, texture);
            boxes.push(box);
            scene.add(box.group);
        });

        // Raycaster (initialized here so THREE is guaranteed defined)
        raycaster = new THREE.Raycaster();
        pointer   = new THREE.Vector2();

        // Events
        window.addEventListener('mousemove', onMouseMove, { passive: true });
        window.addEventListener('resize', resize, { passive: true });

        // Intersection observer → only render when section is visible
        var io = new IntersectionObserver(function (entries) {
            if (entries[0].isIntersecting) startLoop();
            else stopLoop();
        }, { threshold: 0.05 });
        io.observe(container);
    }

    // ─── Frame geometry ───────────────────────────────────────────────────────
    function buildFrameGeometry() {
        var shape = new THREE.Shape();
        shape.moveTo(-HALF, -HALF);
        shape.lineTo( HALF, -HALF);
        shape.lineTo( HALF,  HALF);
        shape.lineTo(-HALF,  HALF);
        shape.closePath();

        var hole = new THREE.Path();
        hole.absarc(0, 0, HOLE, 0, Math.PI * 2, false);
        shape.holes.push(hole);

        var geo = new THREE.ExtrudeGeometry(shape, {
            depth:          DEPTH,
            bevelEnabled:   true,
            bevelSize:      0.028,
            bevelThickness: 0.028,
            bevelSegments:  6
        });
        // Center on Z: after extrusion front face is at z=DEPTH, back at z=0
        // After translate: front face at z=+DEPTH/2, back at z=-DEPTH/2
        geo.translate(0, 0, -DEPTH / 2);
        return geo;
    }

    // ─── Texture builders ─────────────────────────────────────────────────────
    function buildTexture(brand, i) {
        if (brand.videoId) {
            var videoEl = document.getElementById(brand.videoId);
            if (!videoEl) return null;
            videoEl.play().catch(function () {});
            var tex = new THREE.VideoTexture(videoEl);
            tex.colorSpace = THREE.SRGBColorSpace;
            // Center-crop to square when video dimensions are known
            function fixAspect() {
                if (!videoEl.videoWidth || !videoEl.videoHeight) return;
                var a = videoEl.videoWidth / videoEl.videoHeight;
                if (a > 1) {
                    // Landscape → crop width, show full height
                    tex.repeat.set(1 / a, 1);
                    tex.offset.set((1 - 1 / a) / 2, 0);
                } else {
                    // Portrait → crop height, show full width
                    tex.repeat.set(1, a);
                    tex.offset.set(0, (1 - a) / 2);
                }
            }
            videoEl.addEventListener('loadedmetadata', fixAspect);
            fixAspect();
            return tex;
        }
        if (brand.gifId) {
            var imgEl = document.getElementById(brand.gifId);
            if (!imgEl) return null;
            var cvs = document.createElement('canvas');
            cvs.width  = 512;
            cvs.height = 512;
            var ctx = cvs.getContext('2d');
            var tex = new THREE.CanvasTexture(cvs);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex._gifImg = imgEl;
            tex._gifCtx = ctx;
            gifTextures.push(tex);
            return tex;
        }
        return null;
    }

    // ─── Build a single floating box ─────────────────────────────────────────
    function buildBox(brand, i, frameGeo, texture) {
        var group = new THREE.Group();
        group.position.set(brand.pos[0], brand.pos[1], brand.pos[2]);
        group.scale.setScalar(brand.scale);

        // Apply permanent base tilt — different for each box
        group.rotation.x = brand.baseRotX;
        group.rotation.y = brand.baseRotY;

        // — Frame mesh: white matte so shading reveals 3D depth —
        var frameMat = new THREE.MeshStandardMaterial({
            color:     new THREE.Color(0xffffff),
            metalness: 0.04,
            roughness: 0.18,
            side: THREE.FrontSide
        });
        var frameMesh = new THREE.Mesh(frameGeo, frameMat);
        group.add(frameMesh);

        // — Video / GIF plane placed at the FRONT face of the frame (the opening) —
        var planeGeo = new THREE.CircleGeometry(HOLE - 0.005, 64);
        var planeMat = new THREE.MeshBasicMaterial({
            map:  texture,
            side: THREE.FrontSide
        });
        var planeMesh = new THREE.Mesh(planeGeo, planeMat);
        // DEPTH/2 - small epsilon = just inside the front (camera-facing) face
        planeMesh.position.z = DEPTH / 2 - 0.02;
        group.add(planeMesh);

        // — Invisible hit plane for raycasting —
        var hitGeo = new THREE.PlaneGeometry(HALF * 2, HALF * 2);
        var hitMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.FrontSide });
        var hitMesh = new THREE.Mesh(hitGeo, hitMat);
        hitMesh.userData.boxIdx = i;
        group.add(hitMesh);
        hitPlanes.push(hitMesh);

        // — Label —
        var label = document.getElementById('blabel-' + i);

        return {
            group:     group,
            frameMesh: frameMesh,
            planeMesh: planeMesh,
            label:     label,
            rx: brand.baseRotX, ry: brand.baseRotY,
            trx: brand.baseRotX, try: brand.baseRotY,
            sc: 1, tsc: 1,
            basePos:   brand.pos.slice(),
            baseRotX:  brand.baseRotX,
            baseRotY:  brand.baseRotY,
            floatPhase: brand.floatPhase,
            floatSpeed: brand.floatSpeed,
            baseScale: brand.scale
        };
    }

    // ─── Animation loop ───────────────────────────────────────────────────────
    function startLoop() {
        if (running) return;
        running = true;
        boxes.forEach(function (b) {
            var vid = b.planeMesh.material.map;
            if (vid && vid.isVideoTexture) vid.image.play().catch(function () {});
        });
        loop();
    }

    function stopLoop() {
        running = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }

    function loop() {
        if (!running) return;
        rafId = requestAnimationFrame(loop);
        tick();
    }

    function tick() {
        var t = performance.now() * 0.001;

        // Smooth mouse
        mouse.x += (targetMouse.x - mouse.x) * 0.06;
        mouse.y += (targetMouse.y - mouse.y) * 0.06;

        // Raycast for hover
        pointer.set(targetMouse.x * 2, targetMouse.y * 2);
        raycaster.setFromCamera(pointer, camera);
        var hits = raycaster.intersectObjects(hitPlanes);
        var newHover = hits.length ? hits[0].object.userData.boxIdx : -1;
        if (newHover !== hoveredIdx) {
            hoveredIdx = newHover;
            container.style.cursor = hoveredIdx >= 0 ? 'pointer' : 'default';
        }

        // Update GIF textures — center-square-crop so no distortion
        gifTextures.forEach(function (tex) {
            var img = tex._gifImg;
            if (img && img.complete && img.naturalWidth > 0) {
                var ctx = tex._gifCtx;
                var cw = ctx.canvas.width;
                var ch = ctx.canvas.height;
                var iw = img.naturalWidth;
                var ih = img.naturalHeight;
                var size = Math.min(iw, ih);
                var sx   = (iw - size) / 2;
                var sy   = (ih - size) / 2;
                ctx.drawImage(img, sx, sy, size, size, 0, 0, cw, ch);
                tex.needsUpdate = true;
            }
        });

        // Update boxes
        boxes.forEach(function (box, i) {
            // Float: sine-wave vertical drift + subtle z-tilt
            var floatY  = Math.sin(t * box.floatSpeed + box.floatPhase) * 0.09;
            var floatRz = Math.sin(t * box.floatSpeed * 0.6 + box.floatPhase + 1) * 0.015;
            box.group.position.y = box.basePos[1] + floatY;

            // Global parallax tilt from mouse (all boxes move together slightly)
            var globalRx = -mouse.y * 0.10;
            var globalRy =  mouse.x * 0.13;

            // Extra tilt on hovered box
            var extraRx = 0, extraRy = 0;
            if (i === hoveredIdx) {
                extraRx = -mouse.y * 0.22;
                extraRy =  mouse.x * 0.22;
            }

            // Target = base tilt + mouse parallax + hover extra
            box.trx = box.baseRotX + globalRx + extraRx;
            box.try = box.baseRotY + globalRy + extraRy;
            box.rx  += (box.trx - box.rx) * 0.07;
            box.ry  += (box.try - box.ry) * 0.07;

            box.group.rotation.x = box.rx;
            box.group.rotation.y = box.ry;
            box.group.rotation.z = floatRz;

            // Scale: hover → slight grow
            box.tsc = i === hoveredIdx ? 1.06 : 1.0;
            box.sc  += (box.tsc - box.sc) * 0.08;
            box.group.scale.setScalar(box.baseScale * box.sc);

            // Update label HTML overlay
            if (box.label) {
                var labelPos = new THREE.Vector3(
                    box.group.position.x,
                    box.group.position.y - box.baseScale * (HALF + 0.22),
                    box.group.position.z
                );
                labelPos.project(camera);
                var cw = container.clientWidth;
                var ch = container.clientHeight;
                var lx = (labelPos.x *  0.5 + 0.5) * cw;
                var ly = (labelPos.y * -0.5 + 0.5) * ch;
                box.label.style.left = lx + 'px';
                box.label.style.top  = ly + 'px';
                box.label.style.opacity = labelPos.z < 1 ? '1' : '0';
            }
        });

        renderer.render(scene, camera);
    }

    // ─── Events ───────────────────────────────────────────────────────────────
    function onMouseMove(e) {
        var rect = container.getBoundingClientRect();
        targetMouse.x = ((e.clientX - rect.left) / rect.width  - 0.5);
        targetMouse.y = ((e.clientY - rect.top)  / rect.height - 0.5);
    }

    function resize() {
        if (!container || !renderer) return;
        var w = container.clientWidth;
        var h = container.clientHeight;
        renderer.setSize(w, h);
        if (camera) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        }
    }

    // ─── Bootstrap ────────────────────────────────────────────────────────────
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
