/**
 * features/model/api/model-admin.api — 模型/供应商管理端接口调用（AdminAuth）。
 * 路径/方法/出参逐字对齐 openapi.yaml，不臆造字段。分页参数统一 p + page_size。
 *
 * 覆盖 ModelsAdminPage 三 Tab 所需端点：
 *  - 对外模型 public_models（可用分组由模型组 model_group 反查，见 model 层）
 *  - 模型元数据 models（含 sync/preview、missing）
 *  - 模型厂牌 vendors
 */
import { http } from '@/shared/api';
import type {
  PublicModelAdminView,
  PublicModelCreateRequest,
  PublicModelUpdateRequest,
  ModelMetaAdminView,
  ModelMetaCreateRequest,
  ModelMetaUpdateRequest,
  VendorAdminView,
} from '@/shared/api';

/* ── 对外模型 ─────────────────────────────────────────────────────────── */
export interface PublicModelListResponse {
  items: PublicModelAdminView[];
  total: number;
}

interface PagedResponse<T> {
  items: T[];
  total: number;
}

/**
 * 拉完整分页集合。先取首页获得 total，再并行拉取余页，避免管理视图被固定页大小静默截断。
 */
export async function drainPages<T>(
  loadPage: (page: number, pageSize: number) => Promise<PagedResponse<T>>,
  pageSize = 100,
): Promise<T[]> {
  const first = await loadPage(1, pageSize);
  const pageCount = Math.max(1, Math.ceil((first.total ?? first.items.length) / pageSize));
  if (pageCount === 1) return first.items ?? [];
  const remaining = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) => loadPage(index + 2, pageSize)),
  );
  return [first, ...remaining].flatMap((page) => page.items ?? []);
}
/** GET /api/public_models (F-6001)。enabled=true 时仅返回已上架模型。 */
export function getPublicModels(
  page = 1,
  pageSize = 50,
  enabled?: boolean,
): Promise<PublicModelListResponse> {
  return http.get<PublicModelListResponse>('/api/public_models', {
    query: { p: page, page_size: pageSize, enabled },
  });
}

export function getAllPublicModels(): Promise<PublicModelAdminView[]> {
  return drainPages(getPublicModels);
}

/** 拉取全部已上架公开模型，供价格与供货组候选使用。 */
export function getAllEnabledPublicModels(): Promise<PublicModelAdminView[]> {
  return drainPages((page, pageSize) => getPublicModels(page, pageSize, true));
}

/** POST /api/public_models (F-6001) 创建对外模型。 */
export function createPublicModel(req: PublicModelCreateRequest): Promise<PublicModelAdminView> {
  return http.post<PublicModelAdminView>('/api/public_models', { json: req });
}

/** PUT /api/public_models (F-6001/F-6004) 更新对外模型（A 不可改）。 */
export function updatePublicModel(req: PublicModelUpdateRequest): Promise<PublicModelAdminView> {
  return http.put<PublicModelAdminView>('/api/public_models', { json: req });
}

/** 原子上架/配置模型商品请求：真实模型 ID 同时作为广场唯一标识。 */
export interface PublicModelShelveRequest {
  model_name: string;
  base_price_ratio: number;
  enabled: boolean;
  display_name?: string;
  description?: string;
  group_ids: number[];
}

/** POST /api/public_models/shelve：在单个事务内保存商品并覆盖同步价格与供货组。 */
export function shelvePublicModel(req: PublicModelShelveRequest): Promise<PublicModelAdminView> {
  return http.post<PublicModelAdminView>('/api/public_models/shelve', { json: req });
}

/** DELETE /api/public_models/{id} (F-6001) 删除对外模型。 */
export function deletePublicModel(id: number): Promise<void> {
  return http.delete<void>(`/api/public_models/${id}`);
}

/* ── 模型元数据 ───────────────────────────────────────────────────────── */
export interface ModelMetaListResponse {
  items: ModelMetaAdminView[];
  total: number;
  vendor_counts?: Record<string, number>;
}
/** GET /api/models (F-3013)。含 vendor_counts。 */
export function getModelMetas(page = 1, pageSize = 50): Promise<ModelMetaListResponse> {
  return http.get<ModelMetaListResponse>('/api/models', {
    query: { p: page, page_size: pageSize },
  });
}

export function getAllModelMetas(): Promise<ModelMetaAdminView[]> {
  return drainPages(getModelMetas);
}

/** POST /api/models (F-3015) 创建模型元数据。 */
export function createModelMeta(req: ModelMetaCreateRequest): Promise<ModelMetaAdminView> {
  return http.post<ModelMetaAdminView>('/api/models', { json: req });
}

/** PUT /api/models (F-3016) 更新模型元数据（支持 status_only）。 */
export function updateModelMeta(req: ModelMetaUpdateRequest): Promise<ModelMetaAdminView> {
  return http.put<ModelMetaAdminView>('/api/models', { json: req });
}

/** DELETE /api/models/{id} (F-3017) 删除模型元数据。 */
export function deleteModelMeta(id: number): Promise<void> {
  return http.delete<void>(`/api/models/${id}`);
}

/* ── 供应商元数据 ─────────────────────────────────────────────────────── */
export interface VendorListResponse {
  items: VendorAdminView[];
  total: number;
}
/** GET /api/vendors (F-3018) */
export function getVendors(page = 1, pageSize = 100): Promise<VendorListResponse> {
  return http.get<VendorListResponse>('/api/vendors', {
    query: { p: page, page_size: pageSize },
  });
}

export function getAllVendors(): Promise<VendorAdminView[]> {
  return drainPages(getVendors);
}
