package com.nexa.domain.relay.exception;

import com.nexa.domain.kernel.HttpAwareDomainException;

/**
 * 无可用账号异常（RL-1 §4 / RL-7 第④步「无可用账号→上抛错误」，503）。
 *
 * <p>选账号（按平台名 A 查可服务该模型的可调度账号）无候选时抛出，由
 * {@code RelayForwardUseCase} 在 relay 转发主链中直接抛。
 * 对齐 prd-relay RL-1 分支表「无可用态」。message 不含上游凭证/账号敏感信息，安全返客户。</p>
 */
public class NoAvailableChannelException extends HttpAwareDomainException {

    public NoAvailableChannelException(String message) {
        super("NO_AVAILABLE_CHANNEL", 503, message);
    }
}
