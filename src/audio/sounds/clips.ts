/** The recordings, by the names of their files in public/sfx. Whatever has not arrived yet is simply not heard. */
const CLIPS = [
  "fling", "stick", "shot", "splat", "snap", "struck", "hiss", "hit", "shriek", "death", "pop", "bite", "slow", "wings", "strain", "ratchet"
] as const;
export type Clip = (typeof CLIPS)[number];

/** Fetches and unpacks them all, handing each over as it is ready. */
export function loadClips(ctx: AudioContext, onLoad: (name: Clip, sound: AudioBuffer) => void): void {
  for (const name of CLIPS) {
    void fetch(`${import.meta.env.BASE_URL}sfx/${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => ctx.decodeAudioData(data))
      .then((sound) => onLoad(name, sound))
      .catch(() => undefined);
  }
}
