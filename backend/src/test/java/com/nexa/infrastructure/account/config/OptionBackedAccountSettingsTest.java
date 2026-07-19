package com.nexa.infrastructure.account.config;

import com.nexa.domain.ops.option.Option;
import com.nexa.domain.ops.option.OptionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class OptionBackedAccountSettingsTest {

    private OptionRepository options;
    private ConfigAccountSettings defaults;
    private OptionBackedAccountSettings settings;

    @BeforeEach
    void setUp() {
        options = mock(OptionRepository.class);
        defaults = new ConfigAccountSettings();
        defaults.setRegisterEnabled(true);
        defaults.setEmailVerificationEnabled(false);
        defaults.setQuotaForNewUser(25L);
        settings = new OptionBackedAccountSettings(options, defaults);
    }

    @Test
    void persistedOptionsOverrideConfigurationDefaultsImmediately() {
        when(options.findByKey(OptionBackedAccountSettings.REGISTER_ENABLED))
                .thenReturn(Optional.of(Option.of(OptionBackedAccountSettings.REGISTER_ENABLED, "false")));
        when(options.findByKey(OptionBackedAccountSettings.EMAIL_VERIFICATION_ENABLED))
                .thenReturn(Optional.of(Option.of(OptionBackedAccountSettings.EMAIL_VERIFICATION_ENABLED, "true")));
        when(options.findByKey(OptionBackedAccountSettings.QUOTA_FOR_NEW_USER))
                .thenReturn(Optional.of(Option.of(OptionBackedAccountSettings.QUOTA_FOR_NEW_USER, "500000")));

        assertFalse(settings.isRegisterEnabled());
        assertTrue(settings.isEmailVerificationEnabled());
        assertEquals(500000L, settings.quotaForNewUser());
    }

    @Test
    void missingOrInvalidLegacyOptionsFallBackToConfiguration() {
        when(options.findByKey(OptionBackedAccountSettings.REGISTER_ENABLED)).thenReturn(Optional.empty());
        when(options.findByKey(OptionBackedAccountSettings.EMAIL_VERIFICATION_ENABLED))
                .thenReturn(Optional.of(Option.of(OptionBackedAccountSettings.EMAIL_VERIFICATION_ENABLED, "invalid")));
        when(options.findByKey(OptionBackedAccountSettings.QUOTA_FOR_NEW_USER))
                .thenReturn(Optional.of(Option.of(OptionBackedAccountSettings.QUOTA_FOR_NEW_USER, "-1")));

        assertTrue(settings.isRegisterEnabled());
        assertFalse(settings.isEmailVerificationEnabled());
        assertEquals(25L, settings.quotaForNewUser());
    }
}
