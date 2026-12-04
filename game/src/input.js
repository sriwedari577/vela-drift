// Input. One job: keyboard state and mouse clicks, translated into game intents.
export function createKeys() {
  return { thrust: false, left: false, right: false, brake: false };
}

export function attachKeyboard(keys, handlers) {
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') { keys.thrust = true; e.preventDefault(); }
    if (k === 'a' || k === 'arrowleft') { keys.left = true; e.preventDefault(); }
    if (k === 'd' || k === 'arrowright') { keys.right = true; e.preventDefault(); }
    if (k === 's' || k === 'arrowdown') { keys.brake = true; e.preventDefault(); }
    if (k === 'e' && !e.repeat) handlers.onScan();
    if (k === 'f' && !e.repeat) handlers.onInteract();
    if (k === 'c' && !e.repeat) handlers.onChart();
    if (k === 'j' && !e.repeat) handlers.onJump();
    if (k === 'p' && !e.repeat) handlers.onPause();
    if (k === 'u' && !e.repeat) handlers.onMute();
    if (k === 'r' && !e.repeat) handlers.onRestart();
    if (k === 'escape' && !e.repeat) handlers.onEscape();
    if (k === ' ' && !e.repeat) { handlers.onAction(); e.preventDefault(); }
  };
  const up = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') keys.thrust = false;
    if (k === 'a' || k === 'arrowleft') keys.left = false;
    if (k === 'd' || k === 'arrowright') keys.right = false;
    if (k === 's' || k === 'arrowdown') keys.brake = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

export function attachCanvasClick(canvas, onClick) {
  const handler = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    onClick(x, y);
  };
  canvas.addEventListener('click', handler);
  return () => canvas.removeEventListener('click', handler);
}
