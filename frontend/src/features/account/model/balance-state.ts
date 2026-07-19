export interface BalanceUserState {
  id: number;
  name: string;
  balanceUsd: number;
}

export function updateBalanceUser(
  user: BalanceUserState | null,
  balanceUsd: number,
): BalanceUserState | null {
  if (!user || !Number.isFinite(balanceUsd)) return user;
  return { ...user, balanceUsd };
}
