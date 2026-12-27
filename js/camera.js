// PROTOTYPE - NOT FOR PRODUCTION
// The camera in the player's hands: slide the board with a finger, pinch to zoom, two fingers up or down to tilt, a twist to turn.
// It also frames the part of a large board that is in use. Adds to the 3D view; the gestures are read in js/main.js. No rule of the game depends on it.
(function (root) {
  const TD = root.TD, V = TD.View3D.prototype, U = 0.01, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** pitch: the lowest and highest slope, in radians; zoom: against the usual framing; cells: the smallest part of a large board shown, and the room left around what stands there. */
  TD.CAM = { pitch: [0.38, 1.3], zoom: [0.45, 3.4], cells: [12, 7], room: 2, follow: 1.6, back: 7 };
  const C = TD.CAM;

  /** The part of the map the camera frames by itself, in world units: all of it, or on a large board what is in use. */
  Object.defineProperty(V, 'frame', { get() { const [w, h] = this.size; return this.area && this.areaOf === this.w ? this.area : [0, 0, w, h]; } });
  /** What is in use on a gridded board: the circuit, the towers, the cells offered, and some room around them. */
  function inUse(sim) {
    const G = sim.G, L = [...sim.cells, ...sim.towers.map(t => sim.cellAt(t.x, t.y)), ...(sim.grow || []).map(o => o.cell)], X = L.map(i => i % G.cols), Y = L.map(i => i / G.cols | 0), k = G.cell * U;
    const span = (a, b, most, least) => { let lo = a - C.room, hi = b + 1 + C.room; const miss = least - (hi - lo); if (miss > 0) { lo -= miss / 2; hi += miss / 2; } if (lo < 0) { hi = Math.min(most, hi - lo); lo = 0; } if (hi > most) { lo = Math.max(0, lo - (hi - most)); hi = most; } return [lo * k, hi * k]; };
    const [x0, x1] = span(Math.min(...X), Math.max(...X), G.cols, C.cells[0]), [z0, z1] = span(Math.min(...Y), Math.max(...Y), G.rows, C.cells[1]); return [x0, z0, x1, z1];
  }
  /** Each frame: the framing follows the game, and the way back to the usual view goes on. */
  V.camTick = function (sim, dt, ui) {
    if (this.back && this.free) { const F = this.free, k = this.still ? 1 : 1 - Math.exp(-dt * C.back); F.x -= F.x * k; F.z -= F.z * k; F.tilt -= F.tilt * k; F.yaw -= F.yaw * k; F.zoom += (1 - F.zoom) * k; if (Math.abs(F.x) + Math.abs(F.z) + Math.abs(F.tilt) + Math.abs(F.yaw) + Math.abs(F.zoom - 1) < 0.01) this.home(true); }
    if (!sim.cells || this.show) { this.area = null; return; }
    if (this.areaOf !== this.w || !this.area) { this.areaOf = this.w; this.area = inUse(sim); this.areaN = ''; return; }
    if (ui.place || ui.hand) return; // nothing moves under a finger
    const key = [sim.cells.length, sim.towers.length, !!sim.grow].join(); if (key !== this.areaN) { this.areaN = key; this.areaTo = inUse(sim); }
    const k = this.still ? 1 : Math.min(1, dt * C.follow); let far = 0; this.area = this.area.map((v, i) => { const d = this.areaTo[i] - v; far = Math.max(far, Math.abs(d)); return v + d * k; }); if (far < 0.004) this.area = this.areaTo;
  };
  /** Back to the usual view, at once or gently. */
  V.home = function (now) { if (now || !this.free) { this.free = null; this.back = false; } else this.back = true; };
  /** Moves the camera, then keeps it over the board. */
  function set(view, o) {
    const F = view.free = Object.assign(view.free || { x: 0, z: 0, zoom: 1, tilt: 0, yaw: 0 }, o), base = view.slope(), [w, h] = view.size, f = view.fit || { tx: w / 2, tz: h / 2 }; view.back = false;
    F.zoom = clamp(F.zoom, C.zoom[0], C.zoom[1]); F.tilt = clamp(base + F.tilt, C.pitch[0], C.pitch[1]) - base; F.yaw = Math.atan2(Math.sin(F.yaw), Math.cos(F.yaw)); F.x = clamp(f.tx + F.x, 0, w) - f.tx; F.z = clamp(f.tz + F.z, 0, h) - f.tz;
    view.cam = view.pose(view.camUi || {}, 0, view.sim);
  }
  /** Slides the board so that a point of the map comes under a point of the stage. */
  V.pull = function (p, sx, sy) { const q = this.toMap(sx, sy), F = this.free || { x: 0, z: 0 }, dx = (p.x - q.x) * U, dz = (p.y - q.y) * U; if (Math.abs(dx) + Math.abs(dz) < 12) set(this, { x: F.x + dx, z: F.z + dz }); };
  /** Tilts, turns and zooms around a point of the stage. Each value is added, zoom multiplies. */
  V.turn = function (sx, sy, { tilt = 0, yaw = 0, zoom = 1 }) { const p = this.toMap(sx, sy), F = this.free || { tilt: 0, yaw: 0, zoom: 1 }; set(this, { tilt: F.tilt + tilt, yaw: F.yaw + yaw, zoom: F.zoom * zoom }); this.pull(p, sx, sy); };
})(globalThis);
