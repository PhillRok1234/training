/** Hält den Bildschirm an. iOS gibt die Sperre beim App-Wechsel frei, deshalb bei Rückkehr neu anfordern. */
export function createWakeLock({ wakeLock, document }) {
  let wanted = false;
  let lock = null;
  let asking = false;
  const ask = async () => {
    if (!wanted || !wakeLock || document.visibilityState === 'hidden' || asking || (lock && !lock.released)) return;
    asking = true;
    try {
      const l = await wakeLock.request('screen');
      if (wanted) lock = l; else await l.release();
    } catch { /* zum Beispiel im Stromsparmodus */ } finally { asking = false; }
  };
  document.addEventListener('visibilitychange', ask);
  return {
    async on() { wanted = true; await ask(); },
    async off() { wanted = false; const l = lock; lock = null; await l?.release().catch(() => {}); },
  };
}
