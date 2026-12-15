// Per-renderer frame pacing; no additional animation loop or global listeners.
interface ResolutionRenderer {
  getPixelRatio(): number;
  setPixelRatio(value: number): void;
}
interface Sample {
  base: number; level: number; last: number; start: number;
  frames: number; slow: number; fast: number; changed: number;
}
const samples = new WeakMap<ResolutionRenderer, Sample>();
const scales = [1, 0.8, 0.6];
export function adaptResolution(renderer: ResolutionRenderer): number {
  const now = performance.now();
  let s = samples.get(renderer);
  if (!s) {
    s = { base: renderer.getPixelRatio(), level: 0, last: now, start: now,
      frames: 0, slow: 0, fast: 0, changed: now };
    samples.set(renderer, s);
    return s.base;
  }
  const gap = now - s.last;
  s.last = now;
  if (document.hidden || gap > 250) {
    s.start = now; s.frames = 0; s.slow = 0; s.fast = 0;
    return renderer.getPixelRatio();
  }
  s.frames++;
  const elapsed = now - s.start;
  if (elapsed >= 1500) {
    const fps = s.frames * 1000 / elapsed;
    s.slow = fps < 42 ? s.slow + 1 : 0;
    s.fast = fps > 55 ? s.fast + 1 : 0;
    let next = s.level;
    if (now - s.changed >= 4500) {
      if (s.slow >= 2) next = Math.min(2, s.level + 1);
      else if (s.fast >= 4) next = Math.max(0, s.level - 1);
    }
    if (next !== s.level) {
      renderer.setPixelRatio(Math.min(s.base, Math.max(0.6, s.base * scales[next])));
      s.level = next; s.changed = now; s.slow = 0; s.fast = 0;
    }
    s.start = now; s.frames = 0;
  }
  return renderer.getPixelRatio();
}
