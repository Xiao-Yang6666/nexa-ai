/** 模型组候选所需的最小公开模型结构。 */
export interface PublicModelCandidate {
  public_name?: string | null;
  enabled?: boolean | null;
}

/**
 * 只保留已上架且名称有效的模型，去重后稳定排序。服务端已过滤 enabled，此处作为契约防线。
 */
export function selectEnabledPublicModelNames(
  models: readonly PublicModelCandidate[],
): string[] {
  const names = new Set<string>();
  for (const model of models) {
    const name = model.public_name?.trim();
    if (model.enabled === true && name) names.add(name);
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b));
}
