// Points are multiples of 50. Adapt only after a clear, never mid-round.
export const SCORE_CONFIG = Object.freeze({
  first: 2000,
  step: 1000,
  through: 10,
  ceiling: 12500,
  bonuses: Object.freeze([
    Object.freeze({margin: 1500, step: 300}),
    Object.freeze({margin: 500, step: 150}),
    Object.freeze({margin: 0, step: 50})
  ])
});

// Use the gentlest progression for pre-adaptive saves without a saved target.
export function targetBounds(level) {
  const {first, step, through, ceiling, bonuses} = SCORE_CONFIG;
  const base = first + (Math.min(level, through) - 1) * step;
  const extra = Math.max(0, level - through);
  return [Math.min(ceiling, base + extra * bonuses.at(-1).step),
          Math.min(ceiling, base + extra * bonuses[0].step)];
}

export function scoreTarget(level, saved) {
  const [low, high] = targetBounds(level);
  return Number.isInteger(saved) && saved % 50 === 0 && saved >= low && saved <= high ? saved : low;
}

export function nextTarget(level, target, score) {
  if (score < target) return target;
  if (level < SCORE_CONFIG.through) return scoreTarget(level + 1);
  const bonus = SCORE_CONFIG.bonuses.find(b => score - target >= b.margin);
  return Math.min(SCORE_CONFIG.ceiling, target + bonus.step);
}
