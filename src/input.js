// Touch first controls: a floating joystick on the left half of the screen,
// drag on the right half to turn the camera (sideways) and tilt it (up/down: down to the
// floor or up to the sky), pinch or mouse wheel to zoom. Keyboard works too.
export class Input {
  constructor(el, stickEl, knobEl) {
    this.el = el;
    this.stickEl = stickEl;
    this.knobEl = knobEl;
    this.move = { x: 0, y: 0 };
    this.keys = new Set();
    this.camDelta = 0;
    this.zoomDelta = 0;
    this.tiltDelta = 0;
    this.enabled = true;
    this.stick = null;
    this.look = new Map();
    const opts = { passive: false };
    el.addEventListener('pointerdown', (e) => this.down(e), opts);
    window.addEventListener('pointermove', (e) => this.moveEv(e), opts);
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomDelta += e.deltaY * 0.01; }, opts);
    window.addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; this.keys.add(e.key.toLowerCase()); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('gesturestart', (e) => e.preventDefault());
  }

  down(e) {
    if (!this.enabled) return;
    e.preventDefault();
    const w = window.innerWidth;
    if (e.clientX < w * 0.5 && !this.stick) {
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.stickEl.style.left = e.clientX + 'px';
      this.stickEl.style.top = e.clientY + 'px';
      this.stickEl.classList.add('on');
      this.knobEl.style.transform = 'translate(-50%,-50%)';
    } else {
      this.look.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
  }

  moveEv(e) {
    if (this.stick && e.pointerId === this.stick.id) {
      const max = 56;
      let dx = e.clientX - this.stick.x, dy = e.clientY - this.stick.y;
      const d = Math.hypot(dx, dy);
      if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
      this.move.x = dx / max; this.move.y = dy / max;
      this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else if (this.look.has(e.pointerId)) {
      const p = this.look.get(e.pointerId);
      if (this.look.size >= 2) {
        const [a, b] = [...this.look.values()];
        const before = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX; p.y = e.clientY;
        const after = Math.hypot(a.x - b.x, a.y - b.y);
        this.zoomDelta += (before - after) * 0.02;
        return;
      }
      this.camDelta += (e.clientX - p.x) * 0.008;
      this.tiltDelta += (e.clientY - p.y) * 0.006;
      p.x = e.clientX; p.y = e.clientY;
    }
  }

  up(e) {
    if (this.stick && e.pointerId === this.stick.id) {
      this.stick = null; this.move.x = this.move.y = 0;
      this.stickEl.classList.remove('on');
    }
    this.look.delete(e.pointerId);
  }

  // Returns {x, y} in -1..1, combining stick and keyboard
  axis() {
    let x = this.move.x, y = this.move.y;
    const k = this.keys;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1;
    if (k.has('s') || k.has('arrowdown')) y += 1;
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    return { x, y };
  }

  takeCam() { const v = this.camDelta; this.camDelta = 0; return v; }
  takeZoom() { const v = this.zoomDelta; this.zoomDelta = 0; return v; }
  takeTilt() { const v = this.tiltDelta; this.tiltDelta = 0; return v; }

  // Held keys for the camera: R/F tilt up/down, +/- zoom. Call once per frame.
  camKeys(dt) {
    const k = this.keys;
    if (k.has('r') || k.has('pageup')) this.tiltDelta -= dt * 1.4;
    if (k.has('f') || k.has('pagedown')) this.tiltDelta += dt * 1.4;
    if (k.has('=') || k.has('+')) this.zoomDelta -= dt * 10;
    if (k.has('-') || k.has('_')) this.zoomDelta += dt * 10;
  }
}
