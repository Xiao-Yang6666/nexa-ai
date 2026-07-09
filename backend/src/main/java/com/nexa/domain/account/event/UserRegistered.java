package com.nexa.domain.account.event;

import com.nexa.domain.kernel.DomainEvent;

import java.time.Instant;

/**
 * 领域事件：用户已注册（UserRegistered）。
 *
 * <p>当 {@link com.nexa.domain.account.model.User} 聚合根成功完成注册不变量校验、
 * 生成新用户后发布。用于解耦注册的副作用（PRD AC-1 R13：发放初始额度后续动作、
 * 邀请人 aff_count++/aff_quota 归因 F-1042/F-1043、欢迎通知等）。</p>
 *
 * <p>不可变记录（record），实现 {@link DomainEvent} 标记接口——纯领域对象，零框架依赖。</p>
 *
 * @param userId     新注册用户 ID（注册时聚合根尚未持久化则为 {@code null}，落库后由聚合根
 *                   {@code assignId} 同步刷新本事件，应用层 {@code pull} 出时已带 id）
 * @param username   用户名
 * @param inviterId  邀请人 ID（无有效 aff_code 时为 0，对齐 PRD AC-1 R12）
 * @param occurredAt 事件发生时刻
 */
public record UserRegistered(
        Long userId,
        String username,
        long inviterId,
        Instant occurredAt) implements DomainEvent {

    /**
     * 创建一个发生在当前时刻的注册事件。
     *
     * @param userId    新用户 ID（可为 null）
     * @param username  用户名
     * @param inviterId 邀请人 ID（无则 0）
     * @return 注册领域事件
     */
    public static UserRegistered now(Long userId, String username, long inviterId) {
        return new UserRegistered(userId, username, inviterId, Instant.now());
    }

    /**
     * 基于本事件复制一个回填了用户 id 的新事件（其余字段保持，发生时刻不变）。
     *
     * <p>供聚合根在 {@code assignId} 拿到数据库主键后刷新待发事件——保留原 {@code occurredAt}
     * 语义（事件发生在注册行为时，而非落库时）。</p>
     *
     * @param newUserId 数据库生成的用户 id
     * @return 带 id 的注册事件副本
     */
    public UserRegistered withUserId(Long newUserId) {
        return new UserRegistered(newUserId, this.username, this.inviterId, this.occurredAt);
    }
}
