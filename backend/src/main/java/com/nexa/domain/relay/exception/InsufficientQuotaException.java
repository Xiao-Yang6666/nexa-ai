package com.nexa.domain.relay.exception;

import com.nexa.domain.kernel.HttpAwareDomainException;

/**
 * 用户可用额度已耗尽，Relay 在调用上游前拒绝请求。
 *
 * <p>当前结算仍按响应后的真实 usage 计费，不做并发下的估算预扣；本异常只提供最小可靠的
 * 零余额闸门，避免已经没有额度的用户继续创建新的上游消费。</p>
 */
public class InsufficientQuotaException extends HttpAwareDomainException {

    public InsufficientQuotaException() {
        super("INSUFFICIENT_QUOTA", 403,
                "insufficient quota: recharge before making another request");
    }
}
