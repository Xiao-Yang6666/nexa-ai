package com.nexa.infrastructure.playground.relay;

import com.nexa.application.playground.port.PlaygroundRelayPort;
import com.nexa.application.relay.result.RelayAuthContext;
import com.nexa.application.relay.result.RelayForwardResult;
import com.nexa.domain.playground.vo.PlaygroundResult;
import com.nexa.domain.playground.vo.TempTokenContext;
import com.nexa.application.relay.RelayForwardUseCase;
import org.springframework.stereotype.Component;

import java.io.OutputStream;

/**
 * Playground 中继端口的 relay BC 桥接实现（基础设施层，F-4038）。
 *
 * <p>实现 {@link PlaygroundRelayPort}，把 Playground 的「以临时令牌走 relay」请求桥接到 relay BC 的
 * {@code RelayForwardUseCase}：以 {@code playground-<group>} 上下文做两层模型映射（C→A→B），随后交 relay
 * 完成转发/计费/落 Log。</p>
 *
 * <p>非流式请求委派 {@code RelayForwardUseCase.forward}；流式请求把 Servlet 输出流直接委派给
 * {@code forwardStream}。两条路径共用真实选渠、协议转换、重试、计费与日志链路。</p>
 *
 * <p>跨 context 依赖方向：infra 依赖 relay BC 的 application 用例（向内依赖具体实现属 infra 职责，
 * 不污染 Playground domain/application，backend-engineer §2.1）。</p>
 */
@Component
public class RelayBridgePlaygroundAdapter implements PlaygroundRelayPort {

    private static final String CHAT_COMPLETIONS_PATH = "/v1/chat/completions";

    private final RelayForwardUseCase relayForwardUseCase;

    /**
     * @param relayForwardUseCase relay 中继转发用例（relay BC 应用层）
     */
    public RelayBridgePlaygroundAdapter(RelayForwardUseCase relayForwardUseCase) {
        this.relayForwardUseCase = relayForwardUseCase;
    }

    /**
     * {@inheritDoc}
     *
     * <p>以临时令牌上下文交给真实 relay 链路转发。</p>
     */
    @Override
    public PlaygroundResult forwardChatCompletion(TempTokenContext context,
                                                  String username,
                                                  byte[] rawBody) {
        RelayForwardResult result = relayForwardUseCase.forward(
                CHAT_COMPLETIONS_PATH, rawBody, toRelayAuthContext(context, username));
        return PlaygroundResult.json(result.statusCode(), result.body());
    }

    @Override
    public void forwardChatCompletionStream(TempTokenContext context,
                                            String username,
                                            byte[] rawBody,
                                            OutputStream sink) {
        relayForwardUseCase.forwardStream(
                CHAT_COMPLETIONS_PATH, rawBody, toRelayAuthContext(context, username), sink);
    }

    private RelayAuthContext toRelayAuthContext(TempTokenContext context, String username) {
        return new RelayAuthContext(
                context.userId(), username, context.group(), null, context.tokenName());
    }
}
