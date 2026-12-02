// Gestion des entrées : deux joueurs sur le même clavier + manettes (Gamepad API).
// On utilise event.code (position physique de la touche) : ZQSD sur AZERTY = WASD sur QWERTY.

export const KEYMAP = {
  1: {
    up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
    jump: ['Space'], interact: ['KeyE'], run: ['ShiftLeft'],
    camLeft: ['KeyQ'], camRight: ['KeyR'],
  },
  2: {
    up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
    jump: ['Enter', 'NumpadEnter'], interact: ['ControlRight', 'Numpad0', 'Slash'], run: ['ShiftRight'],
    camLeft: ['Delete'], camRight: ['End'],
  },
};

const GAME_KEYS = new Set(
  Object.values(KEYMAP).flatMap((m) => Object.values(m).flat()).concat(['Escape', 'KeyP', 'Tab'])
);

const EMPTY = { up: [], down: [], left: [], right: [], jump: [], interact: [], run: [], camLeft: [], camRight: [] };
function mergeMaps(a, b) {
  const out = {};
  for (const k of Object.keys(a)) out[k] = a[k].concat(b[k]);
  return out;
}

function makeState() {
  return {
    x: 0, y: 0, run: false,
    jumpHeld: false, jumpPressed: false,
    interactPressed: false, interactHeld: false,
    cam: 0,
    source: 'keyboard',
  };
}

export class Input {
  constructor() {
    this.down = new Set();
    this.pressedThisFrame = new Set();
    this.players = { 1: makeState(), 2: makeState() };
    this.gamepadFor = { 0: 1, 1: 2 }; // index de manette -> joueur
    this.prevPadButtons = {};
    this.pausePressed = false;
    this.skipPressed = false;
    this.anyPressed = false;
    // souris : déplacement accumulé (pointeur verrouillé ou bouton maintenu)
    this.mouse = { dx: 0, dy: 0, accX: 0, accY: 0, held: false, locked: false };
    this.allKeysFor = 0; // en ligne : toutes les touches pilotent ce joueur
    this.enabled = true;
    this.captureKeys = false; // true pendant le jeu : bloque défilement & raccourcis

    window.addEventListener('keydown', (e) => {
      if (this.captureKeys && GAME_KEYS.has(e.code)) {
        // Évite le défilement de la page et les raccourcis navigateur gênants
        e.preventDefault();
      }
      if (e.repeat) return;
      this.down.add(e.code);
      this.pressedThisFrame.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
    });
    window.addEventListener('blur', () => this.down.clear());
    window.addEventListener('gamepadconnected', (e) => {
      this.onGamepad && this.onGamepad(`Manette connectée : ${e.gamepad.id.slice(0, 40)}`);
    });
  }

  /** Branche la souris sur un élément (le canvas du jeu). */
  bindMouse(el, canLock) {
    const m = this.mouse;
    el.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) m.held = true;
      if (canLock() && !m.locked && el.requestPointerLock) {
        try {
          const r = el.requestPointerLock();
          if (r && r.catch) r.catch(() => {});
        } catch (err) {
          /* verrouillage refusé : on garde le glisser-déplacer */
        }
      }
    });
    window.addEventListener('mouseup', () => { m.held = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (!m.locked && !m.held) return;
      m.accX += e.movementX || 0;
      m.accY += e.movementY || 0;
    });
    document.addEventListener('pointerlockchange', () => {
      const was = m.locked;
      m.locked = document.pointerLockElement === el;
      if (was && !m.locked && this.onUnlock) this.onUnlock();
    });
  }

  releaseMouse() {
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    this.mouse.held = false;
  }

  setGamepadMapping(firstPadPlayer) {
    this.gamepadFor = firstPadPlayer === 2 ? { 0: 2, 1: 1 } : { 0: 1, 1: 2 };
  }

  _any(codes) {
    return codes.some((c) => this.down.has(c));
  }
  _pressed(codes) {
    return codes.some((c) => this.pressedThisFrame.has(c));
  }

  /** À appeler une fois par image, avant la logique de jeu. */
  update() {
    this.mouse.dx = this.mouse.accX;
    this.mouse.dy = this.mouse.accY;
    this.mouse.accX = 0;
    this.mouse.accY = 0;
    for (const id of [1, 2]) {
      const base = KEYMAP[id];
      // en ligne, chaque joueur est seul devant son clavier : ZQSD ou flèches, au choix
      const m = this.allKeysFor === id ? mergeMaps(KEYMAP[1], KEYMAP[2]) : this.allKeysFor ? EMPTY : base;
      const s = this.players[id];
      s.x = (this._any(m.right) ? 1 : 0) - (this._any(m.left) ? 1 : 0);
      s.y = (this._any(m.up) ? 1 : 0) - (this._any(m.down) ? 1 : 0);
      if (s.x && s.y) {
        s.x *= Math.SQRT1_2;
        s.y *= Math.SQRT1_2;
      }
      s.run = this._any(m.run);
      s.jumpHeld = this._any(m.jump);
      s.jumpPressed = this._pressed(m.jump);
      s.interactHeld = this._any(m.interact);
      s.interactPressed = this._pressed(m.interact);
      s.cam = (this._any(m.camRight) ? 1 : 0) - (this._any(m.camLeft) ? 1 : 0);
      s.source = 'keyboard';
    }
    this.pausePressed = this.pressedThisFrame.has('Escape') || this.pressedThisFrame.has('KeyP');
    this.skipPressed = this.pressedThisFrame.has('Escape') || this.pressedThisFrame.has('Tab');
    this.anyPressed = this.pressedThisFrame.size > 0;
    this.padConfirm = false;
    this.padNav = 0;

    // Manettes (getGamepads peut être interdit dans une page intégrée : on ignore alors)
    let pads = [];
    try {
      pads = navigator.getGamepads ? navigator.getGamepads() || [] : [];
    } catch (e) {
      pads = [];
    }
    for (let i = 0; i < pads.length && i < 2; i++) {
      const p = pads[i];
      if (!p || !p.connected) continue;
      const id = this.allKeysFor || this.gamepadFor[i]; // en ligne, la manette pilote le lutin local
      const s = this.players[id];
      const prev = this.prevPadButtons[i] || [];
      const btn = (k) => !!(p.buttons[k] && p.buttons[k].pressed);
      const edge = (k) => btn(k) && !prev[k];
      let ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      const mag = Math.hypot(ax, ay);
      if (mag < 0.22) { ax = 0; ay = 0; }
      if (btn(14)) ax = -1;
      if (btn(15)) ax = 1;
      if (btn(12)) ay = -1;
      if (btn(13)) ay = 1;
      if (ax || ay) {
        s.x = ax;
        s.y = -ay;
        const m2 = Math.hypot(s.x, s.y);
        if (m2 > 1) { s.x /= m2; s.y /= m2; }
        s.source = 'gamepad';
      }
      s.run = s.run || btn(7) || btn(5) || btn(10) || btn(6);
      s.jumpHeld = s.jumpHeld || btn(0);
      s.jumpPressed = s.jumpPressed || edge(0);
      s.interactHeld = s.interactHeld || btn(2) || btn(1);
      s.interactPressed = s.interactPressed || edge(2) || edge(1);
      const rx = p.axes[2] || 0;
      if (Math.abs(rx) > 0.3) s.cam = Math.sign(rx);
      if (edge(9)) this.pausePressed = true;
      if (edge(0)) this.padConfirm = true;
      if (edge(12)) this.padNav = -1;
      if (edge(13)) this.padNav = 1;
      if (edge(8)) this.skipPressed = true;
      if (edge(0) || edge(1) || edge(2) || edge(9)) this.anyPressed = true;
      this.prevPadButtons[i] = p.buttons.map((b) => b.pressed);
    }
  }

  /** À appeler en fin d'image : vide les appuis « instantanés ». */
  endFrame() {
    this.pressedThisFrame.clear();
  }

  hasGamepad() {
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() || [] : [];
      return Array.from(pads).some((p) => p && p.connected);
    } catch (e) {
      return false;
    }
  }
}
