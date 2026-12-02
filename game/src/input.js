// Keyboard and mouse state. `held` is what is down now; `pressed` is the
// edge set — keys tapped between frames are never lost, because a quick tap
// on a tool key or the harvest key still counts.
export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.clicked = false;
    this.clickX = 0;
    this.clickY = 0;
    this.onKey = null; // main.js hooks single-press actions here
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clickX = (e.clientX - r.left) * (canvas.width / r.width);
      this.clickY = (e.clientY - r.top) * (canvas.height / r.height);
      this.clicked = true;
    });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.held.add(e.code);
      this.pressed.add(e.code);
      if (this.onKey) this.onKey(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { this.held.delete(e.code); });
    window.addEventListener('blur', () => { this.held.clear(); });
  }

  down(code) { return this.held.has(code); }
  wasPressed(code) { return this.pressed.has(code); }
  consumeClick() { this.clicked = false; }
  endFrame() { this.pressed.clear(); }
}
