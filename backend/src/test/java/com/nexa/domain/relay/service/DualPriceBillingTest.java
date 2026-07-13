package com.nexa.domain.relay.service;

import com.nexa.domain.relay.ir.UsageIR;
import com.nexa.domain.relay.vo.BillingResult;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * DualPriceBilling 单元测试（RL-7 第⑥⑦⑨步双价记账：售价/成本/利润）。
 */
class DualPriceBillingTest {

    @Test
    void sellUsesBasePriceAndGroupRatio() {
        // quota_sell = BasePriceRatio(A) × GroupRatio × UserDiscount × tokens
        UsageIR usage = UsageIR.of(500_000, 0);
        BillingResult r = DualPriceBilling.compute(usage,
                BigDecimal.valueOf(2),    // basePriceRatio
                BigDecimal.valueOf(0.8),  // groupRatio (vip 折扣)
                BigDecimal.ONE,           // userDiscount (不打折)
                BigDecimal.ONE,           // accountRatio
                BigDecimal.ONE);          // completionRatio
        // sell = floor(500000 × 2 × 0.8 ÷ 500000) = 1
        assertEquals(1, r.quotaSell());
        // cost = floor(500000 × 2 × 1 ÷ 500000) = 2
        assertEquals(2, r.quotaCost());
        assertEquals(-1, r.quotaProfit());
        assertFalse(r.costMissing());
    }

    @Test
    void userDiscountMultipliesAfterGroupRatio() {
        // 售价三层相乘：base × group × userDiscount；用户折扣在分组折扣之后再乘。
        UsageIR usage = UsageIR.of(5_000_000, 0);
        BillingResult r = DualPriceBilling.compute(usage,
                BigDecimal.valueOf(2),    // basePriceRatio
                BigDecimal.valueOf(0.8),  // groupRatio (vip 档)
                BigDecimal.valueOf(0.5),  // userDiscount (大客户再 5 折)
                BigDecimal.ONE,           // accountRatio
                BigDecimal.ONE);          // completionRatio
        // sell = floor(5m × 2 × 0.8 × 0.5 ÷ 500k) = 8
        assertEquals(8, r.quotaSell());
        // 成本不含用户折扣：floor(5m × 2 ÷ 500k) = 20
        assertEquals(20, r.quotaCost());
    }

    @Test
    void nullUserDiscountFallsBackToOne() {
        // userDiscount=null → 视为 1.0（不打折）
        UsageIR usage = UsageIR.of(500_000, 0);
        BillingResult r = DualPriceBilling.compute(usage,
                BigDecimal.valueOf(2), BigDecimal.ONE, null, BigDecimal.ONE, BigDecimal.ONE);
        assertEquals(2, r.quotaSell());
    }

    @Test
    void costUsesBasePriceAndAccountRatio() {
        // 成本 = BasePriceRatio(A) × AccountRatio × tokens；账号倍率压低成本则盈利。
        UsageIR usage = UsageIR.of(500_000, 0);
        BillingResult r = DualPriceBilling.compute(usage,
                BigDecimal.valueOf(2),    // basePriceRatio
                BigDecimal.ONE,           // groupRatio
                BigDecimal.ONE,           // userDiscount
                BigDecimal.valueOf(0.5),  // accountRatio (成本为售价基准一半)
                BigDecimal.ONE);          // completionRatio
        assertEquals(2, r.quotaSell());
        assertEquals(1, r.quotaCost());
        assertEquals(1, r.quotaProfit());
        assertFalse(r.costMissing());
    }

    @Test
    void lossWhenAccountRatioExceedsGroupDiscount() {
        // 账号倍率高于分组折扣 → quota_profit < 0（亏损告警态）
        UsageIR usage = UsageIR.of(500_000, 0);
        BillingResult r = DualPriceBilling.compute(usage,
                BigDecimal.valueOf(1),   // base
                BigDecimal.valueOf(0.5), // group 折扣压低售价
                BigDecimal.ONE,          // userDiscount
                BigDecimal.valueOf(2),   // 账号成本倍率高
                BigDecimal.ONE);         // completionRatio
        // 售价原始 0.5 quota，非零倍率触发最小计费 1；成本为 2。
        assertEquals(1, r.quotaSell());
        assertEquals(2, r.quotaCost());
        assertEquals(-1, r.quotaProfit());
        assertTrue(r.isLoss());
    }

    @Test
    void completionRatioWeightsOutputTokens() {
        // completion token 更贵：weightedTokens = prompt + completion×ratio
        UsageIR usage = UsageIR.of(250_000, 250_000);
        BillingResult r = DualPriceBilling.compute(usage,
                BigDecimal.ONE, BigDecimal.ONE,
                BigDecimal.ONE,          // userDiscount
                BigDecimal.ONE,          // accountRatio
                BigDecimal.valueOf(3));  // completion 3倍贵
        // weighted = 250k + 250k×3 = 1m → 2 quota
        assertEquals(2, r.quotaSell());
    }

    @Test
    void nonZeroSellUsesMinimumOneButFreeFactorStaysZero() {
        UsageIR usage = UsageIR.of(1, 0);
        BillingResult paid = DualPriceBilling.compute(usage,
                BigDecimal.ONE, BigDecimal.ONE, BigDecimal.ONE, BigDecimal.ONE, BigDecimal.ONE);
        BillingResult free = DualPriceBilling.compute(usage,
                BigDecimal.ZERO, BigDecimal.ONE, BigDecimal.ONE, BigDecimal.ONE, BigDecimal.ONE);
        assertEquals(1, paid.quotaSell());
        assertEquals(0, free.quotaSell());
    }
}
