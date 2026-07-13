package com.nexa.domain.relay.vo;

/**
 * 渠道类型码 → 目标协议格式映射（RL-6 头尾决策的「尾」侧协议判定）。
 *
 * <p>领域规则来源：prd-relay RL-6（inFmt vs targetProto 头尾对比）+ new-api ChannelType 常量。
 * 渠道 {@code type} 是开放整数枚举，本系统只需识别「该渠道上游说哪种协议」以决定是否走 IR 转换：
 * <ul>
 *   <li>Anthropic 原生类（type=14）→ {@link ProtocolFormat#CLAUDE}；</li>
 *   <li>其余（OpenAI 兼容口径，type=1/3/8/...）→ {@link ProtocolFormat#OPENAI}（默认，保持现网直通行为）。</li>
 * </ul>
 * 默认归到 OPENAI 是安全选择：绝大多数上游走 OpenAI 兼容协议，未识别类型回落 OpenAI 不阻断
 * （与 {@code RelayInfo.computePassthrough} 配合：inFmt==OPENAI 时直通）。新增协议类（Gemini 等）
 * 待对应 ProtocolAdapter 落地后在此扩展映射。</p>
 */
public final class ChannelProtocolMapping {

    /** Anthropic 原生渠道 type 码（new-api ChannelTypeAnthropic=14）。 */
    public static final int ANTHROPIC = 14;

    private ChannelProtocolMapping() {
    }

    /**
     * 按渠道 type 码判定目标上游协议。
     *
     * @param channelType 渠道 type 整数码
     * @return 目标协议（未识别回落 {@link ProtocolFormat#OPENAI}）
     */
    public static ProtocolFormat protocolOf(int channelType) {
        if (channelType == ANTHROPIC) {
            return ProtocolFormat.CLAUDE;
        }
        return ProtocolFormat.OPENAI;
    }

    /**
     * 按账号 platform 字符串判定目标上游协议（账号路由用）。
     *
     * @param platform 供应商平台（如 anthropic/openai/azure/cohere/google）
     * @return 目标协议（未识别回落 {@link ProtocolFormat#OPENAI}）
     */
    public static ProtocolFormat protocolOfPlatform(String platform) {
        if (platform == null) {
            return ProtocolFormat.OPENAI;
        }
        String p = platform.toLowerCase();
        if (p.contains("anthropic") || p.contains("claude")) {
            return ProtocolFormat.CLAUDE;
        }
        return ProtocolFormat.OPENAI;
    }

    /**
     * 结合入站端点判定目标协议。OpenAI 兼容账号对 Responses、Embeddings 等 OpenAI 原生专用端点
     * 应保持入站格式和路径，只有 Claude 入站才需要转换为 Chat Completions。
     */
    public static ProtocolFormat protocolOfPlatform(String platform, ProtocolFormat inbound) {
        ProtocolFormat platformProtocol = protocolOfPlatform(platform);
        if (platformProtocol == ProtocolFormat.OPENAI && isOpenAiFamily(inbound)) {
            return inbound;
        }
        return platformProtocol;
    }

    private static boolean isOpenAiFamily(ProtocolFormat format) {
        return format == ProtocolFormat.OPENAI
                || format == ProtocolFormat.OPENAI_RESPONSES
                || format == ProtocolFormat.OPENAI_RESPONSES_COMPACTION
                || format == ProtocolFormat.OPENAI_REALTIME
                || format == ProtocolFormat.EMBEDDING;
    }
}
