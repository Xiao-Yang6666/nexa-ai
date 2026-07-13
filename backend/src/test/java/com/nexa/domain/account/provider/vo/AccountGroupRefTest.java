package com.nexa.domain.account.provider.vo;

import com.nexa.domain.account.provider.exception.InvalidAccountParameterException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.assertThrows;

class AccountGroupRefTest {

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   "})
    void rejectsMissingGroupCode(String groupCode) {
        assertThrows(InvalidAccountParameterException.class,
                () -> AccountGroupRef.of(groupCode, AccountGroupRef.DEFAULT_PRIORITY));
    }

    @ParameterizedTest
    @ValueSource(strings = {"vip.member", "vip member", "vip/member", "\u4f1a\u5458"})
    void rejectsInvalidGroupCodeFormat(String groupCode) {
        assertThrows(InvalidAccountParameterException.class,
                () -> AccountGroupRef.of(groupCode, AccountGroupRef.DEFAULT_PRIORITY));
    }

    @Test
    void rejectsNegativePriority() {
        assertThrows(InvalidAccountParameterException.class,
                () -> AccountGroupRef.of("default", -1));
    }
}
