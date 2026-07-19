package com.nexa.interfaces.api.billing;

import com.nexa.domain.billing.exception.PaymentUnavailableException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class BillingExceptionHandlerTest {

    @Test
    void paymentUnavailableIsTranslatedToServiceUnavailable() {
        var response = new BillingExceptionHandler()
                .handlePaymentUnavailable(new PaymentUnavailableException());

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(false, response.getBody().success());
    }
}
