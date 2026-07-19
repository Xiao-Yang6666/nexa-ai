package com.nexa.infrastructure.token.config;

import org.junit.jupiter.api.Test;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@SpringJUnitConfig(AuthCacheConfigTest.TestConfig.class)
class AuthCacheConfigTest {

    @Configuration
    @Import({AuthCacheConfig.class, FailingEvictService.class})
    static class TestConfig {
        @Bean
        Cache failingCache() {
            Cache cache = mock(Cache.class);
            when(cache.getName()).thenReturn(AuthCacheConfig.API_KEY_AUTH_CACHE);
            doThrow(new IllegalStateException("cache unavailable")).when(cache).evict(any());
            return cache;
        }

        @Bean
        CacheManager cacheManager(Cache failingCache) {
            CacheManager manager = mock(CacheManager.class);
            when(manager.getCache(AuthCacheConfig.API_KEY_AUTH_CACHE)).thenReturn(failingCache);
            when(manager.getCacheNames()).thenReturn(Set.of(AuthCacheConfig.API_KEY_AUTH_CACHE));
            return manager;
        }
    }

    static class FailingEvictService {
        @CacheEvict(cacheNames = AuthCacheConfig.API_KEY_AUTH_CACHE, key = "#root.args[0]")
        void evict(String key) {
            // The cache interceptor performs eviction after this method returns.
        }
    }

    @org.springframework.beans.factory.annotation.Autowired
    private FailingEvictService service;

    @org.springframework.beans.factory.annotation.Autowired
    private Cache failingCache;

    @Test
    void cacheEvictionFailureDoesNotEscapeBusinessCall() {
        assertDoesNotThrow(() -> service.evict("sk-test"));
        verify(failingCache).evict("sk-test");
    }
}
