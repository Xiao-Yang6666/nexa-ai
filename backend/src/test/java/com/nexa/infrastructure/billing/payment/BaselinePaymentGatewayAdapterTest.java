package com.nexa.infrastructure.billing.payment;

import com.nexa.domain.billing.exception.PaymentUnavailableException;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

class BaselinePaymentGatewayAdapterTest {

    private final BaselinePaymentGatewayAdapter adapter = new BaselinePaymentGatewayAdapter();

    @Test
    void createSessionFailsClosedWhenNoProviderIsConfigured() {
        assertThrows(PaymentUnavailableException.class,
                () -> adapter.createSession("TP-test", "placeholder", Map.of("amount", 100L)));
    }

    @Test
    void callbackVerificationNeverTrustsPayloadWithoutARealProvider() {
        assertFalse(adapter.verifyCallback("placeholder", Map.of("trade_no", "TP-test")));
        assertFalse(adapter.verifyCallback("placeholder", Map.of()));
        assertFalse(adapter.verifyCallback(null, null));
    }
}
