package com.nexa.application.modelgroup.port;

/** modelgroup 上下文查询供应账号绑定情况的防腐端口。 */
@FunctionalInterface
public interface AccountGroupUsagePort {

    /**
     * 查询价格组当前绑定的供应账号数量。
     *
     * @param groupCode 价格组编码
     * @return 账号使用统计
     */
    Usage usageOf(String groupCode);

    /** @param totalAccountCount 全部绑定账号数 @param activeAccountCount 其中启用账号数 */
    record Usage(long totalAccountCount, long activeAccountCount) {
        public static final Usage EMPTY = new Usage(0, 0);
    }
}
