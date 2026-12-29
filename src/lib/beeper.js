const TONES = { short: { hz: 880, s: 0.15 }, long: { hz: 1320, s: 0.7 } };
const VOLUME = 0.9;
const GRACE = 0.3; // Sekunden: was jetzt beginnt, darf ausklingen

/**
 * Töne über dem laufenden Podcast. `ambient` muss vor dem AudioContext gesetzt sein, `playback` hält den Podcast an.
 * start() direkt im Tippen aufrufen, sonst gibt iOS den Ton nicht frei.
 */
export function createBeeper({ audioSession, AudioContext, document }) {
  let ctx = null;
  let planned = [];
  let plan = null; // liefert die noch kommenden Töne, gerechnet ab jetzt

  const running = () => ctx?.state === 'running';
  const clear = () => {
    planned.filter((p) => p.at > ctx.currentTime + GRACE).forEach((p) => p.osc.stop());
    planned = [];
  };
  function tone(at, { hz, s }) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(VOLUME, at + 0.01);
    gain.gain.setValueAtTime(VOLUME, at + s - 0.02);
    gain.gain.linearRampToValueAtTime(0, at + s);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + s);
    planned.push({ osc, at });
  }
  // Während einer Unterbrechung steht die Uhr des Tons still, deshalb danach alles neu planen.
  function replan() {
    if (!ctx) return;
    clear();
    if (plan && running()) for (const c of plan()) tone(ctx.currentTime + c.inMs / 1000, TONES[c.type]);
  }
  const back = () => {
    if (!ctx || document.visibilityState === 'hidden') return;
    if (running()) replan();
    else ctx.resume().catch(() => {});
  };
  document.addEventListener('visibilitychange', back);

  return {
    running,
    async start() {
      try {
        if (!ctx) {
          if (audioSession) audioSession.type = 'ambient';
          ctx = new AudioContext();
          ctx.onstatechange = () => { if (running()) replan(); };
        }
        const ready = ctx.resume();
        await Promise.race([ready, new Promise((ok) => { setTimeout(ok, 3000); })]);
      } catch { /* Ton geht nicht: die Anzeige bietet „Ton einschalten“ an */ }
      return running();
    },
    schedule(next) { plan = next; replan(); },
    cancel() { plan = null; if (ctx) clear(); },
    stop() {
      plan = null;
      planned = [];
      const old = ctx;
      ctx = null;
      if (!old) return;
      old.onstatechange = null;
      old.close().catch(() => {});
      if (audioSession) audioSession.type = 'auto';
    },
  };
}
