package com.nexa.infrastructure.http;

import java.net.URI;
import java.util.regex.Pattern;

/**
 * Resolves a configured upstream base URL and a protocol endpoint path.
 *
 * <p>A provider may document its base URL either before the API version
 * ({@code https://host}) or including it ({@code https://host/proxy/v1}).
 * When the endpoint starts with that same version segment, the segment is
 * appended only once. Other path segments are never collapsed, so reverse
 * proxy prefixes remain intact.</p>
 */
public final class UpstreamUrlResolver {

    private static final Pattern API_VERSION_SEGMENT =
            Pattern.compile("v\\d+(?:[A-Za-z][A-Za-z0-9.-]*)?");

    private UpstreamUrlResolver() {
    }

    /**
     * Joins an absolute base URL and a relative endpoint path without
     * duplicating a shared leading API version segment.
     *
     * @param baseUrl configured absolute upstream URL
     * @param endpointPath protocol endpoint, for example {@code /v1/models}
     * @return resolved absolute URL
     */
    public static String resolve(String baseUrl, String endpointPath) {
        String base = requireText(baseUrl, "base URL is required");
        String endpoint = requireText(endpointPath, "endpoint path is required");

        URI baseUri = parse(base, "base URL is invalid");
        URI endpointUri = parse(endpoint, "endpoint path is invalid");
        if (!baseUri.isAbsolute() || baseUri.getRawAuthority() == null) {
            throw new IllegalArgumentException("base URL must be absolute");
        }
        if (baseUri.getRawQuery() != null || baseUri.getRawFragment() != null) {
            throw new IllegalArgumentException("base URL must not contain a query or fragment");
        }
        if (endpointUri.isAbsolute() || endpointUri.getRawAuthority() != null
                || endpointUri.getRawFragment() != null) {
            throw new IllegalArgumentException("endpoint must be a relative path without a fragment");
        }

        String baseRoot = stripTrailingSlashes(base);
        String endpointPathOnly = stripLeadingSlashes(endpointUri.getRawPath());
        String firstEndpointSegment = firstSegment(endpointPathOnly);
        if (API_VERSION_SEGMENT.matcher(firstEndpointSegment).matches()
                && firstEndpointSegment.equals(lastSegment(baseUri.getRawPath()))) {
            endpointPathOnly = removeFirstSegment(endpointPathOnly);
        }

        StringBuilder resolved = new StringBuilder(baseRoot);
        if (!endpointPathOnly.isEmpty()) {
            resolved.append('/').append(endpointPathOnly);
        }
        if (endpointUri.getRawQuery() != null) {
            resolved.append('?').append(endpointUri.getRawQuery());
        }
        return resolved.toString();
    }

    private static String requireText(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(message);
        }
        return value.trim();
    }

    private static URI parse(String value, String message) {
        try {
            return URI.create(value);
        } catch (IllegalArgumentException ignored) {
            throw new IllegalArgumentException(message);
        }
    }

    private static String stripTrailingSlashes(String value) {
        int end = value.length();
        while (end > 0 && value.charAt(end - 1) == '/') {
            end--;
        }
        return value.substring(0, end);
    }

    private static String stripLeadingSlashes(String value) {
        int start = 0;
        while (start < value.length() && value.charAt(start) == '/') {
            start++;
        }
        return value.substring(start);
    }

    private static String firstSegment(String path) {
        int slash = path.indexOf('/');
        return slash < 0 ? path : path.substring(0, slash);
    }

    private static String lastSegment(String path) {
        String withoutTrailingSlashes = stripTrailingSlashes(path == null ? "" : path);
        int slash = withoutTrailingSlashes.lastIndexOf('/');
        return withoutTrailingSlashes.substring(slash + 1);
    }

    private static String removeFirstSegment(String path) {
        int slash = path.indexOf('/');
        return slash < 0 ? "" : stripLeadingSlashes(path.substring(slash));
    }
}
