package com.nexa.application.ops.setup;

import com.nexa.application.ops.port.DatabaseTypeProvider;
import com.nexa.application.ops.port.RootUserProvisioner;
import com.nexa.domain.ops.exception.SystemAlreadyInitializedException;
import com.nexa.domain.ops.option.Option;
import com.nexa.domain.ops.option.OptionRepository;
import com.nexa.domain.ops.setup.SetupMarker;
import com.nexa.domain.ops.setup.SetupRepository;
import com.nexa.domain.ops.setup.SetupStatus;
import com.nexa.domain.ops.setup.SetupSubmission;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 系统初始化应用服务（F-4015 状态查询 / F-4016 初始化提交）。
 *
 * <p>合并自原 {@code GetSetupStatusUseCase} + {@code SubmitSetupUseCase}：二者同属首次部署引导闭环、
 * 共享 {@link SetupRepository}/{@link RootUserProvisioner}，按内聚度归一为单一服务。领域校验由
 * {@link SetupSubmission} 构造期完成（充血），本类只编排并守事务边界（backend-engineer §2.1）。</p>
 */
@Service
public class SetupService {

    /** 引导版本标记（落 setups.version，预留升级识别）。 */
    private static final String BOOTSTRAP_VERSION = "v1";
    /** 自用模式开关 Option 键。 */
    private static final String KEY_SELF_USE_MODE = "SelfUseModeEnabled";
    /** 演示模式开关 Option 键。 */
    private static final String KEY_DEMO_SITE = "DemoSiteEnabled";

    private final SetupRepository setupRepository;
    private final RootUserProvisioner rootUserProvisioner;
    private final DatabaseTypeProvider databaseTypeProvider;
    private final OptionRepository optionRepository;

    // PLACEHOLDER_BODY
    /**
     * @param setupRepository      初始化标记仓储
     * @param rootUserProvisioner  root 用户开通端口（探测 + 创建）
     * @param databaseTypeProvider 数据库类型端口
     * @param optionRepository     选项仓储（写模式开关）
     */
    public SetupService(SetupRepository setupRepository,
                        RootUserProvisioner rootUserProvisioner,
                        DatabaseTypeProvider databaseTypeProvider,
                        OptionRepository optionRepository) {
        this.setupRepository = setupRepository;
        this.rootUserProvisioner = rootUserProvisioner;
        this.databaseTypeProvider = databaseTypeProvider;
        this.optionRepository = optionRepository;
    }

    /**
     * 查询初始化状态（F-4015，探测接口，恒成功）。
     *
     * @return 初始化状态（已初始化=completed；否则补充 root 存在性 + 数据库类型）
     */
    public SetupStatus status() {
        if (setupRepository.isInitialized()) {
            return SetupStatus.completed();
        }
        return SetupStatus.pending(rootUserProvisioner.rootUserExists(), databaseTypeProvider.databaseType());
    }

    /**
     * 提交系统初始化（F-4016，创建 root + 模式开关，幂等）。
     *
     * <p>单事务内完成「幂等占位 → 创建 root → 写模式开关 Option」，任一失败整体回滚，不留半初始化状态。
     * 先占位再建 root，杜绝并发双提交各建一个 root。</p>
     *
     * @param submission 已通过领域校验的初始化提交
     * @throws SystemAlreadyInitializedException 系统已初始化（→409）
     */
    @Transactional
    public void submit(SetupSubmission submission) {
        // ① 原子占位（幂等护栏）：已存在标记即拒绝重复初始化。
        boolean claimed = setupRepository.saveIfAbsent(SetupMarker.create(BOOTSTRAP_VERSION));
        if (!claimed) {
            throw new SystemAlreadyInitializedException();
        }

        // ② 创建 root 用户（Role=root, Quota=100000000）。密码哈希在端口实现内部完成。
        rootUserProvisioner.provisionRootUser(submission.username(), submission.rawPassword());

        // ③ 写模式开关 Option（覆盖式幂等）。
        optionRepository.save(Option.of(KEY_SELF_USE_MODE, Boolean.toString(submission.selfUseModeEnabled())));
        optionRepository.save(Option.of(KEY_DEMO_SITE, Boolean.toString(submission.demoSiteEnabled())));
    }

}
