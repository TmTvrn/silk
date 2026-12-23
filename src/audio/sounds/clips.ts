/** The recordings. Whatever has not arrived yet is simply not heard. */
const FILES = {
  fling: "player_fling",
  stick: "stuck-in-web-shot_stick-to-surface",
  shot: "web_shot",
  splat: "web_splat",
  snap: "web_break",
  struck: "web_hit_player",
  hiss: "boss_annoyed",
  hit: "boss_hit",
  shriek: "boss_hit_spider_sounds",
  death: "boss_death",
  pop: "health_bug_rupture",
  bite: "touched_spike",
  slow: "player_death_slowmo",
  wings: "health_bug_fly_1",
  strain: "stage3_tether_stretch",
  ratchet: "tether_ratchet"
} as const;
export type Clip = keyof typeof FILES;

/** Fetches and unpacks them all, handing each over as it is ready. */
export function loadClips(ctx: AudioContext, onLoad: (name: Clip, sound: AudioBuffer) => void): void {
  for (const [name, file] of Object.entries(FILES) as [Clip, string][]) {
    void fetch(`${import.meta.env.BASE_URL}sfx/${file}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => ctx.decodeAudioData(data))
      .then((sound) => onLoad(name, sound))
      .catch(() => undefined);
  }
}
