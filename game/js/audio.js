// Tiny WebAudio sound effects. No audio files, so the game stays offline.
// Every call is defensive: if audio is unavailable the game plays silently.

export function createAudio() {
  let ctx = null;
  let enabled = true;

  function beep(freq, dur, gain) {
    if (!enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = ctx || new AC();
      if (ctx.state === "suspended") ctx.resume();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch (err) {
      /* audio unavailable: ignore */
    }
  }

  return {
    beep,
    // Stone-on-stone click; strength is 0..1 from impact speed.
    click(strength) {
      beep(180 + strength * 240, 0.09, 0.05 + strength * 0.12);
    },
    toggle() {
      enabled = !enabled;
      if (enabled) beep(520, 0.08, 0.05);
      return enabled;
    },
    get enabled() {
      return enabled;
    },
  };
}
