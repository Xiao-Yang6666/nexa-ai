package com.nexa.domain.kernel;

import java.util.ArrayList;
import java.util.List;

/**
 * 聚合根基类——领域事件收集机制（领域内核构件）。
 *
 * <p>聚合根在充血行为中通过 {@link #registerEvent(DomainEvent)} 登记产生的领域事件，
 * 应用层在事务边界内通过 {@link #pullDomainEvents()} 一次性取出并清空，交由发布端口转投给
 * 进程内订阅者（{@code @TransactionalEventListener}）或消息队列。这样跨 bounded context
 * 的副作用（如注册→邀请返利 F-1042/F-1043）通过事件解耦，发布方不感知订阅方。</p>
 *
 * <p><b>一次性语义</b>：{@link #pullDomainEvents()} 取出即清空，避免重复发布。事件列表为
 * {@code transient}——不参与持久化，仅存活于聚合在内存中的本次生命周期（聚合从仓储重建时不携带
 * 历史事件）。零框架依赖，可纯单测。</p>
 *
 * <p><b>注意</b>：事件登记发生在内存聚合上。若事件需携带数据库生成的 id（如新建聚合），由聚合在
 * {@code assignId} 回填主键时同步刷新待发事件，确保应用层 {@code pull} 出的事件已带 id。</p>
 */
public abstract class AggregateRoot {

    /** 待发布的领域事件（一次性，transient 不入持久化）。 */
    private final transient List<DomainEvent> domainEvents = new ArrayList<>();

    /**
     * 登记一个待发布的领域事件（供子类聚合根在充血行为中调用）。
     *
     * @param event 领域事件
     */
    protected void registerEvent(DomainEvent event) {
        if (event != null) {
            this.domainEvents.add(event);
        }
    }

    /**
     * 取出并清空所有待发布领域事件（应用层在事务边界内取用）。
     *
     * @return 待发布事件的不可变快照（取出后内部清空）
     */
    public List<DomainEvent> pullDomainEvents() {
        List<DomainEvent> snapshot = List.copyOf(this.domainEvents);
        this.domainEvents.clear();
        return snapshot;
    }

    /**
     * 替换某个已登记事件（供子类在 id 回填等场景重建带完整数据的事件）。
     *
     * @param oldEvent 原事件
     * @param newEvent 新事件
     */
    protected void replaceEvent(DomainEvent oldEvent, DomainEvent newEvent) {
        int idx = this.domainEvents.indexOf(oldEvent);
        if (idx >= 0) {
            this.domainEvents.set(idx, newEvent);
        }
    }

    /**
     * 当前已登记的待发布事件（只读视图，供子类在 id 回填时遍历刷新）。
     *
     * @return 事件列表的不可变快照
     */
    protected List<DomainEvent> currentEvents() {
        return List.copyOf(this.domainEvents);
    }
}
