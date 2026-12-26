export const CURRENCY = 'PKR';

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function sumMoney(values: number[]): number {
  const total = values.reduce((sum, v) => sum + Math.round((Number(v) || 0) * 100), 0);
  return total / 100;
}

export function multiplyMoney(amount: number, qty: number): number {
  return roundMoney((Number(amount) || 0) * (Number(qty) || 0));
}

export function percent(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return 0;
  return roundMoney((numerator / denominator) * 100);
}

export function formatPKR(value: number): string {
  return `Rs.${roundMoney(value).toFixed(2)}`;
}
