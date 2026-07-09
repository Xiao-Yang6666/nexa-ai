package com.nexa.application.account.port;

import com.nexa.domain.kernel.DomainEvent;

import java.util.List;

/**
 * 领域事件发布端口（应用层依赖，基础设施层实现）。
 *
 * <p>用例在事务边界内从聚合根取出领域事件（{@link com.nexa.domain.kernel.AggregateRoot#pullDomainEvents()}）
 * 后经本端口发布，由实现转投 Spring {@code ApplicationEventPublisher} / 消息队列。定义为端口以便单测注入
 * 捕获桩。签名以 {@link DomainEvent} 泛化——不绑定具体事件类型，支持多聚合多事件。</p>
 */
public interface DomainEventPublisher {

    /**
     * 发布单个领域事件。
     *
     * @param event 领域事件
     */
    void publish(DomainEvent event);

    /**
     * 批量发布领域事件（聚合根 {@code pullDomainEvents} 结果可直接传入）。
     *
     * @param events 领域事件列表（null/空安全）
     */
    default void publishAll(List<? extends DomainEvent> events) {
        if (events != null) {
            events.forEach(this::publish);
        }
    }
}
