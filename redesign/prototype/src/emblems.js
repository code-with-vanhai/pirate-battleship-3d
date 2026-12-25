/* ---------- Emblems and cloth atlas. The same drawings are used on sails, flags and HUD badges ---------- */
/* Fleet order matches rules.FLEET = [2,2,2,3,3,4]. Names are flavour only. */
const SHIPS = [
  { name: 'Cá Chuồn', len: 2, css: '#e4503a', mark: 'fish' }, { name: 'Sao Biển', len: 2, css: '#f0a92e', mark: 'star' }, { name: 'Cua Đá', len: 2, css: '#2a9d74', mark: 'crab' },
  { name: 'Cá Mập', len: 3, css: '#2c7fd1', mark: 'shark' }, { name: 'Bạch Tuộc', len: 3, css: '#8b53c6', mark: 'octopus' }, { name: 'Vua Biển', len: 4, css: '#c4233b', mark: 'skull' }
];
/* Each drawing fits a circle of radius 1 around the origin; ink = main colour, cut = holes. */
const EMBLEM = {
  bones(g, ink) { g.fillStyle = ink; for (const s of [-1, 1]) { g.save(); g.rotate(s * .62); g.fillRect(-.95, -.085, 1.9, .17); for (const x of [-.95, .95]) for (const y of [-.1, .1]) { g.beginPath(); g.arc(x, y, .135, 0, TAU); g.fill(); } g.restore(); } },
  skull(g, ink, cut) {
    g.save(); g.translate(0, .22); EMBLEM.bones(g, ink); g.restore(); g.fillStyle = cut; g.beginPath(); g.arc(0, -.12, .68, 0, TAU); g.fill();
    g.fillStyle = ink; g.beginPath(); g.arc(0, -.18, .58, 0, TAU); g.fill(); g.beginPath(); g.roundRect(-.34, .14, .68, .44, .10); g.fill(); g.fillStyle = cut;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * .235, -.10, .165, .185, s * .25, 0, TAU); g.fill(); } g.beginPath(); g.moveTo(0, .10); g.lineTo(-.075, .24); g.lineTo(.075, .24); g.fill(); for (const x of [-.17, 0, .17]) g.fillRect(x - .022, .38, .044, .22);
  },
  fish(g, ink, cut) { g.fillStyle = ink; g.beginPath(); g.moveTo(.92, .06); g.quadraticCurveTo(.35, -.34, -.42, -.02); g.lineTo(-.95, -.36); g.lineTo(-.76, .10); g.lineTo(-.95, .52); g.lineTo(-.40, .20); g.quadraticCurveTo(.35, .46, .92, .06); g.fill(); g.beginPath(); g.moveTo(.26, -.06); g.quadraticCurveTo(-.05, -.80, -.66, -.92); g.quadraticCurveTo(-.42, -.45, -.18, -.02); g.fill(); g.fillStyle = cut; g.beginPath(); g.arc(.56, .02, .075, 0, TAU); g.fill(); },
  star(g, ink, cut) { g.fillStyle = ink; g.strokeStyle = ink; g.lineJoin = 'round'; g.lineWidth = .26; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? .36 : .82; g.lineTo(Math.cos(a) * r, Math.sin(a) * r + .05); } g.closePath(); g.fill(); g.stroke(); g.fillStyle = cut; for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * TAU / 5; for (const r of [.26, .48, .68]) { g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r + .05, .052, 0, TAU); g.fill(); } } },
  crab(g, ink, cut) { g.fillStyle = g.strokeStyle = ink; g.lineCap = 'round'; g.lineWidth = .13; g.beginPath(); g.ellipse(0, .20, .52, .36, 0, 0, TAU); g.fill(); for (const s of [-1, 1]) { for (const [a, b] of [[.18, .30], [.34, .52], [.46, .76]]) { g.beginPath(); g.moveTo(s * .40, a); g.quadraticCurveTo(s * .82, a - .06, s * .88, b); g.stroke(); } g.beginPath(); g.moveTo(s * .38, .02); g.quadraticCurveTo(s * .78, -.10, s * .62, -.40); g.stroke(); g.beginPath(); g.moveTo(s * .46, -.34); g.arc(s * .60, -.56, .27, s > 0 ? 2.4 : .74, s > 0 ? 7.0 : -3.9, s < 0); g.lineTo(s * .60, -.52); g.fill(); g.beginPath(); g.moveTo(s * .16, -.10); g.lineTo(s * .18, -.26); g.stroke(); } g.fillStyle = cut; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * .19, .14, .07, 0, TAU); g.fill(); } g.fillRect(-.18, .32, .36, .05); },
  shark(g, ink, cut) { g.fillStyle = ink; g.beginPath(); g.moveTo(-.98, .30); g.quadraticCurveTo(-.30, .02, -.12, -.88); g.quadraticCurveTo(.42, -.50, .52, .16); g.quadraticCurveTo(.78, .26, .98, .30); g.closePath(); g.fill(); g.fillStyle = cut; for (const x of [.08, .20, .32]) { g.beginPath(); g.moveTo(x, -.12); g.quadraticCurveTo(x + .08, .02, x + .04, .18); g.lineTo(x + .10, .18); g.quadraticCurveTo(x + .13, .02, x + .05, -.12); g.fill(); } g.strokeStyle = ink; g.lineWidth = .11; g.lineCap = 'round'; for (const y of [.52, .74]) { g.beginPath(); for (let x = -.82; x <= .83; x += .055) g.lineTo(x, y + Math.sin(x * 7.4 + y * 5) * .055); g.stroke(); } },
  octopus(g, ink, cut) { g.fillStyle = g.strokeStyle = ink; g.beginPath(); g.ellipse(0, -.36, .47, .52, 0, 0, TAU); g.fill(); g.lineCap = 'round'; g.lineWidth = .17; for (const s of [-1, 1]) for (const [x, ex, ey, c] of [[.10, .18, .86, .40], [.24, .58, .74, .62], [.34, .92, .34, .74]]) { g.beginPath(); g.moveTo(s * x, 0); g.quadraticCurveTo(s * (x + .06), c, s * ex, ey); g.stroke(); g.beginPath(); g.arc(s * (ex + .06), ey - .10, .10, 0, TAU); g.lineWidth = .08; g.stroke(); g.lineWidth = .17; } g.fillStyle = cut; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * .17, -.24, .095, .13, 0, 0, TAU); g.fill(); } }
};
function emblem(g, kind, x, y, r, ink, cut) { g.save(); g.translate(x, y); g.scale(r, r); EMBLEM[kind](g, ink, cut); g.restore(); }

/* 4x4 tiles: 0-5 our mainsails, 6 enemy mainsail, 7 plain canvas, 8 our flag, 9 enemy flag, 10 fireproof tarp */
const TILE = 256, tileUV = (k, u, v) => [(k % 4 + .012 + u * .976) / 4, 1 - (Math.floor(k / 4) + 1 - (.012 + v * .976)) / 4];
function clothAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = TILE * 4; const g = c.getContext('2d'), r = rng(31), cream = '#fbeed2';
  const tile = (k, fn) => { g.save(); g.translate(k % 4 * TILE, Math.floor(k / 4) * TILE); g.beginPath(); g.rect(0, 0, TILE, TILE); g.clip(); fn(); g.restore(); };
  const weave = dark => { g.lineWidth = 1.6; g.strokeStyle = `rgba(70,40,20,${dark})`; for (let x = 32; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } g.setLineDash([5, 5]); g.lineWidth = 2; for (const y of [10, 246]) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } g.setLineDash([]); for (let k = 0; k < 12; k++) { const x = r() * 256, y = r() * 256, R = 20 + r() * 40, s = g.createRadialGradient(x, y, 0, x, y, R); s.addColorStop(0, 'rgba(120,80,40,.07)'); s.addColorStop(1, 'rgba(120,80,40,0)'); g.fillStyle = s; g.fillRect(x - R, y - R, 2 * R, 2 * R); } };
  const fill = col => { g.fillStyle = col; g.fillRect(0, 0, 256, 256); }, bars = (col, list) => { g.fillStyle = col; for (const [x, y, w, h] of list) g.fillRect(x, y, w, h); };
  const v = [[0, 0, 36, 256], [73, 0, 37, 256], [146, 0, 37, 256], [220, 0, 36, 256]], disc = (R, col) => { g.fillStyle = col; g.beginPath(); g.arc(128, 132, R, 0, TAU); g.fill(); };
  tile(0, () => { fill(cream); bars(SHIPS[0].css, [[0, 0, 256, 44], [0, 88, 256, 44], [0, 176, 256, 44]]); disc(74, cream); emblem(g, 'fish', 128, 134, 60, '#7c1f1a', cream); weave(.16); });
  tile(1, () => { fill(SHIPS[1].css); bars(cream, [[0, 0, 256, 30], [0, 226, 256, 30]]); emblem(g, 'star', 128, 128, 84, cream, '#c47a14'); weave(.14); });
  tile(2, () => { fill(cream); bars(SHIPS[2].css, [[0, 0, 62, 256], [194, 0, 62, 256]]); emblem(g, 'crab', 128, 128, 64, '#12573f', cream); weave(.16); });
  tile(3, () => { fill(SHIPS[3].css); bars(cream, [[0, 34, 256, 26], [0, 196, 256, 26]]); emblem(g, 'shark', 128, 130, 66, cream, SHIPS[3].css); weave(.13); });
  tile(4, () => { fill(cream); bars(SHIPS[4].css, [[0, 0, 256, 52], [0, 204, 256, 52]]); emblem(g, 'octopus', 128, 130, 72, '#5b2a91', cream); weave(.16); });
  tile(5, () => { fill(cream); bars(SHIPS[5].css, v); disc(88, cream); emblem(g, 'skull', 128, 136, 76, '#241530', cream); weave(.14); });
  tile(6, () => { fill('#2b2430'); bars('#8f1d2c', [[0, 0, 256, 34], [0, 222, 256, 34]]); emblem(g, 'skull', 128, 130, 80, '#d8c9b4', '#2b2430'); weave(.3); });
  tile(7, () => { fill('#f6e6c6'); weave(.18); });
  tile(8, () => { fill('#12324a'); g.fillStyle = '#f3b33d'; g.fillRect(0, 0, 256, 12); g.fillRect(0, 244, 256, 12); emblem(g, 'skull', 122, 124, 84, '#fff6e0', '#12324a'); });
  tile(9, () => { fill('#1b1420'); emblem(g, 'skull', 122, 124, 88, '#e0303c', '#1b1420'); });
  tile(10, () => { fill('#6b5038'); weave(.4); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
