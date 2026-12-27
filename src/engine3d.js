import * as THREE from 'three';

// Interactive 3D Toyota 5A-FE Inline-4 Cutaway Engine (Firing order: 1-3-4-2)
export class Engine3DViewer {
  constructor(container, labelsLayer) {
    this.container = container;
    this.labelsLayer = labelsLayer;
    this.viewMode = 'exploded'; // 'full' | 'xray' | 'exploded' | 'incar'
    this.highlights = { valves: false, pistons: false, crankshaft: false };
    this.slowMo = false;
    this.paused = false;
    this.showLabels = false;
    this.rpm = 2400;
    this.tps = 35;
    this.theme = 'dark';

    // Orbit camera state
    this.yaw = 0.62;
    this.pitch = 0.34;
    this.distance = 8.4;
    this.targetYaw = 0.62;
    this.targetPitch = 0.34;
    this.targetDistance = 8.4;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;

    this.crankAngle = 0;
    this.disposed = false;
    this.rafId = null;

    this.init();
  }

  init() {
    const w = this.container.clientWidth || 560;
    const h = this.container.clientHeight || 420;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);

    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      this.container.appendChild(this.renderer.domElement);
    } catch (e) {
      this.container.innerHTML = `<div style="display:grid;place-items:center;height:100%;color:var(--text-muted);font-size:13px;padding:24px;text-align:center;">3D WebGL preview unavailable in this browser context. Fuzzy controls and live charts remain active.</div>`;
      return;
    }

    // Lighting
    this.ambient = new THREE.AmbientLight(0xfff4e0, 0.68);
    this.scene.add(this.ambient);

    const key = new THREE.DirectionalLight(0xffeed0, 1.8);
    key.position.set(6, 9, 7);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x7aa2f7, 0.75);
    fill.position.set(-7, 4, -5);
    this.scene.add(fill);

    const rim = new THREE.PointLight(0xf5b82e, 1.4, 16);
    rim.position.set(0, -1.5, 4);
    this.scene.add(rim);

    // Subtle ground grid / floor ring
    const floorGeo = new THREE.CylinderGeometry(5.2, 5.2, 0.06, 48);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0x1b1814,
      metalness: 0.35,
      roughness: 0.75,
    });
    const floor = new THREE.Mesh(floorGeo, this.floorMat);
    floor.position.y = -2.2;
    this.scene.add(floor);

    const ringGeo = new THREE.RingGeometry(4.2, 4.26, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf5b82e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.25,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -2.16;
    this.scene.add(ring);

    this.buildEngine();
    this.buildCalloutEls();
    this.bindEvents();

    this.resizeObs = new ResizeObserver(() => this.onResize());
    this.resizeObs.observe(this.container);

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  buildEngine() {
    this.engineRoot = new THREE.Group();
    this.scene.add(this.engineRoot);

    // Shared materials
    this.matBlock = new THREE.MeshStandardMaterial({
      color: 0x4b5159,
      metalness: 0.72,
      roughness: 0.42,
      transparent: true,
      opacity: 0.35,
    });
    this.matCamCover = new THREE.MeshStandardMaterial({
      color: 0xb99d6b,
      metalness: 0.58,
      roughness: 0.36,
      transparent: true,
      opacity: 1,
    });
    this.matIntake = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      metalness: 0.75,
      roughness: 0.28,
      transparent: true,
      opacity: 1,
    });
    this.matExhaust = new THREE.MeshStandardMaterial({
      color: 0x7c5a44,
      metalness: 0.68,
      roughness: 0.5,
      transparent: true,
      opacity: 1,
    });
    this.matPiston = new THREE.MeshStandardMaterial({
      color: 0xd9dde3,
      metalness: 0.88,
      roughness: 0.22,
    });
    this.matCrank = new THREE.MeshStandardMaterial({
      color: 0x72777f,
      metalness: 0.85,
      roughness: 0.3,
    });
    this.matValve = new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      metalness: 0.86,
      roughness: 0.2,
    });
    this.matAccent = new THREE.MeshStandardMaterial({
      color: 0xf5b82e,
      metalness: 0.55,
      roughness: 0.3,
      emissive: 0x4a3000,
      emissiveIntensity: 0.4,
    });

    // Engine bay car frame (shown only in "In car" mode)
    this.carBay = new THREE.Group();
    const bayMat = new THREE.MeshStandardMaterial({
      color: 0x262930,
      metalness: 0.5,
      roughness: 0.6,
      transparent: true,
      opacity: 0.8,
    });
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 5.4), bayMat);
    railL.position.set(-2.35, -0.5, 0);
    const railR = railL.clone();
    railR.position.x = 2.35;
    const radSupport = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.35, 0.35), bayMat);
    radSupport.position.set(0, -0.1, 2.5);
    const firewall = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.0, 0.25), bayMat);
    firewall.position.set(0, 0.2, -2.5);
    const hoodEdge = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 5.2), new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      metalness: 0.5,
      roughness: 0.4,
      transparent: true,
      opacity: 0.16,
    }));
    hoodEdge.position.set(0, 2.35, 0);
    this.carBay.add(railL, railR, radSupport, firewall, hoodEdge);
    this.carBay.visible = false;
    this.engineRoot.add(this.carBay);

    // Oil pan
    this.oilPan = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 4.35), new THREE.MeshStandardMaterial({
      color: 0x26282c,
      metalness: 0.65,
      roughness: 0.5,
    }));
    this.oilPan.position.set(0, -1.65, 0);
    this.engineRoot.add(this.oilPan);

    // Block casing
    this.blockGroup = new THREE.Group();
    const blockOuter = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.85, 4.25), this.matBlock);
    blockOuter.position.set(0, -0.35, 0);
    this.blockGroup.add(blockOuter);
    this.engineRoot.add(this.blockGroup);

    // Cylinder liners + Pistons + Connecting rods + Valves + Firing glow
    const cylSpacing = 0.96;
    const cylZs = [-1.5 * cylSpacing, -0.5 * cylSpacing, 0.5 * cylSpacing, 1.5 * cylSpacing];
    const crankOffsets = [0, Math.PI, Math.PI, 0]; // I4 flat-plane
    const firingPhase = [0, Math.PI * 3, Math.PI, Math.PI * 2]; // 1-3-4-2 over 4pi

    this.pistons = [];
    this.conRods = [];
    this.sparks = [];
    this.valvesIn = [];
    this.valvesEx = [];
    this.cylZs = cylZs;
    this.crankOffsets = crankOffsets;
    this.firingPhase = firingPhase;

    const pistonGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.44, 24);
    const linerGeo = new THREE.CylinderGeometry(0.415, 0.415, 1.35, 24, 1, true);
    const linerMat = new THREE.MeshStandardMaterial({
      color: 0x9aa0a8,
      metalness: 0.85,
      roughness: 0.25,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.28,
    });
    const rodGeo = new THREE.BoxGeometry(0.11, 0.92, 0.14);
    const valveStemGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.62, 10);
    const valveHeadGeo = new THREE.CylinderGeometry(0.125, 0.11, 0.05, 14);

    for (let i = 0; i < 4; i++) {
      const z = cylZs[i];
      const liner = new THREE.Mesh(linerGeo, linerMat);
      liner.position.set(0, -0.02, z);
      this.blockGroup.add(liner);

      const piston = new THREE.Mesh(pistonGeo, this.matPiston);
      piston.position.set(0, 0.1, z);
      this.engineRoot.add(piston);
      this.pistons.push(piston);

      // Crown amber stripe
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.395, 0.018, 8, 24), this.matAccent);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.12;
      piston.add(ring);

      const rod = new THREE.Mesh(rodGeo, this.matCrank);
      rod.position.set(0, -0.4, z);
      this.engineRoot.add(rod);
      this.conRods.push(rod);

      // Combustion glow sphere
      const sparkMat = new THREE.MeshBasicMaterial({
        color: 0xffaa22,
        transparent: true,
        opacity: 0,
      });
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 14), sparkMat);
      spark.position.set(0, 0.68, z);
      this.engineRoot.add(spark);
      this.sparks.push(spark);

      // Intake & exhaust valves
      const makeValve = (x) => {
        const g = new THREE.Group();
        const stem = new THREE.Mesh(valveStemGeo, this.matValve);
        const head = new THREE.Mesh(valveHeadGeo, this.matValve);
        head.position.y = -0.3;
        g.add(stem, head);
        g.position.set(x, 1.15, z);
        this.engineRoot.add(g);
        return g;
      };
      this.valvesIn.push(makeValve(-0.18));
      this.valvesEx.push(makeValve(0.18));
    }

    // Crankshaft assembly
    this.crankGroup = new THREE.Group();
    this.crankGroup.position.set(0, -1.08, 0);
    const mainShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.9, 16), this.matCrank);
    mainShaft.rotation.x = Math.PI / 2;
    this.crankGroup.add(mainShaft);

    for (let i = 0; i < 4; i++) {
      const z = cylZs[i];
      const off = crankOffsets[i];
      const throwY = Math.cos(off) * 0.34;
      const throwX = Math.sin(off) * 0.34;
      const web1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.1), this.matCrank);
      web1.position.set(throwX * 0.4, throwY * 0.4, z - 0.18);
      const web2 = web1.clone();
      web2.position.z = z + 0.18;
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.36, 12), this.matAccent);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(throwX, throwY, z);
      this.crankGroup.add(web1, web2, pin);
    }

    // Flywheel (rear)
    const flywheel = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.16, 32), this.matCrank);
    flywheel.rotation.x = Math.PI / 2;
    flywheel.position.set(0, 0, -2.42);
    this.crankGroup.add(flywheel);

    // Crank pulley (front)
    this.crankPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 24), this.matAccent);
    this.crankPulley.rotation.x = Math.PI / 2;
    this.crankPulley.position.set(0, 0, 2.38);
    this.crankGroup.add(this.crankPulley);
    this.engineRoot.add(this.crankGroup);

    // Cylinder head + Cam cover
    this.camCoverGroup = new THREE.Group();
    const headBase = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.5, 4.28), this.matBlock);
    headBase.position.set(0, 0.92, 0);
    const camCover = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.44, 4.1), this.matCamCover);
    camCover.position.set(0, 1.48, 0);
    const coverRib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 3.6), this.matAccent);
    coverRib.position.set(0, 1.72, 0);
    // Oil filler cap
    const oilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 16), new THREE.MeshStandardMaterial({
      color: 0x222222,
      roughness: 0.4,
    }));
    oilCap.position.set(0.32, 1.74, 1.5);
    this.camCoverGroup.add(headBase, camCover, coverRib, oilCap);

    // Dual camshafts
    const camGeo = new THREE.CylinderGeometry(0.08, 0.08, 4.2, 12);
    camGeo.rotateX(Math.PI / 2);
    this.camIn = new THREE.Mesh(camGeo, this.matValve);
    this.camIn.position.set(-0.28, 1.32, 0);
    this.camEx = new THREE.Mesh(camGeo, this.matValve);
    this.camEx.position.set(0.28, 1.32, 0);
    this.camGear = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 24), this.matAccent);
    this.camGear.rotation.x = Math.PI / 2;
    this.camGear.position.set(0, 1.25, 2.38);
    this.camCoverGroup.add(this.camIn, this.camEx, this.camGear);
    this.engineRoot.add(this.camCoverGroup);

    // Intake plenum (left side)
    this.intakeGroup = new THREE.Group();
    const plenum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 3.4, 20), this.matIntake);
    plenum.rotation.x = Math.PI / 2;
    plenum.position.set(-1.55, 1.05, 0);
    this.intakeGroup.add(plenum);
    for (let i = 0; i < 4; i++) {
      const runner = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.28), this.matIntake);
      runner.position.set(-1.12, 0.96, cylZs[i]);
      runner.rotation.z = 0.18;
      this.intakeGroup.add(runner);
    }
    // Throttle body
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.45, 16), this.matAccent);
    tb.rotation.x = Math.PI / 2;
    tb.position.set(-1.55, 1.05, 1.88);
    this.intakeGroup.add(tb);
    this.engineRoot.add(this.intakeGroup);

    // Exhaust manifold & Heat shield (right side)
    this.exhaustGroup = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.95, 12), this.matExhaust);
      tube.rotation.z = Math.PI / 2 - 0.3;
      tube.position.set(1.12, 0.42, cylZs[i]);
      this.exhaustGroup.add(tube);
    }
    const collector = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.2, 16), this.matExhaust);
    collector.rotation.x = Math.PI / 2;
    collector.position.set(1.5, 0.15, 0);
    this.heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 3.45), new THREE.MeshStandardMaterial({
      color: 0xc2b8a3,
      metalness: 0.8,
      roughness: 0.35,
    }));
    this.heatShield.position.set(1.62, 0.45, 0);
    this.exhaustGroup.add(collector, this.heatShield);
    this.engineRoot.add(this.exhaustGroup);

    // Alternator (front right)
    this.alternator = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.56, 20), new THREE.MeshStandardMaterial({
      color: 0xa1a8b0,
      metalness: 0.82,
      roughness: 0.32,
    }));
    this.alternator.rotation.x = Math.PI / 2;
    this.alternator.position.set(1.18, -0.45, 2.02);
    this.engineRoot.add(this.alternator);

    // Timing belt (front)
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85 });
    const beltL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.38, 0.14), beltMat);
    beltL.position.set(-0.35, 0.08, 2.38);
    const beltR = beltL.clone();
    beltR.position.x = 0.35;
    this.engineRoot.add(beltL, beltR);

    // Reference anchors for 3D callout labels
    this.calloutAnchors = [
      { text: 'Intake plenum', local: new THREE.Vector3(-1.55, 1.45, 0) },
      { text: 'Cam cover', local: new THREE.Vector3(0, 2.05, 0.4) },
      { text: 'Alternator', local: new THREE.Vector3(1.18, -0.45, 2.2) },
      { text: 'Heat shield', local: new THREE.Vector3(1.72, 0.85, -0.3) },
    ];
  }

  buildCalloutEls() {
    if (!this.labelsLayer) return;
    this.labelsLayer.innerHTML = '';
    this.calloutEls = this.calloutAnchors.map((a) => {
      const el = document.createElement('div');
      el.className = 'eng-callout';
      el.textContent = a.text;
      el.style.display = 'none';
      this.labelsLayer.appendChild(el);
      return el;
    });
  }

  bindEvents() {
    const dom = this.renderer.domElement;
    dom.style.cursor = 'grab';
    this._onDown = (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
    };
    this._onMove = (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.targetYaw -= dx * 0.008;
      this.targetPitch = Math.max(-0.5, Math.min(1.25, this.targetPitch + dy * 0.008));
    };
    this._onUp = () => {
      this.dragging = false;
      dom.style.cursor = 'grab';
    };
    this._onWheel = (e) => {
      e.preventDefault();
      this.targetDistance = Math.max(4.5, Math.min(14, this.targetDistance + e.deltaY * 0.004));
    };

    dom.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointermove', this._onMove);
    window.addEventListener('pointerup', this._onUp);
    dom.addEventListener('wheel', this._onWheel, { passive: false });
  }

  setState({ rpm, tps, viewMode, highlights, slowMo, paused, showLabels, theme }) {
    if (rpm !== undefined) this.rpm = rpm;
    if (tps !== undefined) this.tps = tps;
    if (viewMode !== undefined) this.viewMode = viewMode;
    if (highlights !== undefined) this.highlights = { ...highlights };
    if (slowMo !== undefined) this.slowMo = slowMo;
    if (paused !== undefined) this.paused = paused;
    if (showLabels !== undefined) this.showLabels = showLabels;
    if (theme !== undefined) {
      this.theme = theme;
      if (this.floorMat) this.floorMat.color.setHex(theme === 'light' ? 0xc8beaa : 0x1b1814);
    }
  }

  setCameraPreset(preset) {
    if (preset === 'front') {
      this.targetYaw = 0.02;
      this.targetPitch = 0.14;
      this.targetDistance = 8.2;
    } else if (preset === 'iso') {
      this.targetYaw = 0.68;
      this.targetPitch = 0.38;
      this.targetDistance = 8.4;
    } else if (preset === 'chambers') {
      this.targetYaw = 1.48;
      this.targetPitch = 0.22;
      this.targetDistance = 6.2;
    } else if (preset === 'top') {
      this.targetYaw = 0.1;
      this.targetPitch = 1.18;
      this.targetDistance = 8.6;
    }
  }

  onResize() {
    if (!this.renderer || this.disposed) return;
    const w = this.container.clientWidth || 560;
    const h = this.container.clientHeight || 420;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  loop(now) {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // Smooth camera
    this.yaw += (this.targetYaw - this.yaw) * 0.12;
    this.pitch += (this.targetPitch - this.pitch) * 0.12;
    this.distance += (this.targetDistance - this.distance) * 0.12;

    this.camera.position.set(
      Math.sin(this.yaw) * Math.cos(this.pitch) * this.distance,
      Math.sin(this.pitch) * this.distance + 0.3,
      Math.cos(this.yaw) * Math.cos(this.pitch) * this.distance
    );
    this.camera.lookAt(0, 0.05, 0);

    // Advance crankshaft angle based on RPM (scaled visually so motion is readable)
    if (!this.paused) {
      const visualSpeed = (this.rpm / 60) * 0.52 * (this.slowMo ? 0.15 : 1);
      this.crankAngle += visualSpeed * Math.PI * 2 * dt;
    }

    // View mode animation (Exploded offsets, X-ray opacity, Car bay)
    const expTarget = this.viewMode === 'exploded' ? 1 : 0;
    this._exp = (this._exp ?? expTarget) + (expTarget - (this._exp ?? expTarget)) * 0.1;

    this.camCoverGroup.position.y = this._exp * 0.9;
    this.intakeGroup.position.x = -this._exp * 0.72;
    this.exhaustGroup.position.x = this._exp * 0.72;
    this.oilPan.position.y = -1.65 - this._exp * 0.45;
    this.carBay.visible = this.viewMode === 'incar';

    const xray = this.viewMode === 'xray';
    this.matBlock.opacity = xray ? 0.14 : this.viewMode === 'exploded' ? 0.28 : 0.92;
    this.matCamCover.opacity = xray ? 0.22 : 1;
    this.matIntake.opacity = xray ? 0.28 : 1;
    this.matExhaust.opacity = xray ? 0.32 : 1;

    // Component highlights
    this.matValve.emissive?.setHex(this.highlights.valves ? 0x3b82f6 : 0x000000);
    this.matValve.emissiveIntensity = this.highlights.valves ? 0.85 : 0;
    this.matPiston.emissive?.setHex(this.highlights.pistons ? 0xf5b82e : 0x000000);
    this.matPiston.emissiveIntensity = this.highlights.pistons ? 0.65 : 0;
    this.matCrank.emissive?.setHex(this.highlights.crankshaft ? 0x22c55e : 0x000000);
    this.matCrank.emissiveIntensity = this.highlights.crankshaft ? 0.7 : 0;

    // Animate crank, pistons, con-rods, valves, combustion sparks
    this.crankGroup.rotation.z = this.crankAngle;
    this.camGear.rotation.z = this.crankAngle * 0.5;
    this.camIn.rotation.z = this.crankAngle * 0.5;
    this.camEx.rotation.z = this.crankAngle * 0.5;

    for (let i = 0; i < 4; i++) {
      const a = this.crankAngle + this.crankOffsets[i];
      const strokeY = Math.cos(a) * 0.34;
      const strokeX = Math.sin(a) * 0.34;
      const pY = 0.06 + strokeY;
      this.pistons[i].position.y = pY;

      const pinY = -1.08 + strokeY;
      const pinX = strokeX;
      this.conRods[i].position.set(pinX * 0.5, (pY + pinY) * 0.5, this.cylZs[i]);
      this.conRods[i].rotation.z = Math.atan2(pinX, pY - pinY);

      // Valves open on intake/exhaust stroke
      const cycle = (this.crankAngle + this.firingPhase[i]) % (Math.PI * 4);
      const liftIn = cycle > Math.PI && cycle < Math.PI * 2 ? Math.sin(cycle - Math.PI) * 0.16 : 0;
      const liftEx = cycle > Math.PI * 3 && cycle < Math.PI * 4 ? Math.sin(cycle - Math.PI * 3) * 0.16 : 0;
      this.valvesIn[i].position.y = 1.15 - liftIn + this._exp * 0.42;
      this.valvesEx[i].position.y = 1.15 - liftEx + this._exp * 0.42;

      // Spark flash at TDC compression
      const sparkAmt = this.rpm > 100 && cycle < 0.55 ? (1 - cycle / 0.55) * (0.4 + 0.6 * (this.tps / 100)) : 0;
      this.sparks[i].material.opacity = sparkAmt * (this.viewMode === 'full' ? 0.35 : 0.9);
      this.sparks[i].scale.setScalar(0.65 + sparkAmt * 0.75);
    }

    this.renderer.render(this.scene, this.camera);
    this.updateCallouts();
  }

  updateCallouts() {
    if (!this.calloutEls || !this.renderer) return;
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    for (let i = 0; i < this.calloutAnchors.length; i++) {
      const el = this.calloutEls[i];
      if (!this.showLabels) {
        el.style.display = 'none';
        continue;
      }
      const p = this.calloutAnchors[i].local.clone();
      if (i === 0) p.x -= this._exp * 0.72;
      if (i === 1) p.y += this._exp * 0.9;
      if (i === 3) p.x += this._exp * 0.72;
      p.project(this.camera);
      if (p.z > 1) {
        el.style.display = 'none';
        continue;
      }
      el.style.display = 'block';
      el.style.left = `${(p.x * 0.5 + 0.5) * w}px`;
      el.style.top = `${(-p.y * 0.5 + 0.5) * h}px`;
    }
  }

  dispose() {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.resizeObs) this.resizeObs.disconnect();
    window.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
