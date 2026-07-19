export type TokenExpiryOption = 'never' | '30d' | '90d';

const DAY_SECONDS = 86_400;

export function resolveTokenExpiry(
  option: TokenExpiryOption,
  nowSeconds = Math.floor(Date.now() / 1000),
): number {
  if (option === 'never') return -1;
  return nowSeconds + (option === '30d' ? 30 : 90) * DAY_SECONDS;
}

export function neutralExampleModel(models: string[] | undefined): string {
  return models?.find((model) => model.trim())?.trim() || 'your-model-name';
}
