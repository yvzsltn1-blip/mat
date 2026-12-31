// 7. sınıf 3B laboratuvarları · ortak WebGL stüdyosu (three.js): ışık, yumuşak gölge, zemin, kamera.
// three.js CDN'den bir kez yüklenir; yüklenemezse laboratuvarlar 2B çizimde kalır.
(function(root){
  'use strict';
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
  const H = Math.PI / 2;
  let promise = null;

  function webglOk() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) { return false; }
  }
  function load() {
    if (!promise) {
      promise = (typeof document === 'undefined' || !webglOk()) ? Promise.resolve(null)
        : import(THREE_URL).catch(e => { console.warn('three.js yüklenemedi; 2B çizim kullanılıyor.', e); return null; });
    }
    return promise;
  }

  // Yuvarlak kenarlı kutu (yerel 0..1 küp ya da kart). inset: kenardan boşluk, r: köşe yarıçapı.
  function roundedBox(THREE, { inset = 0.03, r = 0.09, depth = 1, bevel = 0.05, curve = 8 } = {}) {
    const s = new THREE.Shape(), a = inset + bevel, b = 1 - inset - bevel;
    s.moveTo(a + r, a); s.lineTo(b - r, a); s.quadraticCurveTo(b, a, b, a + r); s.lineTo(b, b - r); s.quadraticCurveTo(b, b, b - r, b);
    s.lineTo(a + r, b); s.quadraticCurveTo(a, b, a, b - r); s.lineTo(a, a + r); s.quadraticCurveTo(a, a, a + r, a);
    const d = depth - 2 * inset - 2 * bevel;
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: curve });
    g.rotateX(H); g.translate(0, d + bevel + inset, 0); g.computeVertexNormals();
    return g;
  }

  function studio(THREE, canvas, opts = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(opts.fov || 30, 1, 0.1, 300);
    const trash = [];
    const keep = x => { trash.push(x); return x; };

    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(keep(new THREE.BoxGeometry(30, 30, 30)), keep(new THREE.MeshBasicMaterial({ color: 0xdfe6f2, side: THREE.BackSide }))));
    const panel = (w, h, pos, c) => { const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: THREE.DoubleSide }))); m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m); };
    panel(14, 8, [0, 13, 4], 5); panel(10, 6, [-12, 6, -6], 2.2); panel(8, 8, [12, 5, 8], 1.6);
    const envTex = pmrem.fromScene(env, 0.035).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.32;

    scene.add(new THREE.HemisphereLight(0xffffff, 0xc4d0e4, 0.95));
    const key = new THREE.DirectionalLight(0xfff4e6, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 6; key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03;
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0xdce7ff, 0.85); rim.position.set(-6, 4, -7); scene.add(rim);

    const shadowFloor = new THREE.Mesh(keep(new THREE.PlaneGeometry(120, 120)), keep(new THREE.ShadowMaterial({ opacity: 0.2 })));
    shadowFloor.rotation.x = -H; shadowFloor.receiveShadow = true; shadowFloor.renderOrder = 2; scene.add(shadowFloor);
    const gridTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
      g.strokeStyle = 'rgba(70,92,135,.13)'; g.lineWidth = 2;
      for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 1024); g.moveTo(0, i * 64); g.lineTo(1024, i * 64); g.stroke(); }
      g.globalCompositeOperation = 'destination-in';
      const rg = g.createRadialGradient(512, 512, 60, 512, 512, 470); rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 1024, 1024);
      const t = new THREE.CanvasTexture(c); t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace; return keep(t);
    })();
    const grid = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), keep(new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false })));
    grid.rotation.x = -H; grid.position.y = -0.003; grid.renderOrder = 1; scene.add(grid);

    // Kamera: hedef ve yarıçapa yumuşak geçişle yerleş. cam: {yaw, pitch, zoom}
    const sm = { x: 0, y: 0, z: 0, r: 2, init: false };
    function place(cam, target, r, w, h, opt = {}) {
      if (!sm.init) Object.assign(sm, { x: target[0], y: target[1], z: target[2], r, init: true });
      const L = 0.16, dx = target[0] - sm.x, dy = target[1] - sm.y, dz = target[2] - sm.z, dr = r - sm.r;
      sm.x += dx * L; sm.y += dy * L; sm.z += dz * L; sm.r += dr * L;
      const moving = Math.abs(dx) + Math.abs(dy) + Math.abs(dz) + Math.abs(dr) > 0.002;
      const fov = camera.fov * Math.PI / 180, aspect = w / h;
      let dist = sm.r / Math.tan(fov / 2) * (aspect < 1 ? 1.04 : (opt.fit || 0.95)) / cam.zoom;
      if (aspect < 1) dist /= Math.max(.55, aspect);
      const yaw = cam.yaw, pitch = Math.min(H - 0.015, Math.max(0.06, cam.pitch));
      camera.position.set(sm.x - Math.sin(yaw) * Math.cos(pitch) * dist, sm.y + Math.sin(pitch) * dist, sm.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      camera.lookAt(sm.x, sm.y - sm.r * ((opt.drop != null ? opt.drop : 0.16) + (aspect < 1 ? 0.18 : 0)), sm.z);
      const span = Math.max(13, sm.r * 6);
      grid.scale.set(span, span, 1); grid.position.set(sm.x, -0.003, sm.z);
      key.position.set(sm.x + 3.5 + sm.r, 9 + sm.r * 1.5, sm.z + 5 + sm.r); key.target.position.set(sm.x, 0, sm.z);
      const sc = key.shadow.camera, ext = Math.ceil(sm.r * 1.6 + 2);
      if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 0.5; sc.far = 60 + sm.r * 4; sc.updateProjectionMatrix(); }
      return moving;
    }
    function resize(w, h, dpr) {
      renderer.setPixelRatio(Math.min(2, dpr));
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    function dispose() {
      trash.forEach(x => x.dispose && x.dispose());
      envTex.dispose(); pmrem.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    }
    // Dünya noktasını tuval üzerindeki piksele çevir
    const v3 = new THREE.Vector3();
    function toScreen(p, w, h) { v3.set(p[0], p[1], p[2]).project(camera); return [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h, v3.z]; }
    return { renderer, scene, camera, key, keep, place, resize, dispose, toScreen, maxAniso };
  }

  root.MatSolidGL = { load, studio, roundedBox };
})(typeof window !== 'undefined' ? window : globalThis);
