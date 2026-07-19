package com.nexa.infrastructure.billing.payment;

import com.nexa.application.billing.port.PaymentGateway;
import com.nexa.domain.billing.exception.PaymentUnavailableException;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * 支付渠道端口 {@link PaymentGateway} 的基线实现（基础设施层，prd-billing BL-1）。
 *
 * <p>本切片提供<b>闭锁基线</b>的支付渠道适配：未接入真实支付渠道时拒绝创建支付会话，
 * 并拒绝所有回调。真实渠道（epay/stripe/creem/...）接入时<b>替换本实现</b>即可——端口契约
 * {@link PaymentGateway} 不变，用例 {@code CreateTopUpOrderUseCase} 与领域零改动
 * （backend-engineer §2.3 依赖倒置，渠道可演进而不动内层）。</p>
 *
 * <p>命名带 {@code Baseline} 明示其为占位基线，避免误以为已接入真实支付；替换实现时移除本类或调低
 * Bean 优先级即可。</p>
 *
 * <p>可见性：本类不构造任何含成本/利润/上游模型的面向客户读路径，仅做渠道交互适配。</p>
 */
@Component
public class BaselinePaymentGatewayAdapter implements PaymentGateway {

    /** {@inheritDoc} */
    @Override
    public PaymentSession createSession(String tradeNo, String provider, Map<String, Object> params) {
        throw new PaymentUnavailableException();
    }

    /** {@inheritDoc} */
    @Override
    public boolean verifyCallback(String provider, Map<String, Object> payload) {
        return false;
    }
}
