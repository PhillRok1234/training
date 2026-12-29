const w = (id, name, stepKg, restS, more) => ({ id, name, kind: 'weight', stepKg, restS, perSide: false, needsBackOk: false, ...more });
const r = (id, name, restS, more) => ({ id, name, kind: 'reps', stepKg: 0, restS, perSide: false, needsBackOk: false, ...more });
const t = (id, name, restS, more) => ({ id, name, kind: 'time', stepKg: 0, restS, perSide: false, needsBackOk: false, ...more });
const st = (id, name, cue) => ({ id, name, kind: 'stretch', stepKg: 0, restS: 0, perSide: false, needsBackOk: false, cue });

const list = [
  // Beine und Hüfte
  w('leg_press', 'Beinpresse', 5, 120, { needsBackOk: true, safeId: 'split_squat', altId: 'glute_bridge', cue: 'Füße schulterbreit, Knie über den Zehen, langsam ablassen.', backNote: 'Unterer Rücken und Gesäß bleiben fest am Polster. Nicht tiefer, als das geht.' }),
  r('split_squat', 'Bulgarian Split Squat ohne Gewicht', 90, { perSide: true, altId: 'glute_bridge', harderId: 'split_squat_db', cue: 'Hinterer Fuß auf der Bank, vorderes Knie bleibt über dem Fuß.', backNote: 'Oberkörper aufrecht, nicht ins Hohlkreuz.' }),
  w('split_squat_db', 'Bulgarian Split Squat mit Kurzhanteln', 1, 120, { perSide: true, perHand: true, needsBackOk: true, safeId: 'split_squat', altId: 'glute_bridge', cue: 'Hanteln seitlich hängen lassen, gerade nach unten.', backNote: 'Leicht anfangen, Oberkörper aufrecht.' }),
  w('hip_thrust', 'Hip Thrust', 5, 120, { needsBackOk: true, safeId: 'glute_bridge', altId: 'glute_bridge', cue: 'Schulterblätter auf der Bank, oben kurz halten.', backNote: 'Bauch anspannen, oben nicht ins Hohlkreuz drücken.' }),
  r('glute_bridge', 'Hüftheben am Boden', 60, { altId: 'bird_dog', harderId: 'glute_bridge_single', cue: 'Fersen in den Boden, Gesäß oben 2 Sekunden anspannen.', backNote: 'Rippen unten lassen, Kraft kommt aus dem Gesäß.' }),
  r('glute_bridge_single', 'Hüftheben einbeinig', 60, { perSide: true, altId: 'glute_bridge', cue: 'Ein Bein gestreckt, Becken bleibt waagerecht.', backNote: 'Kippt das Becken, zurück auf beide Beine.' }),
  w('leg_curl', 'Beinbeuger-Maschine', 2.5, 90, { altId: 'glute_bridge', cue: 'Langsam zurück, ohne Schwung.', backNote: 'Hüfte bleibt auf dem Polster.' }),
  // Drücken
  w('bench_press_db', 'Bankdrücken mit Kurzhanteln', 1, 120, { perHand: true, altId: 'pushup', cue: 'Schulterblätter zusammen, Ellbogen etwa 45 Grad.', backNote: 'Füße auf dem Boden oder auf der Bank, kein Hohlkreuz.' }),
  w('chest_press', 'Brustpresse', 2.5, 120, { altId: 'pushup', cue: 'Griffe auf Brusthöhe, Schultern tief.', backNote: 'Rücken am Polster.' }),
  r('pushup', 'Liegestütz', 90, { altId: 'chest_press', harderId: 'bench_press_db', cue: 'Körper bleibt eine Linie. Zu schwer: Hände erhöht.', backNote: 'Bauch fest, Hüfte nicht durchhängen lassen.' }),
  w('shoulder_press_seated', 'Schulterdrücken sitzend mit Lehne', 1, 90, { perHand: true, altId: 'pushup', cue: 'Lehne steil stellen, Hanteln vor dem Kopf nach oben.', backNote: 'Rücken bleibt an der Lehne. Nie im Stehen.' }),
  // Ziehen
  w('row_chest_supported', 'Rudern mit Bruststütze', 2.5, 120, { altId: 'lat_pulldown', cue: 'Brust am Polster, Ellbogen nach hinten ziehen.', backNote: 'Brust bleibt am Polster, kein Schwung.' }),
  w('row_one_arm', 'Rudern einarmig, abgestützt', 1, 90, { perSide: true, perHand: true, altId: 'bird_dog', cue: 'Knie und Hand auf der Bank, Hantel zur Hüfte ziehen.', backNote: 'Rücken gerade und abgestützt, nicht verdrehen.' }),
  w('lat_pulldown', 'Latzug', 2.5, 120, { altId: 'row_chest_supported', cue: 'Stange zur oberen Brust, Schultern tief.', backNote: 'Nicht weit nach hinten lehnen.' }),
  // Rumpf
  r('dead_bug', 'Dead Bug', 60, { perSide: true, altId: 'bird_dog', cue: 'Gegenüberliegenden Arm und Bein langsam strecken.', backNote: 'Unterer Rücken bleibt die ganze Zeit am Boden.' }),
  r('bird_dog', 'Bird Dog', 60, { perSide: true, altId: 'dead_bug', cue: 'Vierfüßler, Arm und Gegenbein strecken, 3 Sekunden halten.', backNote: 'Becken ruhig, Bein nur bis Hüfthöhe.' }),
  t('curl_up', 'Curl-up nach McGill', 60, { perSide: true, altId: 'dead_bug', cue: 'Ein Bein gestreckt, eins angestellt, Hände unter dem unteren Rücken. Kopf und Schultern nur wenige Zentimeter anheben.', backNote: 'Der untere Rücken bleibt neutral. Kein Sit-up.' }),
  t('side_plank', 'Seitstütz', 60, { perSide: true, altId: 'dead_bug', cue: 'Auf dem Unterarm, Hüfte hoch. Leichter: Knie am Boden.', backNote: 'Körper bleibt eine Linie.' }),
  w('pallof_press', 'Pallof Press am Kabelzug', 2.5, 60, { perSide: true, altId: 'dead_bug', cue: 'Seitlich zum Kabel, Griff vor der Brust gerade nach vorn drücken.', backNote: 'Nicht zum Kabel drehen lassen.' }),
  // Dehnen
  st('cat_cow', 'Katze-Kuh', 'Im Vierfüßler langsam zwischen rund und leicht durchhängend wechseln.'),
  st('child_pose', 'Kindhaltung', 'Gesäß zu den Fersen, Arme nach vorn, ruhig atmen.'),
  st('hip_flexor', 'Hüftbeuger im Halbkniestand', 'Gesäß anspannen, Becken nach vorn schieben. Kein Hohlkreuz.'),
  st('figure_four', 'Gesäß im Liegen', 'Knöchel aufs andere Knie, Oberschenkel heranziehen.'),
  st('hamstring_strap', 'Beinrückseite mit Gurt', 'Auf dem Rücken, Bein mit dem Gurt anheben. Das Knie darf leicht gebeugt sein.'),
  st('butterfly_lying', 'Schmetterling im Liegen', 'Fußsohlen zusammen, Knie locker nach außen fallen lassen.'),
  st('lying_twist', 'Sanfte Drehung im Liegen', 'Knie zur Seite sinken lassen, Schultern bleiben liegen.'),
  st('legs_on_chair', 'Ruhig atmen, Beine auf dem Stuhl', 'Unterschenkel ablegen, lange ausatmen.'),
];

export const catalog = list.map((e) => ({ safeId: null, altId: null, harderId: null, backNote: null, perHand: false, ...e, images: [`${e.id}-1.webp`, `${e.id}-2.webp`] }));
