package com.nexa.infrastructure.account.config;

import com.nexa.application.account.port.AccountSettings;
import com.nexa.domain.ops.option.OptionRepository;
import org.springframework.stereotype.Component;

/**
 * Runtime account settings backed by the persisted options table.
 * Configuration properties remain the fallback when an option has not been written yet.
 */
@Component
public class OptionBackedAccountSettings implements AccountSettings {

    static final String REGISTER_ENABLED = "RegisterEnabled";
    static final String EMAIL_VERIFICATION_ENABLED = "EmailVerificationEnabled";
    static final String QUOTA_FOR_NEW_USER = "QuotaForNewUser";

    private final OptionRepository optionRepository;
    private final ConfigAccountSettings defaults;

    public OptionBackedAccountSettings(OptionRepository optionRepository,
                                       ConfigAccountSettings defaults) {
        this.optionRepository = optionRepository;
        this.defaults = defaults;
    }

    @Override
    public boolean isRegisterEnabled() {
        return booleanOption(REGISTER_ENABLED, defaults.isRegisterEnabled());
    }

    @Override
    public boolean isEmailVerificationEnabled() {
        return booleanOption(EMAIL_VERIFICATION_ENABLED, defaults.isEmailVerificationEnabled());
    }

    @Override
    public long quotaForNewUser() {
        return optionRepository.findByKey(QUOTA_FOR_NEW_USER)
                .map(option -> parseQuota(option.value(), defaults.quotaForNewUser()))
                .orElseGet(defaults::quotaForNewUser);
    }

    private boolean booleanOption(String key, boolean fallback) {
        return optionRepository.findByKey(key)
                .map(option -> parseBoolean(option.value(), fallback))
                .orElse(fallback);
    }

    private boolean parseBoolean(String value, boolean fallback) {
        if ("true".equalsIgnoreCase(value) || "1".equals(value)) {
            return true;
        }
        if ("false".equalsIgnoreCase(value) || "0".equals(value)) {
            return false;
        }
        return fallback;
    }

    private long parseQuota(String value, long fallback) {
        try {
            long parsed = Long.parseLong(value == null ? "" : value.trim());
            return parsed >= 0 ? parsed : fallback;
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }
}
