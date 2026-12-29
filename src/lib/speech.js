/** Spracherkennung des Browsers. Fehlt sie, bleibt das Mikrofon der Tastatur. */
export function createSpeech(win) {
  const Recognition = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  let current = null;
  return {
    available: !!Recognition,
    /** onText(ganzer Text bisher), onEnd(Fehlercode oder null) */
    listen(onText, onEnd) {
      const r = (current = new Recognition());
      let open = true;
      const end = (error) => { if (open) { open = false; current = null; onEnd(error); } };
      Object.assign(r, {
        lang: 'de-DE', continuous: true, interimResults: true,
        onresult: (e) => { if (open) onText(Array.from(e.results, (x) => x[0].transcript).join('')); },
        onerror: (e) => end(e.error),
        onend: () => end(null),
      });
      r.start();
    },
    stop() { current?.stop(); },
  };
}
