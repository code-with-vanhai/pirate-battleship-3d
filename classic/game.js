function createPirateEffects() {
  'use strict';
  let ctx, master, noise, air, airGain, weather = 'sun', muted = false;
  try { muted = localStorage.getItem('pirate.muted') === 'true'; } catch { /* Optional preference. */ }
  function updateAir() {
    if (!ctx) return;
    air.frequency.setTargetAtTime({sun:240,rain:3300,fog:370,storm:770}[weather], ctx.currentTime, .20);
    airGain.gain.setTargetAtTime({sun:.045,rain:.037,fog:.028,storm:.080}[weather], ctx.currentTime, .22);
  }
  function unlock(e) {
    if (!e.isTrusted) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      ctx = new Audio();
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1);
      master = ctx.createGain(); master.gain.value = muted ? 0 : .65; master.connect(ctx.destination);
      const loop = ctx.createBufferSource();
      loop.buffer = noise; loop.loop = true;
      air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.Q.value = .5;
      airGain = ctx.createGain(); airGain.gain.value = 0;
      loop.connect(air).connect(airGain).connect(master); loop.start();
      updateAir();
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  }
  addEventListener('pointerup', unlock, {capture:true});
  addEventListener('keydown', unlock, {capture:true});
  document.addEventListener('visibilitychange', () => {
    if (ctx && document.hidden && ctx.state === 'running') void ctx.suspend().catch(() => {});
    if (ctx && !document.hidden && ctx.state === 'suspended') void ctx.resume().catch(() => {});
  });
  const effects = {
    aim:[.045,2350,.105], view:[.23,670,.10], cannon:[.34,170,.37],
    splash:[.45,1170,.27,'bandpass'], hit:[.49,460,.49,'lowpass'],
    sink:[.86,280,.63,'lowpass'], win:[.83,1450,.32,'bandpass'], loss:[.91,95,.57,'lowpass']
  };
  return {
    get muted(){ return muted; },
    toggle() {
      muted = !muted;
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : .65, ctx.currentTime, .012);
      try { localStorage.setItem('pirate.muted', String(muted)); } catch { /* Optional preference. */ }
    },
    setWeather(next) { if (weather !== next) { weather = next; updateAir(); } },
    play(name) {
      if (muted || !ctx || ctx.state !== 'running') return;
      const [length,frequency,level,kind='bandpass'] = effects[name], now = ctx.currentTime;
      const burst = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      burst.buffer = noise; filter.type = kind; filter.Q.value = .85;
      filter.frequency.setValueAtTime(frequency, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(45,frequency*.36), now+length);
      gain.gain.setValueAtTime(.001, now); gain.gain.exponentialRampToValueAtTime(level, now+.012);
      gain.gain.exponentialRampToValueAtTime(.001, now+length);
      burst.connect(filter).connect(gain).connect(master); burst.start(now, 0, length);
    }
  };
}

function createPirateGame($, R) {
  'use strict';
  const { SIZE, AREA, FLEET, MISS, HIT, SUNK, label, canPlace, cells, randomFleet, Match } = R;
  const compact = matchMedia('(max-width: 760px)'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const audio = createPirateEffects();
  const marks = ['', '○', '✹', '☠'], descriptions = ['chưa bắn', 'trượt', 'trúng', 'chìm'];
  const demo = [{id:0,x:1,y:4,vertical:true}, {id:3,x:4,y:1,vertical:true}, {id:5,x:6,y:3,vertical:true}];
  const empty = () => ({ shots: new Uint8Array(AREA), ships: [], remaining: FLEET.length });
  let phase = 'intro', side = 'enemy', weather = 'sun', scene, fleet = [], match, selected = null;
  let chosen = 0, vertical = false, ghost = null, dragging = null, busy = false;
  let reviewing = false, reviewFleet = false, turnTimer, mapTimer, started = 0, message = '', history = [];
  let view = 0, boards = { own: empty(), enemy: empty() };
  try { view = localStorage.getItem('pirate.view') === '1' ? 1 : 0; } catch { /* File viewers can disable storage. */ }

  const button = (text, parent) => {
    const node = document.createElement('button');
    node.textContent = text;
    parent.append(node);
    return node;
  };
  const tray = FLEET.map((len, id) => {
    const node = button(`${id+1} · ${len} ô`, $('fleet'));
    node.dataset.ship = id;
    let draggedClick = false;
    node.onclick = e => { if (!draggedClick || e.detail === 0) choose(id); };
    node.addEventListener('pointerdown', e => {
      if (e.button !== 0 || dragging) return;
      draggedClick = false;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragStart(e, id, 0);
    });
    node.addEventListener('pointermove', dragMove);
    node.addEventListener('pointerup', e => {
      draggedClick = dragging?.pointer === e.pointerId && dragging.moved;
      dragEnd(e);
    });
    node.addEventListener('pointercancel', dragCancel);
    node.addEventListener('lostpointercapture', dragCancel);
    return node;
  });
  const coordinates = [], minimap = [];
  for (let c = 0; c < AREA; c++) {
    const node = button(label(c), $('cells'));
    node.dataset.cell = c;
    node.onclick = () => coordinate(c);
    coordinates.push(node);
    const dot = document.createElement('span');
    $('map').append(dot);
    minimap.push(dot);
  }

  function publishBoards() {
    if (match) boards = { own: match.view('own'), enemy: match.view('enemy', reviewFleet) };
    else boards = { own: { ...empty(), ships: phase === 'intro' ? demo : fleet }, enemy: empty() };
  }
  function render() {
    const placement = phase === 'placement', intro = phase === 'intro', active = phase === 'battle', result = phase === 'result';
    const free = intro || active || reviewing;
    const showSide = intro || placement ? 'own' : side;
    const finishing = active && match.winner !== null;
    const aim = active && !busy && side === 'enemy';
    document.body.dataset.phase = phase;
    document.body.dataset.board = showSide;
    $('intro').hidden = !intro;
    $('placement').hidden = !placement;
    $('battle-actions').hidden = !active;
    $('fire').hidden = !active;
    $('result').hidden = !result || reviewing;
    $('back-result').hidden = !reviewing;
    $('tabs').hidden = !(active || reviewing) || finishing || !compact.matches;
    $('minimap').hidden = !active || finishing || view !== 1 || side !== 'enemy';
    $('log').hidden = !active || view !== 1 || compact.matches || !history.length;
    $('coord').hidden = intro || (result && !reviewing);
    $('report').hidden = intro || (result && !reviewing);
    $('camera-hint').hidden = !free;
    $('boat').disabled = placement || (result && !reviewing);
    $('high').setAttribute('aria-pressed', String(placement || view === 0));
    $('boat').setAttribute('aria-pressed', String(!placement && view === 1));
    $('boat').title = placement ? 'Mở góc thuyền sau khi xếp tàu' : 'Góc thuyền (V)';
    $('mute').setAttribute('aria-pressed', String(audio.muted));
    $('mute').textContent = audio.muted ? '🔇' : '🔊';
    audio.setWeather(weather);
    for (const option of ['sun','rain','fog','storm']) $(option).setAttribute('aria-pressed', String(option === weather));
    for (const name of ['enemy','own']) $(`tab-${name}`).setAttribute('aria-pressed', String(showSide === name));
    $('status').textContent = message;
    $('stats').textContent = placement ? `${fleet.length}/6 tàu · ${vertical ? 'Dọc' : 'Ngang'}` : `Ta còn ${boards.own.remaining}/6 · Địch còn ${boards.enemy.remaining}/6`;
    $('start').disabled = fleet.length !== FLEET.length;
    $('fire').disabled = !aim || selected === null;
    $('fire').textContent = selected === null ? 'BẮN' : `BẮN Ô ${label(selected)}`;
    $('nudge').hidden = !compact.matches || view !== 1 || side !== 'enemy';
    for (const [id,node] of tray.entries()) {
      const placed = fleet.some(ship => ship.id === id);
      node.dataset.placed = String(placed);
      node.setAttribute('aria-pressed', String(chosen === id));
      node.setAttribute('aria-label', `Tàu ${id+1}, ${FLEET[id]} ô, ${placed ? 'đã xếp' : 'chưa xếp'}`);
    }
    const board = boards[showSide], occupied = new Uint8Array(AREA);
    for (const ship of board.ships) for (const c of cells(ship)) occupied[c] = ship.id+1;
    for (const [c,node] of coordinates.entries()) {
      const mark = board.shots[c], name = label(c), ship = occupied[c];
      node.dataset.mark = mark;
      node.dataset.occupied = String(!!ship);
      node.setAttribute('aria-label', `Ô ${name}, ${ship ? `tàu ${ship}, ` : ''}${descriptions[mark]}`);
      node.setAttribute('aria-pressed', String(!placement && showSide === 'enemy' && selected === c));
      node.textContent = mark ? `${name} ${marks[mark]}` : name;
      node.setAttribute('aria-disabled', String(!placement && (!aim || !!mark)));
    }
    if (!$('minimap').hidden) {
      const own = boards.own, locations = new Set(own.ships.flatMap(cells));
      for (const [c,node] of minimap.entries()) {
        node.dataset.mark = own.shots[c];
        node.dataset.occupied = String(locations.has(c));
        node.textContent = marks[own.shots[c]];
      }
    }
    renderScene();
  }
  function renderScene() {
    scene?.update({
      phase, view: phase === 'placement' ? 0 : view,
      side: phase === 'intro' || phase === 'placement' ? 'own' : side,
      boards, selected, ghost, weather, free: phase === 'intro' || phase === 'battle' || reviewing,
      reviewing, aiming: phase === 'battle' && !busy, quality: $('quality').value
    });
  }
  function transition(next) {
    clearTimeout(turnTimer);
    clearTimeout(mapTimer);
    phase = next;
    side = 'enemy';
    busy = false; selected = ghost = dragging = null;
    reviewing = reviewFleet = false;
    if (next !== 'result') history = [];
    $('coord').open = !scene && next !== 'intro';
    scene?.reset();
  }
  function placement() {
    transition('placement');
    match = null; fleet = []; chosen = 0; vertical = false;
    message = 'Xếp 6 tàu của bạn';
    publishBoards(); render(); tray[0].focus();
  }
  function intro() {
    transition('intro');
    match = null; message = '';
    publishBoards(); render(); $('play').focus();
  }
  function choose(id) {
    chosen = id;
    vertical = fleet.find(ship => ship.id === id)?.vertical ?? false;
    render();
  }
  function candidate(cell, id = chosen, along = vertical, offset = 0) {
    if (cell === null || id === null) return null;
    return { id, x: cell % SIZE - (along ? 0 : offset), y: Math.floor(cell / SIZE) - (along ? offset : 0), vertical: along };
  }
  function place(ship) {
    if (!ship) return;
    if (!canPlace(fleet, ship)) {
      message = 'Không thể xếp: tàu chồng nhau hoặc ra ngoài bàn';
    } else {
      fleet = fleet.filter(other => other.id !== ship.id).concat(ship);
      publishBoards();
      const next = tray.findIndex((_, id) => !fleet.some(other => other.id === id));
      chosen = next === -1 ? ship.id : next;
      vertical = next === -1 ? ship.vertical : false;
      message = `Đã xếp tàu ${ship.id+1} tại ${label(ship.y*SIZE+ship.x)}`;
    }
    render();
  }
  function rotate() {
    const ship = fleet.find(other => other.id === chosen);
    if (ship) {
      const turned = { ...ship, vertical: !ship.vertical };
      if (!canPlace(fleet, turned)) { message = 'Không đủ chỗ để xoay tàu này'; render(); return; }
      fleet = fleet.map(other => other.id === chosen ? turned : other);
      publishBoards();
    }
    vertical = !vertical;
    message = `Tàu ${chosen+1} · ${vertical ? 'Dọc' : 'Ngang'}`;
    render();
  }
  function cellAt(e, snap = 0) { return scene?.cellAt(e.clientX, e.clientY, snap) ?? null; }
  function dragStart(e, id, offset) {
    const ship = fleet.find(other => other.id === id);
    dragging = { pointer: e.pointerId, x: e.clientX, y: e.clientY, offset, id, vertical: ship?.vertical ?? (id === chosen && vertical), moved: false };
  }
  function dragMove(e) {
    if (!dragging || dragging.pointer !== e.pointerId) return;
    if (!dragging.moved && Math.hypot(e.clientX-dragging.x,e.clientY-dragging.y) < 6) return;
    dragging.moved = true;
    const hit = cellAt(e);
    const target = hit?.side === 'own' ? candidate(hit.cell, dragging.id, dragging.vertical, dragging.offset) : null;
    ghost = target && { ...target, valid: canPlace(fleet, target) };
    renderScene();
  }
  function dragEnd(e) {
    if (!dragging || dragging.pointer !== e.pointerId) return;
    const current = dragging;
    dragging = ghost = null;
    const hit = cellAt(e);
    if (current.moved) {
      if (hit?.side === 'own') place(candidate(hit.cell, current.id, current.vertical, current.offset));
      else render();
    } else if (e.target === scene?.canvas && hit?.side === 'own') {
      if (current.id !== null) choose(current.id);
      else if (chosen !== null) place(candidate(hit.cell));
    }
  }
  function dragCancel(e) {
    if (e.pointerId !== dragging?.pointer) return;
    dragging = ghost = null; renderScene();
  }
  function coordinate(cell) {
    if (phase === 'placement') place(candidate(cell));
    else if (phase === 'battle' && !busy && side === 'enemy' && !boards.enemy.shots[cell]) {
      if (selected === cell) shoot();
      else aimAt(cell);
    }
  }

  function aimAt(cell) {
    selected = cell; message = `Lượt của bạn · Đang ngắm ${label(cell)}`;
    audio.play('aim'); render();
  }
  function setView(next) {
    if (phase === 'placement' || (phase === 'result' && !reviewing)) return;
    if (view !== next) audio.play('view');
    if (!compact.matches && phase === 'battle' && match.winner === null) {
      clearTimeout(mapTimer);
      side = 'enemy';
    }
    view = next;
    try { localStorage.setItem('pirate.view', String(view)); } catch { /* Optional preference. */ }
    scene?.preset(next); render();
  }
  function selectBoard(next) { clearTimeout(mapTimer); side = next; render(); }
  function nudge(dx,dy) {
    if (phase !== 'battle' || busy || side !== 'enemy') return;
    let x = selected === null ? 3 : selected % SIZE, y = selected === null ? 3 : Math.floor(selected / SIZE);
    if (selected !== null || boards.enemy.shots[y*SIZE+x]) { x += dx; y += dy; }
    while (x >= 0 && y >= 0 && x < SIZE && y < SIZE) {
      const c = y*SIZE+x;
      if (!boards.enemy.shots[c]) { aimAt(c); return; }
      x += dx; y += dy;
    }
  }
  function start() {
    if (phase !== 'placement' || fleet.length !== FLEET.length) return;
    transition('battle');
    match = new Match(fleet); side = 'enemy'; started = performance.now();
    message = 'Lượt của bạn · Chọn một ô trên bàn địch';
    publishBoards(); render(); $('status').focus();
  }
  function fireEffect(target, event, next) {
    const quick = reduced.matches;
    const finalShot = match.winner !== null;
    if (finalShot) { clearTimeout(mapTimer); side = target; render(); }
    let impacted = false, settled = false;
    audio.play('cannon');
    scene?.fire(target, event, finalShot ? () => {
      settled = true;
      if (impacted) next();
    } : null);
    turnTimer = setTimeout(() => {
      publishBoards();
      const verdict = event.state === MISS ? 'Trượt' : event.state === HIT ? 'Trúng tàu' : 'CHÌM!';
      audio.play(event.state === MISS ? 'splash' : event.state === HIT ? 'hit' : 'sink');
      message = `${target === 'enemy' ? 'Bạn' : 'Địch'} bắn ${label(event.cell)} · ${verdict}`;
      history = [message, ...history].slice(0,4);
      $('log').replaceChildren(...history.map(text => Object.assign(document.createElement('div'), {textContent:text})));
      render();
      impacted = true;
      if (!finalShot || !scene) turnTimer = setTimeout(next, quick ? 95 : 750);
      else if (settled) next();
    }, quick ? 75 : 610);
  }
  function shoot() {
    if (phase !== 'battle' || busy || side !== 'enemy' || selected === null) return;
    const event = match.playerShot(selected);
    if (!event) return;
    busy = true; selected = null; message = 'Đạn của bạn đang bay…'; render();
    fireEffect('enemy', event, () => {
      if (match.winner) { finish(); return; }
      if (view === 0 && compact.matches) selectBoard('own');
      message = 'Địch đang ngắm…'; render();
      turnTimer = setTimeout(() => {
        const reply = match.computerShot();
        fireEffect('own', reply, () => {
          if (match.winner) { finish(); return; }
          clearTimeout(mapTimer);
          busy = false; side = 'enemy'; message = 'Lượt của bạn · Chọn một ô trên bàn địch'; render();
        });
      }, reduced.matches ? 90 : 850);
    });
  }
  function finish() {
    transition('result');
    const won = match.winner === 'player', shots = boards.enemy.shots;
    audio.play(won ? 'win' : 'loss');
    const fired = shots.filter(Boolean).length, hits = shots.filter(mark => mark >= HIT).length;
    const sec = Math.floor((performance.now()-started)/1000);
    $('result-title').textContent = won ? 'Bạn đã đánh chìm cả hạm đội địch!' : 'Hạm đội của bạn đã chìm';
    $('result-stats').textContent = `${fired} phát bắn · ${Math.round(100*hits/fired)}% trúng · ${Math.floor(sec/60)} phút ${sec%60} giây`;
    $('result').dataset.winner = won ? 'player' : 'computer';
    side = won ? 'enemy' : 'own'; render(); $('replay').focus();
  }

  $('play').onclick = $('replay').onclick = placement;
  $('home').onclick = intro;
  $('help').onclick = () => $('rules-dialog').showModal();
  $('quality').onchange = renderScene;
  $('mute').onclick = () => { audio.toggle(); render(); };
  $('random').onclick = () => { fleet = randomFleet(); chosen = 0; vertical = fleet[0].vertical; message = 'Đã xếp ngẫu nhiên 6 tàu'; publishBoards(); render(); };
  $('clear').onclick = () => { fleet = []; chosen = 0; vertical = false; message = 'Đã xoá toàn bộ vị trí tàu'; publishBoards(); render(); };
  $('rotate').onclick = rotate;
  $('start').onclick = start;
  $('fire').onclick = shoot;
  $('high').onclick = () => setView(0);
  $('boat').onclick = () => setView(1);
  for (const option of ['sun','rain','fog','storm']) $(option).onclick = () => { weather = option; render(); };
  for (const name of ['enemy','own']) $(`tab-${name}`).onclick = () => selectBoard(name);
  $('minimap').onclick = () => { selectBoard('own'); mapTimer = setTimeout(() => selectBoard('enemy'), 2000); };
  $('review').onclick = () => { reviewing = reviewFleet = true; message = 'Xem lại hạm đội địch'; side = 'enemy'; publishBoards(); render(); $('back-result').focus(); };
  $('back-result').onclick = () => { reviewing = reviewFleet = false; side = match.winner === 'player' ? 'enemy' : 'own'; publishBoards(); render(); $('review').focus(); };
  const directions = { ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0] };
  for (const [key, direction] of Object.entries(directions)) $(key).onclick = () => nudge(...direction);
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || $('rules-dialog').open) return;
    const key = e.key.toLowerCase();
    if (key === 'm' && !e.repeat) { audio.toggle(); render(); }
    if (key === 'v' && !e.repeat) setView(1-view);
    if (phase === 'placement' && key === 'r' && !e.repeat) rotate();
    if (phase !== 'battle') return;
    if (directions[e.key]) { e.preventDefault(); nudge(...directions[e.key]); }
    if (['Enter',' '].includes(e.key) && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLElement && e.target.tagName === 'SUMMARY')) { e.preventDefault(); if (!e.repeat) shoot(); }
  });
  compact.addEventListener('change', () => {
    if (!compact.matches && phase === 'battle' && match.winner === null) selectBoard('enemy');
    else render();
  });
  publishBoards(); render();
  return {
    attach(renderer) {
      scene = renderer;
      const { canvas } = scene;
      canvas.addEventListener('pointerdown', e => {
        if (phase !== 'placement' || e.button !== 0 || dragging) return;
        const hit = cellAt(e);
        if (hit?.side !== 'own') return;
        const ship = fleet.find(ship => cells(ship).includes(hit.cell));
        canvas.setPointerCapture(e.pointerId);
        dragStart(e, ship?.id ?? null, ship ? cells(ship).indexOf(hit.cell) : 0);
      });
      canvas.addEventListener('pointermove', dragMove);
      canvas.addEventListener('pointerup', dragEnd);
      canvas.addEventListener('pointercancel', dragCancel);
      canvas.addEventListener('lostpointercapture', dragCancel);
      canvas.addEventListener('dblclick', e => {
        if (phase !== 'placement') return;
        const hit = cellAt(e), ship = hit?.side === 'own' && fleet.find(ship => cells(ship).includes(hit.cell));
        if (ship) { choose(ship.id); rotate(); }
      });
      render();
    },
    tap(x,y,touch) {
      if (phase !== 'battle' || busy) return;
      const hit = scene.cellAt(x,y,touch ? 8 : 0);
      if (hit?.side === 'enemy') coordinate(hit.cell);
    }
  };
}
