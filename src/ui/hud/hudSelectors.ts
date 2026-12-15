/** Mirrors WEAVER_AI_TUNING.BERSERK_HP_THRESHOLD (the brain appends "(BERSERK)" below it). */
export const BERSERK_RATIO = 0.5;

export function isWeaverBerserk(hp: number, maxHp: number, state: string): boolean {
  if (hp <= 0 || maxHp <= 0) return false;
  return state.endsWith("(BERSERK)") || hp / maxHp < BERSERK_RATIO;
}
