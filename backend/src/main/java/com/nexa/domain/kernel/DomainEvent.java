package com.nexa.domain.kernel;

/**
 * 领域事件标记接口（领域内核构件）。
 *
 * <p>聚合根在业务行为中产生、随事务提交对外发布的领域事件统一实现本接口，由
 * {@link AggregateRoot} 收集、应用层取出后经发布端口转投。纯领域构件，零框架依赖
 * （backend-engineer §2.3 领域事件解耦跨 bounded context 副作用）。</p>
 *
 * <p>本接口为空标记——不强加 {@code occurredAt()} 等公共字段，各事件按自身语义定义
 * 不可变 record。统一约束仅为"可被聚合根收集与发布端口转投"。</p>
 */
public interface DomainEvent {
}
