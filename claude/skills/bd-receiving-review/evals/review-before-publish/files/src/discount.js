export function applyDiscount(total, percent) {
  if (percent < 0 || percent > 100) throw new RangeError('percent out of range');
  return Math.round(total * (100 - percent)) / 100;
}
