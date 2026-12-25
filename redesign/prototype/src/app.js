/* ---------- App: screens, input and match flow. Rules come from rules.cjs, untouched ----------
   Review shortcuts, combinable with "&": #intro #placement #battle #win #loss, view=boat, sky=rain|fog|storm, side=own, turns=N, seed=N */
(async () => {
  const R = Battleship, $ = id => document.getElementById(id), body = document.body, q = new URLSearchParams(location.hash.slice(1)), manual = q.has('manual'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(max-width: 759px), (max-width: 999px) and (orientation: portrait)');
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html !== undefined) n.innerHTML = html; return n; }, use = id => `<svg><use href="#i-${id}"/></svg>`, store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const SKY = { sun: 'Nắng', rain: 'Mưa', fog: 'Sương', storm: 'Bão đêm' }, audio = createPirateEffects(), upper = s => s.toLocaleUpperCase('vi');
  let phase = 'load', view = store.get('pirate.view') === '1' ? 'boat' : 'high', sky = 'sun', side = 'enemy', fleet = [], chosen = 0, vertical = false, match = null, boards = null, sel = null, busy = false, review = false, started = 0, ended = 0, log = [], drag = null, run = 0;

  /* ---- lettering ---- */
  const TILT = [-5, 3, -2, 4, -3, 5, -4, 2], RISE = [.05, -.02, .03, -.04, .02, -.03, .04, 0];
  const letters = (node, text) => { node.replaceChildren(...[...text].map((c, i) => { const b = el('b', c === ' ' ? 'sp' : ''); if (c !== ' ') b.dataset.c = c; b.style.cssText = `--i:${i};--r:${TILT[i % 8]}deg;--y:${RISE[i % 8]}em`; return b; })); };
  document.querySelectorAll('[data-t]').forEach(n => letters(n, n.dataset.t));
  await Promise.race([document.fonts.load("40px 'Hai Tac'", 'Ắ').catch(() => { }), new Promise(r => setTimeout(r, 3000))]); paintHud();   // without the face, the fallback stack takes over

  /* ---- stage ---- */
  const bar = $('loader').querySelector('i'), next = () => new Promise(r => setTimeout(r, 0)); let stage;
  try { stage = new Stage($('gl'), { compact: phone.matches, reduced, manual }); await stage.build(async p => { bar.style.width = `${Math.round(p * 100)}%`; bar.parentElement.setAttribute('aria-valuenow', Math.round(p * 100)); await next(); }); }
  catch (e) { $('fail').hidden = false; $('fail').textContent = 'Trình duyệt chưa bật được đồ hoạ 3D (WebGL 2). Hãy bật tăng tốc phần cứng rồi tải lại trang.'; console.error(e); return; }
  stage.sound = name => audio.play(name);

  /* ---- small pieces ---- */
  let toastT; const toast = (text, ms = 1900) => { const t = $('toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); };
  const say = text => { $('live').textContent = text; }, press = (n, on) => n.setAttribute('aria-pressed', String(on));
  function word(text, kind, at, cell) { const b = stage.cellBox(at, cell), w = el('div', `word ${kind}`); w.textContent = w.dataset.t = upper(text); const pad = Math.min(stage.W * .32, 170); w.style.left = `${clamp(b.x, pad, stage.W - pad)}px`; w.style.top = `${Math.max(phone.matches ? 96 : 118, b.y - Math.max(b.h * 2, 88))}px`; $('words').append(w); if (!manual) setTimeout(() => w.remove(), 1300); }
  /* One wave at a time: a screen asked for while it rises replaces the one asked for before. */
  let pending = null, ebb; const wipe = async fn => { if (manual || reduced) { fn(); return; } const rising = pending; pending = fn; if (rising) return; const w = $('wipe'); audio.play('view'); clearTimeout(ebb); w.className = 'in'; await new Promise(r => setTimeout(r, 560)); const go = pending; pending = null; go(); await next(); w.className = 'out'; ebb = setTimeout(() => { w.className = ''; }, 660); };
  const img = (id, foe) => { const t = stage.thumbs[id][+foe]; return `<img src="${t.url}" width="${Math.round(t.w)}" height="${Math.round(t.h)}" alt="" draggable="false">`; };

  /* ---- fleet cards, rosters, chart, coordinate table ---- */
  const cards = SHIPS.map((s, id) => { const n = el('button', 'card', `${img(id, false)}<span class="done">${use('check')}</span><span class="cap"><span>${s.name}</span><span class="pips">${'<i></i>'.repeat(s.len)}</span></span>`); n.type = 'button'; n.style.setProperty('--c', s.css); n.addEventListener('pointerdown', e => startDrag(e, id, 0, n)); n.addEventListener('click', e => { if (e.detail === 0) choose(id); }); $('cards').append(n); return n; });
  const roster = foe => SHIPS.map((s, id) => { const n = el('span', 'ship', `${img(id, foe)}<span class="pips">${'<i></i>'.repeat(s.len)}</span>`); n.style.setProperty('--n', s.len); $(foe ? 'roster-enemy' : 'roster-own').querySelector('.ships').append(n); return n; }), rosters = { own: roster(false), enemy: roster(true) };
  const mini = Array.from({ length: 64 }, () => { const n = el('i'); $('mini').append(n); return n; }), table = Array.from({ length: 64 }, (_, c) => { const n = el('button', '', R.label(c)); n.type = 'button'; n.onclick = () => { aim(c); if (sel === c) { $('grid').close(); $('fire').focus(); } }; $('cells').append(n); return n; });
  const MARKS = ['', 'miss', 'hit', 'sunk'], GLYPH = ['', '○', '✹', '☠'], SAID = ['chưa bắn', 'trượt', 'trúng', 'chìm'];
  function renderTable() { const s = boards?.enemy.shots ?? []; table.forEach((n, c) => { n.dataset.m = s[c] ?? 0; n.textContent = s[c] ? GLYPH[s[c]] : R.label(c); n.setAttribute('aria-label', `${R.label(c)}, ${SAID[s[c] ?? 0]}`); press(n, sel === c); n.disabled = !!s[c]; }); }

  function render() {
    Object.assign(body.dataset, { phase, view, side, turn: busy === 'enemy' ? 'enemy' : 'own', busy: busy ? 1 : 0, review: review ? 1 : 0, win: stage.win ? 1 : 0 }); audio.setWeather({ gold: 'sun', dusk: 'sun' }[stage.key] ?? stage.key);   // the air sounds like what is on screen, also where a screen brings its own light
    for (const b of document.querySelectorAll('#views button')) { press(b, (phase === 'placement' ? 'high' : view) === b.dataset.view); b.disabled = phase === 'placement'; b.title = phase === 'placement' ? 'Góc thuyền mở khi vào trận' : 'Phím V'; } for (const b of document.querySelectorAll('[data-sky]')) press(b, b.dataset.sky === sky);
    $('view-toggle').innerHTML = use(view === 'boat' ? 'high' : 'boat'); $('view-toggle').setAttribute('aria-label', view === 'boat' ? 'Chuyển sang góc cao' : 'Chuyển sang góc thuyền'); $('sky-toggle').innerHTML = use(sky); $('sky-toggle').setAttribute('aria-label', `Thời tiết: ${SKY[sky]}`); $('mute').innerHTML = use(audio.muted ? 'mute' : 'sound'); press($('mute'), audio.muted); $('mute').setAttribute('aria-label', audio.muted ? 'Bật tiếng' : 'Tắt tiếng');
    if (phase === 'placement') { cards.forEach((n, id) => { const on = fleet.some(s => s.id === id); n.dataset.placed = on; press(n, id === chosen); n.setAttribute('aria-label', `${SHIPS[id].name}, ${SHIPS[id].len} ô, ${on ? 'đã xếp' : 'chưa xếp'}`); }); const all = fleet.length === 6; $('start').disabled = !all; $('start').classList.toggle('ready', all); $('count').textContent = `${fleet.length}/6`; }
    if (!boards) return; const { own, enemy: foe } = boards; if ($('grid').open) renderTable(); $('left-own').textContent = `${own.remaining}/6`; $('left-enemy').textContent = `${foe.remaining}/6`;
    for (const s of own.ships) { const n = rosters.own[s.id]; n.classList.toggle('sunk', s.sunk); const pip = n.querySelectorAll('.pips i'); shipCells(s).forEach((c, i) => pip[i].classList.toggle('hurt', own.shots[c] >= R.HIT && !s.sunk)); } for (const n of rosters.enemy) n.classList.remove('sunk'); for (const s of foe.ships) if (s.sunk) rosters.enemy[s.id].classList.add('sunk');
    const who = new Map(own.ships.flatMap(s => shipCells(s).map(c => [c, s.id]))); mini.forEach((n, c) => { n.className = MARKS[own.shots[c]]; if (who.has(c)) { n.dataset.s = 1; n.style.setProperty('--c', SHIPS[who.get(c)].css); } else delete n.dataset.s; });
    const can = phase === 'battle' && !busy; $('fire').disabled = !can || sel === null; $('fire-label').textContent = busy === 'own' ? 'Khai hoả!' : busy === 'enemy' ? 'Coi chừng!' : busy === 'over' ? 'Hết trận' : sel === null ? 'Chọn ô' : phone.matches ? `Bắn ${R.label(sel)}` : 'Bắn'; $('fire').setAttribute('aria-label', sel === null ? 'Bắn, chưa chọn ô' : `Bắn ô ${R.label(sel)}`); $('target').textContent = sel === null ? '?' : R.label(sel);
    const text = { own: 'Đạn đang bay', enemy: 'Địch đang ngắm', over: 'Hết trận' }[busy] ?? 'Lượt của bạn'; if ($('turn').textContent !== text) { $('turn').textContent = text; const r = $('ribbon'); r.classList.remove('flip'); void r.offsetWidth; r.classList.add('flip'); }
    $('log').replaceChildren(...log.slice(-3).map(e => { const li = el('li', `${e.foe ? 'foe ' : ''}${MARKS[e.state]}`); li.append(`${e.foe ? 'Địch' : 'Bạn'} bắn ${R.label(e.cell)}`, el('em', '', e.state === R.SUNK ? `Chìm ${e.name}` : SAID[e.state][0].toUpperCase() + SAID[e.state].slice(1))); return li; }));
  }

  /* ---- view and weather ---- */
  const skies = on => { $('skies').classList.toggle('open', on); $('sky-toggle').setAttribute('aria-expanded', String(on)); };
  function setView(v) { if ((phase !== 'battle' && phase !== 'intro') || v === view) return; view = v; store.set('pirate.view', v === 'boat' ? '1' : '0'); audio.play('view'); stage.orbit = { yaw: 0, pitch: 0, zoom: 1 }; stage.set({ view }, 700); render(); }
  function setSky(s) { sky = s; stage.setWeather(s); skies(false); render(); say(`Thời tiết: ${SKY[s]}`); }

  /* ---- screens ---- */
  /* Called the moment another screen is asked for: a shell still in the air may no longer publish, and nothing held, open or pulsing is carried over. */
  function leave() { run++; letGo(); pts.clear(); tap = null; skies(false); $('chart').classList.remove('ping'); document.querySelectorAll('dialog[open]').forEach(d => d.close()); }
  function toIntro() { leave(); return wipe(() => { phase = 'intro'; match = boards = null; review = false; busy = false; sel = null; fleet = []; stage.setBoards(null); stage.aim(null); stage.set({ phase, review }, 0); stage.setWeather(sky, 0); render(); }); }
  function toPlacement() { leave(); return wipe(() => { phase = 'placement'; match = boards = null; review = false; busy = false; sel = null; side = 'enemy'; fleet = []; chosen = 0; vertical = false; log = []; stage.setBoards(null); stage.aim(null); stage.set({ phase, review, side: 'own' }, 0); stage.setWeather(sky, 0); render(); }); }
  /* What HUD, table and scene show. The rules know the outcome when a shell leaves; this is replaced only when it lands, so no redraw in between can give it away. */
  const look = () => boards = { own: match.view('own'), enemy: match.view('enemy', review) }, publish = o => stage.setBoards(look(), o);
  function toBattle() { if (fleet.length !== 6) return; leave(); match = new R.Match(fleet); phase = 'battle'; side = 'enemy'; sel = null; busy = false; started = Date.now(); log = []; stage.active = 'enemy'; stage.set({ phase, side, view }, 1000); publish(); audio.play('view'); render(); toast(phone.matches ? 'Chạm một ô trên biển địch' : 'Chọn một ô trên biển địch rồi bấm Bắn'); say('Trận đấu bắt đầu. Lượt của bạn.'); }
  function toResult() { leave(); return wipe(() => { phase = 'result'; review = false; busy = false; stage.win = match.winner === 'player'; stage.aim(null); stage.set({ phase, review }, 0); stage.setWeather(sky, 0); renderResult(); render(); audio.play(stage.win ? 'win' : 'loss'); }); }
  function renderResult() {
    const win = match.winner === 'player', s = match.view('enemy').shots, shots = s.filter(v => v).length, hits = s.filter(v => v >= R.HIT).length, sec = Math.max(1, Math.round((ended - started) / 1000)), row = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
    letters($('verdict'), win ? 'THẮNG TRẬN!' : 'CHÌM CẢ RỒI!'); $('verdict').setAttribute('aria-label', win ? 'Thắng trận' : 'Thua trận'); $('report-title').textContent = win ? 'Vịnh Đầu Lâu là của bạn' : 'Hạm đội của bạn đã chìm';
    $('stats').innerHTML = row('Số phát bắn', shots) + row('Tỉ lệ trúng', `${Math.round(hits / Math.max(1, shots) * 100)}%`) + row('Thời gian', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`) + (win ? row('Tàu ta còn', `${match.view('own').remaining}/6`) : row('Tàu địch đã chìm', `${6 - match.view('enemy').remaining}/6`));
  }
  function setReview(on) { return wipe(() => { review = on; side = 'enemy'; stage.set({ phase, review, side }, 0); publish({ instant: true }); stage.setWeather(sky, 0); render(); }); }

  /* ---- placement ---- */
  const placed = id => fleet.find(s => s.id === id), fit = (id, cell, v, grab = 0) => { const n = SHIPS[id].len, x = cell % 8 - (v ? 0 : grab), y = (cell >> 3) - (v ? grab : 0); return { id, x: clamp(x, 0, v ? 7 : 8 - n), y: clamp(y, 0, v ? 8 - n : 7), vertical: v }; };
  /* How the chosen ship points: on the board it knows itself; in the tray it lies flat until Xoay turns it. */
  const lies = () => placed(chosen)?.vertical ?? vertical;
  function choose(id) { if (id !== chosen) vertical = false; chosen = id; audio.play('aim'); render(); }
  function put(ship) { if (!R.canPlace(fleet, ship)) { toast('Chỗ này đã có tàu khác'); return false; } fleet = [...fleet.filter(s => s.id !== ship.id), ship].sort((a, b) => a.id - b.id); stage.setGhost(null); stage.setFleet(fleet); stage.fx.splash([...Stage.spot(false, ship).slice(0, 1), 0, Stage.spot(false, ship)[1]]); audio.play('place'); const free = SHIPS.findIndex((_, id) => !placed(id)); chosen = free < 0 ? ship.id : free; vertical = false; render(); say(`${SHIPS[ship.id].name} đã xếp, ${fleet.length} trên 6.`); return true; }
  function rotate() { const s = placed(chosen), v = !lies(); if (s) { const n = fit(s.id, s.y * 8 + s.x, v); if (!R.canPlace(fleet, n)) { toast('Không đủ chỗ để xoay ở đây'); return; } fleet = fleet.map(o => o.id === n.id ? n : o); stage.setFleet(fleet); } else vertical = v; audio.play('aim'); toast(v ? 'Tàu nằm dọc' : 'Tàu nằm ngang', 900); render(); }
  function startDrag(e, id, grab, node) { if (e.button || drag) return; choose(id); drag = { id, grab, pid: e.pointerId, x: e.clientX, y: e.clientY, moved: false, v: lies(), node }; node?.setPointerCapture?.(e.pointerId); if (node) { node.onpointermove = moveDrag; node.onpointerup = node.onpointercancel = node.onlostpointercapture = endDrag; } }
  function moveDrag(e) { if (!drag || e.pointerId !== drag.pid) return; if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 9) return; drag.moved = true; const up = e.pointerType === 'touch' && drag.node ? 46 : 0, hit = stage.pick(e.clientX, e.clientY - up, .9); if (hit?.side !== 'own') { drag.ship = null; stage.setGhost(null); return; } const ship = fit(drag.id, hit.cell, drag.v, drag.grab); drag.ship = ship; stage.setGhost({ ship, ok: R.canPlace(fleet, ship) }); }
  function endDrag(e) { if (!drag || e.pointerId !== drag.pid) return; const { moved, ship } = drag; letGo(); if (e.type === 'pointerup' && moved && ship) put(ship); }
  /* Forget the ship in hand without placing it. */
  function letGo() { if (drag?.node) drag.node.onpointermove = drag.node.onpointerup = drag.node.onpointercancel = drag.node.onlostpointercapture = null; drag = null; stage.setGhost(null); }

  /* ---- battle ---- */
  function aim(cell) { if (phase !== 'battle' || busy) return; if (boards.enemy.shots[cell]) { toast('Ô này đã bắn rồi'); return; } sel = cell; stage.aim(cell); audio.play('aim'); render(); say(`Đang ngắm ${R.label(cell)}`); }
  /* A sunk ship is named by the cell that was hit. */
  const note = (foe, e) => log.push({ foe, cell: e.cell, state: e.state, name: e.state === R.SUNK ? SHIPS[match.view(foe ? 'own' : 'enemy').ships.find(s => shipCells(s).includes(e.cell)).id].name : '' });
  const record = (foe, e) => { note(foe, e); say(`${foe ? 'Địch' : 'Bạn'} bắn ${R.label(e.cell)}, ${SAID[e.state]}.`); }, SHOUT = ['', 'Trượt', 'Trúng!', 'Chìm!'];
  async function fire() {
    if (phase !== 'battle' || busy || sel === null) return; const cell = sel, id = run, alive = () => id === run, pan = to => { side = to; stage.set({ side }, 520); };
    busy = 'own'; if (phone.matches && side === 'own') { pan('enemy'); render(); await stage.wait(560); if (!alive()) return; }   // never fire at a board the player is not looking at, nor from a camera still on its way
    let ev = match.playerShot(cell); stage.aim(null); render();
    await stage.shoot('own', cell, ev.state, () => { if (!alive()) return; publish(); record(false, ev); word(SHOUT[ev.state], MARKS[ev.state], 'enemy', cell); sel = null; render(); }); if (!alive()) return; if (match.winner) return finish(id);
    busy = 'enemy'; stage.active = 'own'; if (phone.matches) pan('own'); render(); await stage.wait(phone.matches ? 900 : 800); if (!alive()) return; ev = match.computerShot();
    /* The boat view of a wide screen has no own board: there the chart, a line of text and the jolt tell it. Which of the two is decided at impact, for the view may change while the shell flies. */
    const land = () => { if (!alive()) return; publish(); record(true, ev); if (stage.sees('own')) word(SHOUT[ev.state], MARKS[ev.state], 'own', ev.cell); else { $('chart').classList.add('ping'); toast(`Địch bắn ${R.label(ev.cell)}: ${SAID[ev.state]}`, 1500); } render(); };
    if (stage.sees('own')) await stage.shoot('enemy', ev.cell, ev.state, land);
    else { $('chart').classList.add('ping'); audio.play('cannon'); await stage.wait(620); if (!alive()) return; land(); audio.play(ev.state === R.MISS ? 'splash' : 'hit'); if (ev.state !== R.MISS) { stage.fx.shake(.05); U.uFlash.value = .4; stage.flash = .28; } await stage.wait(900); }
    if (!alive()) return; $('chart').classList.remove('ping'); if (match.winner) return finish(id); if (phone.matches) pan('enemy'); busy = false; stage.active = 'enemy'; render();
  }
  async function finish(id) { ended = Date.now(); busy = 'over'; render(); await stage.wait(900); if (id === run) toResult(); }
  function move(dx, dy) { if (phase !== 'battle' || busy) return; const s = boards.enemy.shots; let c = sel ?? 27, x = c % 8, y = c >> 3; if (sel === null && !s[c]) return aim(c); for (let k = 0; k < 8; k++) { x = (x + dx + 8) % 8; y = (y + dy + 8) % 8; if (!s[y * 8 + x]) return aim(y * 8 + x); } }
  function showSide(s) { if (!phone.matches || busy || side === s || !(phase === 'battle' || review)) return; side = s; stage.set({ side }, 520); render(); }

  /* ---- pointer: tap aims or places, drag orbits, two fingers zoom ---- */
  const cv = $('gl'), pts = new Map(); let tap = null, span = 0, lastTap = { t: 0, id: -1 };
  const shipAt = c => fleet.find(s => shipCells(s).includes(c));
  cv.addEventListener('pointerdown', e => { skies(false); if (e.button) return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; span = Math.hypot(a[0] - b[0], a[1] - b[1]); tap = null; letGo(); return; } tap = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false }; if (phase === 'placement') { const h = stage.pick(e.clientX, e.clientY), s = h?.side === 'own' && shipAt(h.cell); if (s) { startDrag(e, s.id, shipCells(s).indexOf(h.cell), null); tap.ship = s.id; } } });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') { const h = stage.pick(e.clientX, e.clientY); if (phase === 'battle' && !busy && h?.side === 'enemy') { stage.hover('enemy', h.cell); cv.style.cursor = boards.enemy.shots[h.cell] ? 'default' : 'crosshair'; } else if (phase === 'placement' && h?.side === 'own') { stage.hover('own', h.cell); cv.style.cursor = shipAt(h.cell) ? 'grab' : 'pointer'; if (!shipAt(h.cell) && !placed(chosen)) { const ship = fit(chosen, h.cell, vertical); stage.setGhost({ ship, ok: R.canPlace(fleet, ship) }); } else stage.setGhost(null); } else { stage.hover(null, 0); if (phase === 'placement' && !drag) stage.setGhost(null); cv.style.cursor = phase === 'placement' ? 'default' : 'grab'; } } return; }
    const p = pts.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], s = Math.hypot(a[0] - b[0], a[1] - b[1]); if (phase !== 'placement' && span) stage.zoomBy(span / s); span = s; return; }
    if (drag) { moveDrag(e); if (drag?.moved && tap) tap.moved = true; return; } if (tap && !tap.moved && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8) return; if (tap) tap.moved = true; if (phase !== 'placement') stage.orbitBy(dx, dy);   // the placement camera is fixed, so a missed grab never spins the board
  });
  const lift = e => {
    if (!pts.delete(e.pointerId)) return; const t = tap; tap = null; if (drag) { const was = drag.moved; endDrag(e); if (was) return; } if (!t || t.moved || e.type === 'pointercancel') return; const h = stage.pick(e.clientX, e.clientY, .2); if (!h) return;
    if (phase === 'battle' && h.side === 'enemy') { if (sel === h.cell && !busy) fire(); else aim(h.cell); } else if (phase === 'placement' && h.side === 'own') { const s = shipAt(h.cell), now = performance.now(); if (s) { if (lastTap.id === s.id && now - lastTap.t < 380) { chosen = s.id; rotate(); lastTap.t = 0; } else { choose(s.id); lastTap = { t: now, id: s.id }; } } else put(fit(chosen, h.cell, lies())); }
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('lostpointercapture', e => { if (pts.delete(e.pointerId)) { tap = null; letGo(); } }); cv.addEventListener('pointerleave', () => { stage.hover(null, 0); if (!drag) stage.setGhost(null); });
  cv.addEventListener('wheel', e => { e.preventDefault(); if (phase === 'battle' || review) stage.zoomBy(Math.exp(e.deltaY * .0011)); }, { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());

  /* ---- buttons and keys ---- */
  const open = id => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (id === 'grid') renderTable(); $(id).showModal(); };
  document.addEventListener('click', e => { const act = e.target.closest('[data-act]')?.dataset.act; if (act === 'how') open('how'); else if (act === 'grid') open('grid'); else if (act === 'close') e.target.closest('dialog').close(); else if (act === 'home') { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (phase !== 'intro') toIntro(); } else if (e.target.tagName === 'DIALOG') e.target.close(); });
  $('play').onclick = toPlacement; $('again').onclick = toPlacement; $('rotate').onclick = rotate; $('clear').onclick = () => { fleet = []; chosen = 0; vertical = false; stage.setFleet(fleet); audio.play('splash'); render(); }; $('random').onclick = () => { fleet = R.randomFleet(); stage.setGhost(null); stage.setFleet(fleet); audio.play('place'); chosen = 5; render(); }; $('start').onclick = toBattle; $('fire').onclick = fire; $('review').onclick = () => setReview(true); $('back').onclick = () => setReview(false);
  $('views').onclick = e => { const v = e.target.closest('button')?.dataset.view; if (v) setView(v); }; $('view-toggle').onclick = () => setView(view === 'boat' ? 'high' : 'boat'); $('skies').onclick = e => { const s = e.target.closest('button')?.dataset.sky; if (s) setSky(s); }; $('sky-toggle').onclick = () => skies(!$('skies').classList.contains('open'));
  $('mute').onclick = () => { audio.toggle(); render(); }; $('menu').onclick = () => { $('open-grid').hidden = phase !== 'battle'; open('sheet'); }; $('compass').onclick = () => stage.resetOrbit(); $('roster-own').onclick = () => showSide('own'); $('roster-enemy').onclick = () => showSide('enemy');
  $('nudge').onclick = e => { const m = e.target.closest('button')?.dataset.move; if (m) move(...{ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[m]); };
  addEventListener('keydown', e => { if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), d = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }[k]; if (d && phase === 'battle') { e.preventDefault(); move(...d); } else if ((k === 'enter' || k === ' ') && phase === 'battle' && !e.target.closest('button')) { e.preventDefault(); fire(); } else if (k === 'v') setView(view === 'boat' ? 'high' : 'boat'); else if (k === 'r' && phase === 'placement') rotate(); else if (k === 'm') { audio.toggle(); render(); } });
  stage.onFrame = () => { const c = $('compass'), on = phase !== 'placement' && stage.moved; if (c.hidden === on) c.hidden = !on; if (on) $('needle').style.transform = `rotate(${stage.rig.now.yaw}rad)`; };
  /* The own-fleet tab exists only in the one-board layout: crossing the breakpoint goes back to the side the turn is about, and the boards are raised or lowered again. */
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const crossed = phone.matches !== stage.compact; stage.relayout(phone.matches); if (crossed) { side = phone.matches && busy === 'enemy' ? 'own' : 'enemy'; stage.set(phase === 'placement' ? {} : { side }, 0); } stage.resize(); render(); }, 80); });

  /* ---- legend pictures are cropped from the live scene, so the rules sheet always matches the game ---- */
  async function legend() {
    const boards = { own: { shots: new Uint8Array(64), ships: [] }, enemy: { shots: new Uint8Array(64), ships: [] } }, s = boards.enemy.shots; s[10] = 1; s[29] = 2; s[49] = s[50] = 3; boards.enemy.ships = [{ id: 0, x: 1, y: 6, vertical: false, sunk: true }]; const keep = { phase: stage.phase, side: stage.side, view: stage.view, compact: stage.compact }; Object.assign(stage, { phase: 'battle', side: 'enemy', view: 'high' }); applyWeather(WEATHER.sun, WEATHER.sun, 1); stage.show(0); stage.setBoards(boards, { instant: true }); for (let k = 0; k < 40; k++) stage.frame(.05, false); stage.frame(.016);
    const src = $('gl'), pr = stage.ratio; for (const [cls, x, z, w] of [['miss', -2 + .5, -3 + .5, 1.25], ['hit', 1.5, -.5 - .1, 1.25], ['sunk', -2, 2.5, 2.3]]) { const u = stage.cellBox('enemy', 27).w * 1.02, [px, py] = stage.project(BOARD_X + x, .12, z), c = el('canvas'); c.width = 186; c.height = 150; const W = w * u, H = W * 150 / 186; c.getContext('2d').drawImage(src, (px - W / 2) * pr, (py - H / 2) * pr, W * pr, H * pr, 0, 0, 186, 150); document.querySelector(`.mk.${cls}`).style.backgroundImage = `url(${c.toDataURL()})`; }
    stage.setBoards(null); Object.assign(stage, keep); applyWeather(WEATHER.gold, WEATHER.gold, 1); stage.show(0);
  }
  try { await legend(); stage.check(); } catch (e) { $('fail').hidden = false; $('fail').textContent = 'Trình điều khiển đồ hoạ không dựng được cảnh 3D. Hãy cập nhật trình duyệt hoặc trình điều khiển rồi thử lại.'; console.error(e); return; }

  /* ---- start, or jump to a review state built by playing real rules with a seed ---- */
  const jump = ['placement', 'battle', 'win', 'loss'].find(s => q.has(s)); if (SKY[q.get('sky')]) sky = q.get('sky'); if (q.has('view')) view = q.get('view') === 'boat' ? 'boat' : 'high'; stage.view = view; phase = 'intro'; stage.weather = sky; stage.set({ phase }, 0); stage.setWeather(sky, 0);
  if (jump) {
    const want = { win: 'player', loss: 'computer' }[jump], lim = +(q.get('turns') ?? 12); let seed = +q.get('seed') || 9, r = rng(seed); fleet = R.randomFleet(r); if (jump === 'placement') { phase = 'placement'; fleet = fleet.filter(s => ![1, 4].includes(s.id)); chosen = 1; stage.set({ phase, side: 'own' }, 0); stage.setFleet(fleet, true); }
    else {
      const play = () => { match = new R.Match(fleet, r); log = []; for (let k = 0; !match.winner && (want || k < lim); k++) { note(false, match.playerShot(want === 'computer' && k % 3 ? match.view('enemy').shots.findIndex(v => !v) : R.chooseShot(match.view('enemy').shots, r))); if (!match.winner) note(true, match.computerShot()); } };
      play(); while (want && match.winner !== want) { r = rng(++seed); fleet = R.randomFleet(r); play(); }   // a seed that ends the other way gives way to the next
      look(); started = Date.now() - 214000; ended = Date.now(); if (match.winner) { phase = 'result'; stage.win = match.winner === 'player'; stage.set({ phase }, 0); renderResult(); } else { phase = 'battle'; side = q.get('side') === 'own' ? 'own' : 'enemy'; stage.set({ phase, side, view }, 0); publish({ instant: true }); const s = match.view('enemy').shots, near = [27, 37, 28, 36, 35, 20, 44].find(c => !s[c]); sel = near ?? null; stage.aim(sel); } }
    stage.setWeather(sky, 0);
  }
  render(); $('loader').classList.add('off');
  window.game = { stage, get state() { return { phase, view, sky, side, sel, busy, fleet, winner: match?.winner ?? null, log, review }; }, fire, aim, setView, setSky, toPlacement, toBattle, toIntro, setReview, put, render, match: () => match, advance(sec, draw = true, dt = .025) { for (let t = 0; t < sec; t += dt) stage.frame(dt, false); if (draw) stage.frame(1e-4); } };
})();
