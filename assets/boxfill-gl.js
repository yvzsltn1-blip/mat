// Birim küplerle doldurma · WebGL görüntüsü: yuvarlak kenarlı cilalı küpler, cam prizma, renkli ayrıt çubukları,
// tabanda birim kare ızgarası, düşen küpler, dolunca dalga efekti. Lab nesnesi (L) durumu ve renkleri sağlar.
(function(root){
  'use strict';
  const H = Math.PI / 2;
  const DROP_MS = 420, FX_MS = 1400, MAX = 1000;

  function create(THREE, canvas, L) {
    const G = root.MatSolidGL, st = G.studio(THREE, canvas), { scene, keep } = st;
    const S = L.S;

    const cubeGeo = keep(G.roundedBox(THREE, { inset: 0.035, r: 0.1, bevel: 0.045 }));
    const cubeMat = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 }));
    const inst = new THREE.InstancedMesh(cubeGeo, cubeMat, MAX);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.castShadow = true; inst.receiveShadow = true; inst.count = 0;
    inst.setColorAt(0, new THREE.Color(1, 1, 1));
    inst.frustumCulled = false;
    scene.add(inst);

    // Cam prizma
    const boxGeo = keep(new THREE.BoxGeometry(1, 1, 1).translate(.5, .5, .5));
    const innerMat = keep(new THREE.MeshStandardMaterial({ color: 0xd3e2f7, transparent: true, opacity: 0.3, side: THREE.BackSide, depthWrite: false, roughness: 0.25 }));
    const outerMat = keep(new THREE.MeshPhysicalMaterial({ color: 0xeaf3ff, transparent: true, opacity: 0.1, roughness: 0.05, clearcoat: 1, side: THREE.FrontSide, depthWrite: false }));
    const inner = new THREE.Mesh(boxGeo, innerMat), outer = new THREE.Mesh(boxGeo, outerMat);
    inner.renderOrder = 1; outer.renderOrder = 6;
    scene.add(inner, outer);

    // Taban: birim kare ızgarası (taban alanı = a × b birim kare)
    const cellTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(56,84,135,.5)'; g.lineWidth = 5; g.strokeRect(2.5, 2.5, 123, 123);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = st.maxAniso; t.colorSpace = THREE.SRGBColorSpace; return keep(t);
    })();
    const baseMat = keep(new THREE.MeshStandardMaterial({ map: cellTex, transparent: true, depthWrite: false, roughness: 0.9 }));
    const base = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1).rotateX(-H).translate(.5, 0, .5)), baseMat);
    base.position.y = 0.004; base.receiveShadow = true; base.renderOrder = 2; scene.add(base);

    // Ayrıt çubukları
    const edgeGeo = keep(new THREE.CylinderGeometry(1, 1, 1, 12));
    const navy = keep(new THREE.MeshStandardMaterial({ color: 0x2b3356, roughness: 0.45, transparent: true }));
    const inkMat = k => keep(new THREE.MeshStandardMaterial({ color: L.INK[k], roughness: 0.35, emissive: L.INK[k], emissiveIntensity: 0.25 }));
    const ink = { a: inkMat('a'), b: inkMat('b'), c: inkMat('c') };
    const edges = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(edgeGeo, navy); m.castShadow = true; scene.add(m); return m; });

    // Dolunca yerde dalga
    const ring = new THREE.Mesh(keep(new THREE.RingGeometry(0.94, 1, 96)), keep(new THREE.MeshBasicMaterial({ color: 0x37b24d, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })));
    ring.rotation.x = -H; ring.renderOrder = 3; scene.add(ring);

    const mat = new THREE.Matrix4(), col = new THREE.Color(), colCache = new Map();
    const colorFor = hex => { let c = colCache.get(hex); if (!c) { c = new THREE.Color(hex); colCache.set(hex, c); } return c; };
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), q = new THREE.Quaternion();
    function rod(m, p, qd, radius, material) {
      dir.set(qd[0] - p[0], qd[1] - p[1], qd[2] - p[2]);
      const len = dir.length(); dir.normalize();
      m.position.set((p[0] + qd[0]) / 2, (p[1] + qd[1]) / 2, (p[2] + qd[2]) / 2);
      m.quaternion.copy(q.setFromUnitVectors(up, dir));
      m.scale.set(radius, len + radius * 2, radius);
      m.material = material;
    }

    function draw(_ctx, w, h, now) {
      let more = L.advance(now);
      const { a, b, c } = S, gap = S.explode * 0.7, top = c + (c - 1) * gap;
      const yOf = y => y * (1 + gap);
      // Önce kamera: etiketler ve ayrıt seçimi bu karedeki kameraya göre hesaplanır
      if (st.place(S.cam, [a / 2, top / 2, b / 2], Math.hypot(a, top, b) / 2 + 0.45, w, h, { drop: 0.3, fit: 1.32 })) more = true;
      st.camera.updateMatrixWorld();

      // Küpler
      let n = 0;
      for (let k = 0; k < S.filled && n < MAX; k++) {
        const [x, y, z] = L.cellAt(k), t0 = L.landAt(x, y, z);
        const kk = t0 ? Math.min(1, (now - t0) / DROP_MS) : 1;
        if (kk < 1) more = true;
        const fall = kk < 1 ? Math.pow(1 - kk, 3) * (2.4 + top * 0.3) : 0;
        inst.setMatrixAt(n, mat.makeTranslation(x, yOf(y) + fall, z));
        inst.setColorAt(n, colorFor(L.colorOf(x, y, z)));
        n++;
      }
      inst.count = n;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

      // Kutu, taban ve ayrıtlar
      const glass = L.showBox ? 1 - Math.min(1, S.explode * 2.5) : 0;
      inner.visible = outer.visible = glass > 0.02;
      inner.scale.set(a, top, b); outer.scale.set(a, top, b);
      innerMat.opacity = 0.3 * glass; outerMat.opacity = 0.1 * glass;
      base.scale.set(a, 1, b); cellTex.repeat.set(a, b);

      const cp = st.camera.position;
      const zA = cp.z > b / 2 ? b : 0, xB = cp.x > a / 2 ? a : 0;
      const verts = [[0, 0], [a, 0], [a, b], [0, b]].map(([x, z]) => ({ x, z, s: st.toScreen([x, 0, z], w, h)[0] })).sort((p, r) => r.s - p.s);
      const vC = verts[0];
      const E = [];
      for (const y of [0, top]) for (const z of [0, b]) E.push({ p: [0, y, z], q: [a, y, z], k: y === 0 && z === zA ? 'a' : '' });
      for (const y of [0, top]) for (const x of [0, a]) E.push({ p: [x, y, 0], q: [x, y, b], k: y === 0 && x === xB ? 'b' : '' });
      for (const x of [0, a]) for (const z of [0, b]) E.push({ p: [x, 0, z], q: [x, top, z], k: x === vC.x && z === vC.z ? 'c' : '' });
      navy.opacity = glass;
      E.forEach((e, i) => {
        const showPlain = glass > 0.02, m = edges[i];
        m.visible = !!e.k || showPlain;
        rod(m, e.p, e.q, e.k ? 0.045 : 0.026, e.k ? ink[e.k] : navy);
      });

      // Ölçü etiketleri (HTML): ayrıtın ortası, kutu merkezinden dışarı doğru
      const mid = st.toScreen([a / 2, top / 2, b / 2], w, h);
      for (const e of E) if (e.k && L.tags[e.k]) {
        const A = st.toScreen(e.p, w, h), B = st.toScreen(e.q, w, h), mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
        let dx = mx - mid[0], dy = my - mid[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        L.tags[e.k].style.transform = `translate(${(mx + dx * 30).toFixed(1)}px, ${(my + dy * 26).toFixed(1)}px) translate(-50%, -50%)`;
      }

      // Dolunca dalga
      ring.material.opacity = 0;
      if (S.fx) {
        const k = Math.min(1, (now - S.fx.t0) / FX_MS);
        const R = Math.hypot(a, b) / 2;
        ring.position.set(a / 2, 0.006, b / 2); ring.scale.setScalar(R * (0.9 + k * 1.3));
        ring.material.opacity = 0.55 * Math.pow(1 - k, 1.4);
        if (k < 1) more = true;
      }

      st.renderer.render(scene, st.camera);
      L.tick();
      return more;
    }
    function dispose() { inst.dispose(); st.dispose(); }
    return { draw, resize: st.resize, dispose };
  }

  root.MatBoxFillGL = { create };
})(typeof window !== 'undefined' ? window : globalThis);
