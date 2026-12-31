// 7. sınıf 3B laboratuvarları için ortak araçlar: döndürme, gölgeleme, tuval sahnesi.
// Bağımlılık yok: canvas 2D üzerinde dik izdüşüm (orthographic) + ressam algoritması.
(function(root){
  'use strict';
  const H = Math.PI / 2;
  const LIGHT = (() => { const v = [-0.35, 0.62, 0.7], l = Math.hypot(...v); return v.map(a => a / l); })();

  function rotator(yaw, pitch) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return (x, y, z) => {
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    };
  }
  function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function shade(hex, f, mixWhite = 0, alpha = 1) {
    const ch = rgb(hex).map(v => Math.round(Math.max(0, Math.min(255, v * f + (255 - v) * mixWhite))));
    return alpha < 1 ? `rgba(${ch[0]},${ch[1]},${ch[2]},${alpha})` : `rgb(${ch[0]},${ch[1]},${ch[2]})`;
  }
  // Yüz normaline göre ışık: 0..1
  function lum(n) { return Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]); }
  function poly(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
  const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const clamp01 = k => Math.max(0, Math.min(1, k));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

  // Sürükle-çevir, tekerlek-yakınlaş, yeniden boyutlandırma ve kare döngüsü olan tuval sahnesi.
  // cam: {yaw, pitch, zoom, spin} — modül durumunda tutulur, sayfa yeniden çizilse de korunur.
  // opts.draw(ctx, w, h, now) → true dönerse animasyon sürer.
  function stage(host, canvas, cam, opts) {
    const m = { host, canvas, ctx: opts.gl ? null : canvas.getContext('2d'), w: 1, h: 1, raf: 0, alive: true, drag: null, anim: null };
    const box = canvas.parentElement;
    const lowP = opts.minPitch != null ? opts.minPitch : -H;
    const frame = t => {
      m.raf = 0;
      if (!m.alive || !host.isConnected) return dispose();
      let more = false;
      if (m.anim) {
        const a = m.anim, k = Math.min(1, (t - a.t0) / a.dur), e = ease(k);
        cam.yaw = a.y0 + (a.y1 - a.y0) * e; cam.pitch = a.p0 + (a.p1 - a.p0) * e;
        if (k >= 1) m.anim = null; else more = true;
      } else if (cam.spin && !m.drag) { cam.yaw += 0.007; more = true; }
      if (opts.draw(m.ctx, m.w, m.h, t)) more = true;
      if (more) request();
    };
    const request = () => { if (!m.raf && m.alive) m.raf = requestAnimationFrame(frame); };
    const resize = () => {
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const w = Math.max(200, Math.round(canvas.clientWidth)), h = Math.max(180, Math.round(canvas.clientHeight));
      if (w === m.w && h === m.h) return;
      m.w = w; m.h = h;
      if (opts.resize) opts.resize(w, h, dpr);
      else { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); m.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      request();
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(box); else window.addEventListener('resize', resize);
    function dispose() {
      m.alive = false; if (m.raf) cancelAnimationFrame(m.raf);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', resize);
      if (opts.onDispose) opts.onDispose(m);
    }
    // İki parmak (opts.pinch): aç/kapa yakınlaştırır, birlikte kaydırmak döndürür ve eğer.
    const touches = new Map(); let pinch = null;
    const grip = () => { const [a, b] = [...touches.values()]; return { d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
    if (opts.pinch) {
      canvas.addEventListener('pointerdown', ev => {
        if (ev.pointerType !== 'touch') return;
        if (ev.isPrimary) touches.clear();
        touches.set(ev.pointerId, [ev.clientX, ev.clientY]);
        if (touches.size === 2) { pinch = grip(); m.drag = null; m.anim = null; try { canvas.setPointerCapture(ev.pointerId); } catch (_) {} }
        if (touches.size > 1) ev.stopImmediatePropagation();
      });
      canvas.addEventListener('pointermove', ev => {
        if (!touches.has(ev.pointerId)) return;
        touches.set(ev.pointerId, [ev.clientX, ev.clientY]);
        if (!pinch || touches.size !== 2) return;
        const g = grip();
        cam.zoom = Math.max(0.5, Math.min(2.6, cam.zoom * g.d / pinch.d));
        cam.yaw += (g.x - pinch.x) * 0.0105; cam.pitch = Math.max(lowP, Math.min(H, cam.pitch + (g.y - pinch.y) * 0.0105));
        pinch = g; request();
      });
      const lift = ev => { touches.delete(ev.pointerId); if (touches.size < 2) pinch = null; };
      canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
    }
    canvas.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      canvas.focus({ preventScroll: true });
      m.drag = { x: ev.clientX, y: ev.clientY, id: ev.pointerId }; m.anim = null;
      try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
    });
    canvas.addEventListener('pointermove', ev => {
      const d = m.drag; if (!d || d.id !== ev.pointerId) return;
      cam.yaw += (ev.clientX - d.x) * 0.0105;
      cam.pitch = Math.max(lowP, Math.min(H, cam.pitch + (ev.clientY - d.y) * 0.0105));
      d.x = ev.clientX; d.y = ev.clientY; request();
    });
    const end = ev => { if (m.drag && m.drag.id === ev.pointerId) { m.drag = null; request(); } };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', ev => {
      if (document.activeElement !== canvas && !isFull(host)) return;
      ev.preventDefault();
      cam.zoom = Math.max(0.5, Math.min(2.6, cam.zoom * Math.exp(-ev.deltaY * 0.0012))); request();
    }, { passive: false });
    canvas.addEventListener('keydown', ev => {
      const step = 0.2618; let used = true;
      if (ev.key === 'ArrowLeft') cam.yaw -= step;
      else if (ev.key === 'ArrowRight') cam.yaw += step;
      else if (ev.key === 'ArrowUp') cam.pitch = Math.max(lowP, cam.pitch - step);
      else if (ev.key === 'ArrowDown') cam.pitch = Math.min(H, cam.pitch + step);
      else if (ev.key === '+' || ev.key === '=') cam.zoom = Math.min(2.6, cam.zoom * 1.15);
      else if (ev.key === '-') cam.zoom = Math.max(0.5, cam.zoom / 1.15);
      else used = false;
      if (used) { ev.preventDefault(); ev.stopPropagation(); m.anim = null; request(); }
    });
    m.request = request; m.dispose = dispose;
    m.turnTo = (yaw, pitch) => {
      const dy = Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw));
      m.anim = { t0: performance.now(), dur: 700, y0: cam.yaw, y1: cam.yaw + dy, p0: cam.pitch, p1: pitch }; request();
    };
    resize(); request();
    return m;
  }
  function isFull(host) { return document.fullscreenElement === host || host.classList.contains('sk-pseudo-full'); }
  function toggleFull(host) {
    if (document.fullscreenElement) { document.exitFullscreen && document.exitFullscreen(); return; }
    if (host.classList.contains('sk-pseudo-full')) { host.classList.remove('sk-pseudo-full'); return; }
    if (host.requestFullscreen) host.requestFullscreen().catch(() => host.classList.add('sk-pseudo-full'));
    else host.classList.add('sk-pseudo-full');
  }
  // Ok uçlu ölçü çizgisi ve etiket
  function label(ctx, x, y, text, opt = {}) {
    ctx.font = `800 ${opt.size || 15}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 14, h = (opt.size || 15) + 10;
    ctx.fillStyle = opt.bg || 'rgba(255,255,255,.92)';
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill(); }
    else ctx.fillRect(x - w / 2, y - h / 2, w, h);
    if (opt.border) { ctx.strokeStyle = opt.border; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = opt.color || '#1f2547'; ctx.fillText(text, x, y + 1);
  }

  root.MatSolidKit = { H, LIGHT, rotator, shade, lum, poly, ease, clamp01, esc, stage, isFull, toggleFull, label };
})(typeof window !== 'undefined' ? window : globalThis);
