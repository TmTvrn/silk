/** Everything is tuned to D minor. Semitones from D3. */
export const hz = (semi: number): number => 146.832 * Math.pow(2, semi / 12);
