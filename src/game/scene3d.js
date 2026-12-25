import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';
import { getLocalizedBookName } from '../data/i18nBooks.js';

function gridToWorld(gx, gz, gridSize) {
  const half = (gridSize - 1) / 2;
  return {
    x: gx - half,
    z: gz - half,
  };
}

function createBookLabelSprite(text) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 384;
  canvas.height = 96;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // High-contrast pill background
  ctx.fillStyle = 'rgba(10, 16, 38, 0.94)';
  ctx.strokeStyle = 'rgba(255, 224, 120, 0.98)';
  ctx.lineWidth = 4;

  const r = 20;
  const x = 10;
  const y = 12;
  const w = canvas.width - 20;
  const h = canvas.height - 24;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = '800 32px "Inter", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(3.2, 0.8, 1);
  sprite.position.set(0, 1.35, 0);
  sprite.renderOrder = 10;
  return sprite;
}

export class AngelScene3D {
  constructor(container, gridSize) {
    this.container = container;
    this.gridSize = gridSize;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f1730);
    this.scene.fog = new THREE.FogExp2(0x0f1730, 0.008);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);
    this.camera.position.set(0, 17.5, 13.5);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = false;
    container.appendChild(this.renderer.domElement);

    this.segmentMeshes = [];
    this.bookMeshes = new Map();
    this.particles = [];
    this.starField = null;
    this.language = 'en';

    this._setupLights();
    this._setupSanctuaryBoard();
    this._setupStars();
    this._createAngelHead();

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0xfff6d6, 0x243566, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe8a3, 1.35);
    sun.position.set(8, 18, 10);
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x7cc4ff, 0.55);
    rim.position.set(-10, 8, -10);
    this.scene.add(rim);
  }

  _setupSanctuaryBoard() {
    const boardSpan = this.gridSize;

    // Celestial marble platform
    const platformGeo = new THREE.BoxGeometry(boardSpan + 0.6, 0.6, boardSpan + 0.6);
    const platformMat = new THREE.MeshStandardMaterial({
      color: 0x1c284d,
      roughness: 0.45,
      metalness: 0.15,
    });
    const platform = new THREE.Mesh(platformGeo, platformMat);
    platform.position.y = -0.35;
    this.scene.add(platform);

    // Subtle glowing grid lines
    const grid = new THREE.GridHelper(boardSpan, this.gridSize, 0xf6d365, 0x34467a);
    grid.position.y = -0.04;
    grid.material.opacity = 0.45;
    grid.material.transparent = true;
    this.scene.add(grid);

    // Permeable ethereal portal rim
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.42,
      roughness: 0.25,
    });

    const half = boardSpan / 2 + 0.12;
    const h = 0.24;
    const t = 0.18;

    const north = new THREE.Mesh(new THREE.BoxGeometry(boardSpan + 0.42, h, t), railMat);
    north.position.set(0, 0.08, -half);
    const south = north.clone();
    south.position.set(0, 0.08, half);

    const east = new THREE.Mesh(new THREE.BoxGeometry(t, h, boardSpan + 0.42), railMat);
    east.position.set(half, 0.08, 0);
    const west = east.clone();
    west.position.set(-half, 0.08, 0);

    this.scene.add(north, south, east, west);

    // Corner light pillars
    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.1, 12);
    const orbGeo = new THREE.SphereGeometry(0.22, 12, 12);
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });

    [
      [-half, -half],
      [half, -half],
      [-half, half],
      [half, half],
    ].forEach(([px, pz]) => {
      const pillar = new THREE.Mesh(pillarGeo, railMat);
      pillar.position.set(px, 0.5, pz);
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(px, 1.15, pz);
      this.scene.add(pillar, orb);
    });
  }

  _setupStars() {
    const count = 220;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 60;
      positions[i * 3 + 1] = Math.random() * 18 - 6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfff2c2,
      size: 0.16,
      transparent: true,
      opacity: 0.75,
    });
    this.starField = new THREE.Points(geo, mat);
    this.scene.add(this.starField);
  }

  _createAngelHead() {
    this.angelGroup = new THREE.Group();

    // Radiant head
    const headGeo = new THREE.SphereGeometry(0.42, 20, 20);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe49e,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 0.42;
    this.angelGroup.add(head);

    // Halo
    const haloGeo = new THREE.TorusGeometry(0.32, 0.05, 10, 24);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xffdf6b });
    this.haloMesh = new THREE.Mesh(haloGeo, haloMat);
    this.haloMesh.rotation.x = Math.PI / 2;
    this.haloMesh.position.y = 0.98;
    this.angelGroup.add(this.haloMesh);

    // Feathered wings (left & right)
    const wingGeo = new THREE.BoxGeometry(0.7, 0.08, 0.34);
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf5,
      emissive: 0xd9ecff,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });

    this.leftWingPivot = new THREE.Group();
    this.leftWingPivot.position.set(-0.26, 0.46, 0.05);
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.set(-0.34, 0, 0);
    this.leftWingPivot.add(leftWing);

    this.rightWingPivot = new THREE.Group();
    this.rightWingPivot.position.set(0.26, 0.46, 0.05);
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(0.34, 0, 0);
    this.rightWingPivot.add(rightWing);

    this.angelGroup.add(this.leftWingPivot, this.rightWingPivot);
    this.scene.add(this.angelGroup);
  }

  _ensureTailLength(count) {
    const segGeo = new THREE.SphereGeometry(0.3, 14, 14);
    while (this.segmentMeshes.length < count) {
      const idx = this.segmentMeshes.length;
      const t = Math.min(1, idx / 25);
      const color = new THREE.Color().lerpColors(
        new THREE.Color(0xfff5cc),
        new THREE.Color(0x88ccff),
        t
      );
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(segGeo, mat);
      this.scene.add(mesh);
      this.segmentMeshes.push(mesh);
    }
    while (this.segmentMeshes.length > count) {
      const removed = this.segmentMeshes.pop();
      this.scene.remove(removed);
      removed.geometry.dispose();
      removed.material.dispose();
    }
  }

  setLanguage(lang) {
    this.language = lang || 'en';
  }

  _syncBooks(booksOnBoard, elapsed) {
    const activeKeys = new Set(
      booksOnBoard.map((b) => `${this.language}:${b.book.order}:${b.x},${b.z}`)
    );

    for (const [key, entry] of this.bookMeshes.entries()) {
      if (!activeKeys.has(key)) {
        this.scene.remove(entry.group);
        entry.group.traverse((child) => {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (child.material.map) child.material.map.dispose();
            child.material.dispose();
          }
        });
        this.bookMeshes.delete(key);
      }
    }

    for (const item of booksOnBoard) {
      const key = `${this.language}:${item.book.order}:${item.x},${item.z}`;
      let entry = this.bookMeshes.get(key);
      if (!entry) {
        const group = new THREE.Group();

        // Sacred book tome mesh (bright, fog-free, with glowing ground ring)
        const coverGeo = new THREE.BoxGeometry(0.82, 0.24, 0.62);
        const coverMat = new THREE.MeshStandardMaterial({
          color: 0xffe066,
          emissive: 0xd99b16,
          emissiveIntensity: 0.75,
          roughness: 0.25,
          metalness: 0.35,
          fog: false,
        });
        const cover = new THREE.Mesh(coverGeo, coverMat);

        const pagesGeo = new THREE.BoxGeometry(0.74, 0.18, 0.54);
        const pagesMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfff0c2,
          emissiveIntensity: 0.35,
          fog: false,
        });
        const pages = new THREE.Mesh(pagesGeo, pagesMat);
        pages.position.x = 0.03;

        const ringGeo = new THREE.RingGeometry(0.46, 0.62, 24);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xffe484,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
          fog: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = -0.32;

        const label = createBookLabelSprite(
          getLocalizedBookName(item.book.order, this.language)
        );

        group.add(cover, pages, ring, label);

        const pos = gridToWorld(item.x, item.z, this.gridSize);
        group.position.set(pos.x, 0.42, pos.z);
        this.scene.add(group);
        entry = { group, cover, pages, ring };
        this.bookMeshes.set(key, entry);
      }

      // Gentle bobbing & rotation
      const bob = Math.sin(elapsed * 3.2 + item.book.order) * 0.09;
      entry.cover.position.y = bob;
      entry.pages.position.y = bob;
      entry.cover.rotation.y = elapsed * 1.1 + item.book.order;
      entry.pages.rotation.y = entry.cover.rotation.y;
    }
  }

  spawnBurst(gx, gz, colorHex = 0xffe073, count = 18) {
    const world = gridToWorld(gx, gz, this.gridSize);
    const geo = new THREE.SphereGeometry(0.09, 6, 6);

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(world.x, 0.45, world.z);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 2.8;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 1.8 + Math.random() * 2.5,
        vz: Math.sin(angle) * speed,
        life: 0.75,
        maxLife: 0.75,
      });
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 5.2 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    }
  }

  render(engine, interpAlpha, dt, elapsed) {
    const snake = engine.snake;
    const prev = engine.prevSnake;

    // Smoothly interpolate angel head (snap without streaking on wall wrap-around)
    const headCurr = snake[0];
    const headPrev = prev[0] || headCurr;
    const headWrapped =
      Math.abs(headCurr.x - headPrev.x) > 1 || Math.abs(headCurr.z - headPrev.z) > 1;
    const hx = headWrapped ? headCurr.x : headPrev.x + (headCurr.x - headPrev.x) * interpAlpha;
    const hz = headWrapped ? headCurr.z : headPrev.z + (headCurr.z - headPrev.z) * interpAlpha;
    const headWorld = gridToWorld(hx, hz, this.gridSize);

    this.angelGroup.position.set(headWorld.x, 0, headWorld.z);

    // Face movement direction
    const targetYaw = Math.atan2(engine.direction.x, engine.direction.z);
    this.angelGroup.rotation.y = targetYaw;

    // Wing flap & halo float
    const flap = Math.sin(elapsed * 13) * 0.42;
    this.leftWingPivot.rotation.z = flap;
    this.rightWingPivot.rotation.z = -flap;
    this.haloMesh.position.y = 0.98 + Math.sin(elapsed * 4) * 0.04;

    // Tail segments
    const tailCount = Math.max(0, snake.length - 1);
    this._ensureTailLength(tailCount);

    for (let i = 1; i < snake.length; i++) {
      const curr = snake[i];
      const pSeg = prev[i] || curr;
      const wrapped = Math.abs(curr.x - pSeg.x) > 1 || Math.abs(curr.z - pSeg.z) > 1;
      const sx = wrapped ? curr.x : pSeg.x + (curr.x - pSeg.x) * interpAlpha;
      const sz = wrapped ? curr.z : pSeg.z + (curr.z - pSeg.z) * interpAlpha;
      const w = gridToWorld(sx, sz, this.gridSize);

      const mesh = this.segmentMeshes[i - 1];
      const scale = Math.max(0.48, 0.92 - i * 0.012);
      mesh.scale.setScalar(scale);
      mesh.position.set(w.x, 0.34 + Math.sin(elapsed * 5 - i * 0.5) * 0.05, w.z);
    }

    // Books & particles
    this._syncBooks(engine.booksOnBoard, elapsed);
    this._updateParticles(dt);

    // Subtle camera follow
    const targetCamX = headWorld.x * 0.22;
    const targetCamZ = 13.5 + headWorld.z * 0.16;
    this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 4);
    this.camera.position.z += (targetCamZ - this.camera.position.z) * Math.min(1, dt * 4);
    this.camera.lookAt(headWorld.x * 0.14, 0, headWorld.z * 0.1);

    if (this.starField) {
      this.starField.rotation.y = elapsed * 0.015;
    }

    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
