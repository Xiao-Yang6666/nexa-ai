package com.nexa.application.account;

import com.nexa.application.account.port.AccountSettings;
import com.nexa.application.account.port.DomainEventPublisher;
import com.nexa.domain.account.event.UserRegistered;
import com.nexa.domain.kernel.DomainEvent;
import com.nexa.domain.account.exception.RegisterDisabledException;
import com.nexa.domain.account.exception.UserAlreadyExistsException;
import com.nexa.domain.account.model.User;
import com.nexa.domain.account.repository.UserRepository;
import com.nexa.domain.account.vo.PasswordHasher;
import com.nexa.domain.account.vo.RawPassword;
import com.nexa.domain.account.vo.Username;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;

import java.util.List;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import com.nexa.application.account.command.RegisterUserCommand;

/**
 * {@link RegisterUserUseCase} 应用层单测（Mockito mock 仓储/端口，不起 Spring/DB）。
 *
 * <p>验证编排逻辑：注册开关闸门、用户名查重、落库、事件发布；业务不变量本身在 domain 已单测，
 * 这里聚焦"用例是否正确编排了协作者"。</p>
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("RegisterUserUseCase 注册编排")
class RegisterUserUseCaseTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordHasher passwordHasher;
    @Mock
    private AccountSettings settings;
    @Mock
    private DomainEventPublisher eventPublisher;

    @InjectMocks
    private RegisterUserUseCase useCase;

    private RegisterUserCommand command;

    @BeforeEach
    void setUp() {
        command = new RegisterUserCommand("alice", "password123", "alice@example.com", null, null);
    }

    @Test
    @DisplayName("注册关闭：抛 RegisterDisabledException，不查重不落库")
    void register_disabled_throwsAndSkipsPersistence() {
        when(settings.isRegisterEnabled()).thenReturn(false);

        assertThrows(RegisterDisabledException.class, () -> useCase.register(command));

        verify(userRepository, never()).existsByUsername(any());
        verify(userRepository, never()).save(any());
        verify(eventPublisher, never()).publish(any());
    }

    @Test
    @DisplayName("用户名已存在：抛 UserAlreadyExistsException，不落库")
    void register_duplicateUsername_throws() {
        when(settings.isRegisterEnabled()).thenReturn(true);
        // 查重命中——查重在构造领域值对象之后、落库之前执行。
        when(userRepository.existsByUsername(Username.of("alice"))).thenReturn(true);

        assertThrows(UserAlreadyExistsException.class, () -> useCase.register(command));

        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("正常注册：查重通过→落库→发布带 id 的注册事件")
    void register_success_savesAndPublishesEvent() {
        when(settings.isRegisterEnabled()).thenReturn(true);
        when(settings.quotaForNewUser()).thenReturn(500L);
        when(passwordHasher.hash(any())).thenReturn("HASHED");
        when(userRepository.existsByUsername(any())).thenReturn(false);

        // 模拟真实 save：在入参聚合上回填 id（同步刷新待发事件），返回独立的重建对象（不含 transient 事件，
        // 等价 UserRepositoryImpl 的 entity.toDomain()）——确保用例从入参而非返回值取事件。
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.assignId(42L);
            User rebuilt = User.register(
                    Username.of("alice"), RawPassword.of("password123"),
                    null, passwordHasher, 500L, 0L);
            rebuilt.assignId(42L);
            rebuilt.pullDomainEvents(); // 清掉重建对象自带的事件，模拟 toDomain 不携带领域事件
            return rebuilt;
        });

        User result = useCase.register(command);

        assertNotNull(result);
        assertEquals(42L, result.id());

        // 发布的注册事件应带回填后的 id（防回归：事件不得因 save 返回重建对象而丢失）。
        ArgumentCaptor<List<? extends DomainEvent>> captor = ArgumentCaptor.forClass(List.class);
        verify(eventPublisher).publishAll(captor.capture());
        List<? extends DomainEvent> published = captor.getValue();
        assertEquals(1, published.size(), "应发布恰好一条注册事件");
        UserRegistered ev = (UserRegistered) published.get(0);
        assertEquals(42L, ev.userId(), "事件须带 db id");
        assertEquals("alice", ev.username());
    }
}
