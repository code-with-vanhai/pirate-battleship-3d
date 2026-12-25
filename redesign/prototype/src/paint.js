/* ---------- HUD art drawn at start-up: torn parchment and timber as 9-slice border images, plus emblem badges ---------- */
function sliceArt(kind) {
  const N = 192, S = 48, P = N - 2 * S, c = document.createElement('canvas'); c.width = c.height = N * 2; const g = c.getContext('2d'), r = rng(kind === 'wood' ? 12 : 7); g.scale(2, 2); g.lineJoin = 'round';
  /* edge wobble repeats every P px, so the middle slices tile without a seam */
  const paper = kind === 'paper', amp = paper ? 1.9 : 1.1, wob = (t, k) => amp * (Math.sin(TAU * 2 * t / P + k) * .5 + Math.sin(TAU * 5 * t / P + k * 2.3) * .32 + (paper ? Math.sin(TAU * 9 * t / P + k * 4.1) * .22 : 0)), m = 6, L = N - 2 * m, rad = paper ? 9 : 12;
  const outline = inset => { g.beginPath(); const a = m + inset, b = N - m - inset, q = rad, put = (x, y, first) => first ? g.moveTo(x, y) : g.lineTo(x, y); let f = true; const run = (x0, y0, dx, dy, nx, ny, k) => { for (let t = q; t <= b - a - q; t += 1.5) { const w = wob(t + a, k); put(x0 + dx * t + nx * w, y0 + dy * t + ny * w, f); f = false; } }; run(a, a, 1, 0, 0, 1, 1); run(b, a, 0, 1, -1, 0, 2); run(b, b, -1, 0, 0, -1, 3); run(a, b, 0, -1, 1, 0, 4); g.closePath(); };
  outline(0); g.save(); g.clip();
  if (paper) { g.fillStyle = '#fdebc4'; g.fillRect(0, 0, N, N); for (const [w, a] of [[34, .10], [20, .12], [10, .18], [5, .26]]) { outline(0); g.strokeStyle = `rgba(176,106,44,${a})`; g.lineWidth = w; g.stroke(); } for (let k = 0; k < 46; k++) { const x = r() * N, y = r() * N; if (x > S && x < N - S && y > S && y < N - S) continue; g.fillStyle = `rgba(150,90,40,${.10 + r() * .16})`; g.beginPath(); g.arc(x, y, .5 + r() * 1.1, 0, TAU); g.fill(); } }
  else { const bands = [[0, 64, '#93572f'], [64, 64, '#8a4f2a'], [128, 64, '#7f4726']]; for (const [y, h, col] of bands) { g.fillStyle = col; g.fillRect(0, y, N, h); g.fillStyle = 'rgba(255,214,150,.16)'; g.fillRect(0, y + 1.5, N, 2.5); g.fillStyle = 'rgba(40,14,10,.55)'; g.fillRect(0, y - 1.2, N, 2.4); } for (let k = 0; k < 15; k++) { const y = r() * N, a = r() * 1.6, p = r() * 6; g.strokeStyle = `rgba(${r() < .5 ? '48,18,10' : '232,164,96'},${.10 + r() * .14})`; g.lineWidth = .7 + r() * 1.1; g.beginPath(); for (let x = 0; x <= N; x += 3) g.lineTo(x, y + Math.sin(TAU * x / P + p) * a); g.stroke(); } outline(3); g.strokeStyle = 'rgba(255,206,140,.30)'; g.lineWidth = 2; g.stroke(); }
  g.restore(); outline(0); g.strokeStyle = paper ? '#5a2f1c' : '#2a1220'; g.lineWidth = paper ? 2.6 : 4; g.stroke();
  if (!paper) for (const x of [21, N - 21]) for (const y of [21, N - 21]) { const s = g.createRadialGradient(x - 1.6, y - 1.8, .5, x, y, 5.4); s.addColorStop(0, '#fff0bd'); s.addColorStop(.45, '#f0b13a'); s.addColorStop(1, '#8a4f16'); g.fillStyle = '#2a1220'; g.beginPath(); g.arc(x, y + .6, 6.6, 0, TAU); g.fill(); g.fillStyle = s; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); }
  return `url(${c.toDataURL()})`;
}
function badgeArt(kind, ink, cut, bg) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill(); } emblem(g, kind, 64, 66, bg ? 44 : 60, ink, cut); return c.toDataURL(); }
function paintHud(root = document.documentElement) {
  const set = (k, v) => root.style.setProperty(k, v); set('--paper-art', sliceArt('paper')); set('--wood-art', sliceArt('wood'));
  set('--skull-art', `url(${badgeArt('skull', '#fff1d0', '#241530')})`); set('--skull-ink-art', `url(${badgeArt('skull', '#fff4dc', '#9a1626', '#d92f3c')})`);
}
