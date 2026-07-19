package com.nexa.domain.billing.exception;

import com.nexa.domain.kernel.DomainException;

/**
 * 在线支付基础设施尚未配置。
 *
 * <p>这是一个显式的业务能力状态，而不是可降级为占位收银台的技术异常。接口层将其翻译为
 * 可读错误，调用方不会得到伪造的支付地址，也不能通过基线适配器伪造支付回调。</p>
 */
public class PaymentUnavailableException extends DomainException {

    public PaymentUnavailableException() {
        super("PAYMENT_UNAVAILABLE", "在线充值暂未开放，请联系管理员处理余额");
    }
}
