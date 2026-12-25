/* Synthesised sound, carried over unchanged from the shipped game; place, thunder and firework are new entries in the same table. */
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
    place:[.13,520,.24], thunder:[1.9,150,.62,'lowpass'], firework:[.62,980,.15],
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
