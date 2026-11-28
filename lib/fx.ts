let ac: AudioContext | null = null;

function beep(f: number, d = 0.12, type: OscillatorType = "sine") {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ac = ac || new Ctx();
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.value = 0.08;
    o.connect(g);
    g.connect(ac.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d);
    o.stop(ac.currentTime + d);
  } catch {
    /* ไม่รองรับเสียง */
  }
}

export const sfx = {
  ok(on: boolean) {
    if (!on) return;
    beep(660);
    setTimeout(() => beep(880, 0.18), 90);
  },
  no(on: boolean) {
    if (!on) return;
    beep(220, 0.3, "sawtooth");
  },
  win(on: boolean) {
    if (!on) return;
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.2), i * 110));
  },
};

export function burstEmoji(emojis: string[]) {
  for (let i = 0; i < 14; i++) {
    const el = document.createElement("span");
    el.className = "fixed z-[9] animate-fly pointer-events-none text-[28px]";
    el.textContent = emojis[i % emojis.length];
    el.style.left = 15 + Math.random() * 70 + "vw";
    el.style.top = "55vh";
    el.style.setProperty("--x", Math.random() * 160 - 80 + "px");
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }
}

export function shuffle<T>(items: T[]): T[] {
  const r = items.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
