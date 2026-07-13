package com.nexa.domain.account.provider.vo;

import com.nexa.domain.account.provider.exception.InvalidAccountParameterException;

/** 供应账号管理列表的服务端过滤条件。 */
public record AccountListFilter(
        String platform,
        String status,
        String group,
        String search) {

    public AccountListFilter {
        platform = normalize(platform);
        status = normalize(status);
        group = normalize(group);
        search = normalize(search);
        if (status != null
                && !status.equals("active")
                && !status.equals("disabled")
                && !status.equals("rate_limited")) {
            throw new InvalidAccountParameterException("unknown account status: " + status);
        }
        if (group != null) {
            group = group.toLowerCase();
        }
    }

    public static AccountListFilter of(String platform, String status, String group, String search) {
        return new AccountListFilter(platform, status, group, search);
    }

    public static AccountListFilter byPlatform(String platform) {
        return new AccountListFilter(platform, null, null, null);
    }

    private static String normalize(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
