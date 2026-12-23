/** How good a player the bot is being, from a first-timer to an expert. */
export interface BotSkill {
  /** Seconds late it sees the world, and how likely it is to misread a tell. */
  delay: number;
  slip: number;
  /** Waits with a full line for a tell to counter, instead of firing at once. */
  patience: number;
  /** Fires as soon as the line is this stretched. */
  greed: number;
  /** Seconds between wriggles. */
  tap: number;
  /** How far into a bite it dares to go, as a fraction of the time before her claws. */
  bite: number;
  /** How well it judges whether the line is clear, in units of width it keeps from a beam. */
  berth: number;
}

export const BOT_SKILLS = {
  masher: { delay: 0.38, slip: 0.75, patience: 0, greed: 0.5, tap: 0.24, bite: 1.1, berth: -1.2 },
  novice: { delay: 0.33, slip: 0.38, patience: 0, greed: 0.62, tap: 0.2, bite: 0.5, berth: 0 },
  learning: { delay: 0.28, slip: 0.2, patience: 0.25, greed: 0.84, tap: 0.16, bite: 0.62, berth: 0.5 },
  good: { delay: 0.22, slip: 0.08, patience: 0.6, greed: 0.88, tap: 0.13, bite: 0.72, berth: 0.8 },
  expert: { delay: 0.17, slip: 0.02, patience: 0.9, greed: 0.88, tap: 0.11, bite: 0.8, berth: 1 }
} as const satisfies Record<string, BotSkill>;
