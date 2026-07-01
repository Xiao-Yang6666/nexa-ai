package com.nexa.application.ops.performance;

import com.nexa.application.ops.performance.result.PerformanceStats;
import com.nexa.application.ops.port.CacheStatsProvider;
import com.nexa.application.ops.port.DiskCacheManager;
import com.nexa.application.ops.port.LogFileManager;
import com.nexa.application.ops.port.PerfMetricsQuery;
import com.nexa.application.ops.port.SystemRuntimeProbe;
import com.nexa.domain.ops.exception.InvalidMaintenanceRequestException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

/**
 * 系统性能运维应用服务（F-4019 统计 / F-4020 磁盘缓存清理 / F-4021 GC+重置统计 /
 * F-4022 日志列表 / F-4023 日志清理 / F-4024/4025 指标查询）。
 *
 * <p>合并自原 {@code GetPerformanceStatsUseCase} + {@code CleanDiskCacheUseCase} + {@code ForceGcUseCase}
 * + {@code ResetStatsUseCase} + {@code ListLogsUseCase} + {@code CleanLogsUseCase} + {@code GetPerfMetricsUseCase}：
 * 七者同属性能/运维维护关注点，按内聚度归一为单一服务（依赖多个 ops 端口但语义同族）。薄编排，
 * 校验规则在端口实现/领域（backend-engineer §2.1）。</p>
 */
@Service
public class PerformanceService {

    /** 默认时间窗（小时，API-ENDPOINTS §9.3）。 */
    private static final int DEFAULT_HOURS = 24;

    private final SystemRuntimeProbe systemRuntimeProbe;
    private final CacheStatsProvider cacheStatsProvider;
    private final DiskCacheManager diskCacheManager;
    private final LogFileManager logFileManager;
    private final PerfMetricsQuery perfMetricsQuery;

    // PLACEHOLDER_BODY
    /**
     * @param systemRuntimeProbe 运行时探针（stats 采样 + GC）
     * @param cacheStatsProvider 缓存统计端口（stats 采样 + 重置）
     * @param diskCacheManager   磁盘缓存端口（stats 采样 + 清理）
     * @param logFileManager     日志文件端口（列表 + 清理）
     * @param perfMetricsQuery   性能指标查询端口
     */
    public PerformanceService(SystemRuntimeProbe systemRuntimeProbe,
                              CacheStatsProvider cacheStatsProvider,
                              DiskCacheManager diskCacheManager,
                              LogFileManager logFileManager,
                              PerfMetricsQuery perfMetricsQuery) {
        this.systemRuntimeProbe = systemRuntimeProbe;
        this.cacheStatsProvider = cacheStatsProvider;
        this.diskCacheManager = diskCacheManager;
        this.logFileManager = logFileManager;
        this.perfMetricsQuery = perfMetricsQuery;
    }

    /**
     * 采集当前性能统计快照（F-4019）。
     *
     * @return 聚合性能统计（运行时 + 缓存 + 磁盘缓存，实时不缓存）
     */
    public PerformanceStats stats() {
        return new PerformanceStats(
                systemRuntimeProbe.sampleRuntimeStats(),
                cacheStatsProvider.sample(),
                diskCacheManager.info());
    }

    /**
     * 清理不活跃磁盘缓存（F-4020，按 10 分钟不活跃阈值，保护进行中请求）。
     *
     * @return 清理结果（删除数 + 释放字节）
     */
    public DiskCacheManager.CleanupResult cleanDiskCache() {
        return diskCacheManager.cleanupInactive();
    }

    /** 强制执行一次 GC（F-4021，幂等运维动作）。 */
    public void forceGc() {
        systemRuntimeProbe.forceGarbageCollection();
    }

    /** 重置性能统计计数（F-4021，重置命中/未命中，幂等）。 */
    public void resetStats() {
        cacheStatsProvider.resetStats();
    }

    /**
     * 日志目录是否已配置（F-4022）。
     *
     * @return 已配置返回 {@code true}
     */
    public boolean logsEnabled() {
        return logFileManager.isEnabled();
    }

    /**
     * 列举日志文件（F-4022，按名降序）。
     *
     * @return 日志文件列表
     */
    public List<LogFileManager.LogFileInfo> listLogs() {
        return logFileManager.listLogFiles();
    }

    /**
     * 清理过期日志（F-4023，跳过当前活动日志）。
     *
     * @param mode  清理模式（by_count/by_days）
     * @param value 阈值（≥1）
     * @return 清理结果（删除数 + 释放字节 + 失败文件）
     * @throws InvalidMaintenanceRequestException mode 非法 / value&lt;1 / LogDir 未配置（→400）
     */
    public LogFileManager.CleanupResult cleanLogs(String mode, int value) {
        return logFileManager.cleanup(mode, value);
    }

    /**
     * 各活动分组性能指标汇总（F-4024）。
     *
     * @param hours 时间窗（≤0 归一为默认 24）
     * @return 分组名 → 指标
     */
    public Map<String, PerfMetricsQuery.MetricSummary> metricsSummary(int hours) {
        return perfMetricsQuery.summaryByGroup(normalizeHours(hours));
    }

    /**
     * 单模型各活动分组性能指标（F-4025）。
     *
     * @param model 模型名（必填，空→400）
     * @param group 分组过滤（可空）
     * @param hours 时间窗（≤0 归一为默认 24）
     * @return 分组名 → 指标
     * @throws InvalidMaintenanceRequestException model 为空（→400「model is required」）
     */
    public Map<String, PerfMetricsQuery.MetricSummary> metricsByModel(String model, String group, int hours) {
        if (model == null || model.isBlank()) {
            throw new InvalidMaintenanceRequestException("model is required");
        }
        return perfMetricsQuery.metricsByModel(model.trim(), group, normalizeHours(hours));
    }

    /** 时间窗归一：非正值回退默认 24 小时。 */
    private int normalizeHours(int hours) {
        return hours <= 0 ? DEFAULT_HOURS : hours;
    }

}
