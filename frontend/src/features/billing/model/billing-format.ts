export function formatUsd(value: number, decimals = 2): string {
  const normalized = Number(Math.abs(value).toFixed(decimals)) === 0 ? 0 : value;
  return `$${normalized.toFixed(decimals)}`;
}
