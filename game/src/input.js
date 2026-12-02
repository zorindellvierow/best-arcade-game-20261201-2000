// Keyboard + mouse input for Prism Break. The paddle follows the mouse when
// it moves over the canvas; arrow keys work too. `pressed` reports one-shot
// keys (Space, Enter, R, P, M) so the game can react once per key press.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.mouseX = null;
    this.mouseSeen = false;
    this.keys = new Set();
    this.queued = new Set();
    this.anyKey = false;

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
      this.mouseSeen = true;
    });
    canvas.addEventListener('mousedown', () => {
      this.queued.add('Mouse');
      this.anyKey = true;
    });
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.queued.add(e.code);
        this.anyKey = true;
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // Drop every pending one-shot press. Called on every state change so a
  // key pressed in one state (e.g. R during play) cannot leak into the
  // next state's one-shot check and restart the game by itself.
  clearQueued() {
    this.queued.clear();
    this.anyKey = false;
  }

  // True once for each press since the last call; consumed by the caller.
  pressed(code) {
    if (this.queued.has(code)) {
      this.queued.delete(code);
      return true;
    }
    return false;
  }

  // True on any fresh press (click or key), used for title / game-over screens.
  pressedAny() {
    if (this.anyKey) {
      this.anyKey = false;
      this.queued.clear();
      return true;
    }
    return false;
  }

  get left() { return this.keys.has('ArrowLeft') || this.keys.has('KeyA'); }
  get right() { return this.keys.has('ArrowRight') || this.keys.has('KeyD'); }
}
