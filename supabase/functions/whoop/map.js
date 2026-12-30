const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
const day = (time) => berlin.format(new Date(time));
const round = (n) => (n == null ? null : Math.round(n));
const kcal = (kilojoule) => (kilojoule == null ? null : Math.round(kilojoule / 4.184));
/** Werte gibt es nur, wenn Whoop fertig ausgewertet hat. */
const scoreOf = (x) => (x?.score_state === 'SCORED' ? x.score : null);
const HOUR = 3_600_000;

/** Ein Zyklus läuft bei Whoop von Einschlafen zu Einschlafen. Er gehört zu dem Tag, an dem man aufwacht. */
export function toDays({ cycles, recoveries, sleeps }) {
  const days = new Map();
  for (const c of cycles) {
    const rec = recoveries.find((r) => r.cycle_id === c.id);
    const sleep = sleeps.find((s) => !s.nap && s.id === rec?.sleep_id) ?? sleeps.find((s) => !s.nap && s.cycle_id === c.id);
    const date = sleep ? day(sleep.end) : day(new Date(c.start).getTime() + 8 * HOUR);
    const [score, stages] = [scoreOf(rec), scoreOf(sleep)?.stage_summary];
    const row = {
      id: date, date, recovery: round(score?.recovery_score), resting_hr: round(score?.resting_heart_rate),
      hrv_ms: score?.hrv_rmssd_milli == null ? null : Math.round(score.hrv_rmssd_milli * 10) / 10,
      sleep_min: stages ? Math.round((stages.total_light_sleep_time_milli + stages.total_slow_wave_sleep_time_milli + stages.total_rem_sleep_time_milli) / 60000) : null,
      steps: c.step_count ?? null, kcal: kcal(scoreOf(c)?.kilojoule),
    };
    if (!days.has(date) || (days.get(date).recovery === null && row.recovery !== null)) days.set(date, row);
  }
  return [...days.values()];
}

export const toWorkouts = (list) => list.filter(scoreOf).map((w) => {
  const zones = w.score.zone_durations;
  return {
    id: String(w.id), date: day(w.start), start_at: w.start, end_at: w.end, sport: w.sport_name ?? 'activity',
    minutes: Math.round((new Date(w.end) - new Date(w.start)) / 60000),
    hard_minutes: zones ? Math.round(((zones.zone_four_milli ?? 0) + (zones.zone_five_milli ?? 0)) / 60000) : null,
    kcal: kcal(w.score.kilojoule), strain: w.score.strain ?? null,
  };
});
