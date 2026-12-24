/** 0〜11 の目盛りに対応する焼き色。 */
export const heat = (level: number): string =>
  `var(--heat-${Math.min(11, Math.max(0, Math.round(level)))})`;
