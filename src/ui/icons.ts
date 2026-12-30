import { gradient, type Ctx } from '../render/bake';

export type Icon = 'play' | 'pause' | 'pencil' | 'eraser' | 'undo' | 'reset' | 'stop' | 'home' | 'back' | 'next' | 'music' | 'sound' | 'gear' | 'egg' | 'calendar' | 'lock' | 'hint' | 'grid' | 'medal' | 'heart' | 'tick' | 'bin' | 'left' | 'right' | 'hop' | 'zoom' | 'info' | 'clock' | 'flag';

/** Icons are drawn in white on a 48 x 48 square centred on (0, 0). */
export function paintIcon(c: Ctx, icon: Icon): void {
  c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round';
  const line = (...p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
  const dot = (x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const head = (x: number, y: number, a: number, s = 9) => { c.beginPath(); c.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s); c.lineTo(x + Math.cos(a + 2.3) * s, y + Math.sin(a + 2.3) * s); c.lineTo(x + Math.cos(a - 2.3) * s, y + Math.sin(a - 2.3) * s); c.closePath(); c.fill(); };
  switch (icon) {
    case 'play': line(-9, -15, 15, 0, -9, 15); c.closePath(); c.fill(); c.stroke(); break;
    case 'pause': c.fillRect(-13, -15, 9, 30); c.fillRect(4, -15, 9, 30); break;
    case 'stop': c.beginPath(); c.roundRect(-13, -13, 26, 26, 5); c.fill(); break;
    case 'pencil': c.save(); c.rotate(Math.PI / 4); c.beginPath(); c.roundRect(-6, -21, 12, 7, 2); c.fill(); c.fillRect(-6, -11, 12, 20); line(-6, 12, 6, 12, 0, 22); c.closePath(); c.fill(); c.restore(); break;
    case 'eraser': c.save(); c.rotate(-0.6); c.beginPath(); c.roundRect(-18, -9, 13, 18, 4); c.fill(); c.beginPath(); c.roundRect(-2, -9, 20, 18, 4); c.fill(); c.restore(); line(-4, 19, 18, 19); c.lineWidth = 4; c.stroke(); break;
    case 'undo': c.beginPath(); c.arc(1, 4, 12, Math.PI * 1.05, Math.PI * 2.45); c.stroke(); head(-12, 1, 2.0, 10); break;
    case 'reset': c.beginPath(); c.arc(0, 0, 13, -0.4, Math.PI * 1.55); c.stroke(); head(4, -13, 0.1, 10); break;
    case 'home': line(-18, -1, 0, -17, 18, -1); c.stroke(); c.fillRect(-12, -2, 24, 18); break;
    case 'back': line(6, -14, -8, 0, 6, 14); c.lineWidth = 7; c.stroke(); break;
    case 'next': line(-6, -14, 8, 0, -6, 14); c.lineWidth = 7; c.stroke(); break;
    case 'music': line(-7, 11, -7, -13, 13, -17, 13, 7); c.stroke(); dot(-12, 12, 6); dot(8, 8, 6); break;
    case 'sound': line(-16, -6, -8, -6, 1, -14, 1, 14, -8, 6, -16, 6); c.closePath(); c.fill(); c.lineWidth = 4; for (const r of [8, 15]) { c.beginPath(); c.arc(3, 0, r, -0.8, 0.8); c.stroke(); } break;
    case 'gear': for (let i = 0; i < 8; i++) { c.save(); c.rotate((i * Math.PI) / 4); c.fillRect(-4, -19, 8, 9); c.restore(); } c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 10, 0, Math.PI * 2); c.stroke(); break;
    case 'egg': c.beginPath(); c.ellipse(0, 3, 13, 14, 0, 0, Math.PI); c.ellipse(0, 3, 13, 20, 0, Math.PI, Math.PI * 2); c.fill(); break;
    case 'calendar': c.lineWidth = 4; c.beginPath(); c.roundRect(-16, -13, 32, 30, 5); c.stroke(); c.fillRect(-16, -11, 32, 8); line(-8, -18, -8, -12); c.stroke(); line(8, -18, 8, -12); c.stroke(); dot(-7, 5, 3); dot(3, 5, 3); break;
    case 'lock': c.beginPath(); c.roundRect(-13, -3, 26, 20, 5); c.fill(); c.beginPath(); c.arc(0, -4, 8.5, Math.PI, 0); c.stroke(); break;
    case 'hint': dot(0, -5, 12); c.fillRect(-6, 5, 12, 6); c.beginPath(); c.roundRect(-5, 13, 10, 4, 2); c.fill(); break;
    case 'grid': for (const x of [-11, 11]) for (const y of [-11, 11]) { c.beginPath(); c.roundRect(x - 8, y - 8, 16, 16, 4); c.fill(); } break;
    case 'medal': line(-10, -19, -3, -4); c.stroke(); line(10, -19, 3, -4); c.stroke(); dot(0, 7, 11); break;
    case 'heart': c.beginPath(); c.moveTo(0, 16); c.bezierCurveTo(-28, -4, -12, -24, 0, -9); c.bezierCurveTo(12, -24, 28, -4, 0, 16); c.fill(); break;
    case 'tick': line(-13, 1, -3, 11, 14, -10); c.lineWidth = 7; c.stroke(); break;
    case 'left': case 'right': { const d = icon === 'left' ? -1 : 1; line(-5 * d, -15, 14 * d, 0, -5 * d, 15); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 9; line(-17 * d, 0, -4 * d, 0); c.stroke(); break; }
    case 'hop': line(-14, 0, 0, -16, 14, 0); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 9; line(0, 0, 0, 6); c.stroke(); c.lineWidth = 5; line(-13, 18, 13, 18); c.stroke(); break;
    case 'zoom': c.beginPath(); c.arc(-4, -4, 12, 0, Math.PI * 2); c.stroke(); c.lineWidth = 7; line(6, 6, 16, 16); c.stroke(); c.lineWidth = 4; line(-10, -4, 2, -4); c.stroke(); line(-4, -10, -4, 2); c.stroke(); break;
    case 'info': dot(0, -14, 4.5); c.lineWidth = 8; line(0, -2, 0, 15); c.stroke(); break;
    case 'clock': c.beginPath(); c.arc(0, 0, 15, 0, Math.PI * 2); c.stroke(); line(0, -8, 0, 0, 6, 4); c.stroke(); break;
    case 'flag': line(-10, 18, -10, -17); c.stroke(); line(-10, -16, 15, -9, -10, 0); c.closePath(); c.fill(); break;
    case 'bin': c.fillRect(-15, -13, 30, 5); c.fillRect(-5, -18, 10, 5); line(-11, -5, 11, -5, 8, 17, -8, 17); c.closePath(); c.fill(); break;
  }
}

export function paintStar(c: Ctx, size: number, lit: boolean): void {
  const m = size / 2, r = size * 0.44;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.55 : r;
    c.lineTo(m + Math.cos(a) * d, m + Math.sin(a) * d);
  }
  c.closePath();
  c.lineWidth = size * 0.13; c.strokeStyle = lit ? '#c9792a' : 'rgba(60,40,90,.35)'; c.stroke();
  c.fillStyle = lit ? gradient(c, 0, size, '#fff09a', '#ffb52e') : '#cfc6e2'; c.fill();
  c.lineWidth = size * 0.05; c.strokeStyle = c.fillStyle; c.stroke();
}
