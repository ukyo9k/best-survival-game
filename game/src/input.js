// Emberfall Vale — keyboard and mouse input.
// One clear job: turn raw browser events into one tidy state the game
// loop reads (which keys are held, where the mouse is, what was clicked).

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false, // consumed by the loop once per frame
    clickX: 0,
    clickY: 0,
    wheel: 0,
    anyKey: false,
  };

  const keyName = (event) => {
    const k = event.key;
    if (k === ' ') return 'space';
    return k.length === 1 ? k.toLowerCase() : k.toLowerCase();
  };

  window.addEventListener('keydown', (event) => {
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(event.key.toLowerCase())) {
      event.preventDefault();
    }
    input.keys.add(keyName(event));
    input.anyKey = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => input.keys.clear());

  const trackMouse = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  };
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (event) => {
    trackMouse(event);
    input.mouseDown = true;
    input.clicked = true;
    input.clickX = input.mouseX;
    input.clickY = input.mouseY;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

export function isDown(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

export function consumeClick(input) {
  if (!input.clicked) return null;
  input.clicked = false;
  return { x: input.clickX, y: input.clickY };
}

export function consumeKey(input, name) {
  if (!input.keys.has(name)) return false;
  input.keys.delete(name);
  return true;
}
