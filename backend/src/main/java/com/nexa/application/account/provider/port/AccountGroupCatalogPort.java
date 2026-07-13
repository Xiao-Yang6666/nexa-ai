package com.nexa.application.account.provider.port;

/**
 * 供应账号可供货价格组目录端口。
 *
 * <p>账号域只依赖该端口校验价格组编码是否存在，不直接依赖 modelgroup 限界上下文的仓储实现。</p>
 */
@FunctionalInterface
public interface AccountGroupCatalogPort {

    /**
     * 判断给定价格组编码是否对应一个未删除的价格组。
     *
     * @param groupCode 价格组编码
     * @return 存在返回 {@code true}
     */
    boolean exists(String groupCode);
}
