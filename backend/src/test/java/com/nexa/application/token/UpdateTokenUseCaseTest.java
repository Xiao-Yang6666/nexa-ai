package com.nexa.application.token;

import com.nexa.application.token.command.UpdateTokenCommand;
import com.nexa.application.token.port.TokenGroupValidationPort;
import com.nexa.domain.token.exception.InvalidTokenParameterException;
import com.nexa.domain.token.model.Token;
import com.nexa.domain.token.repository.TokenRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.junit.jupiter.api.Assertions.assertSame;

@DisplayName("UpdateTokenUseCase")
class UpdateTokenUseCaseTest {

    @Test
    @DisplayName("status_only 使用定向更新以保留并发计量")
    void statusOnlyUsesTargetedRepositoryUpdate() {
        TokenRepository repository = mock(TokenRepository.class);
        TokenGroupValidationPort groupValidation = mock(TokenGroupValidationPort.class);
        UpdateTokenUseCase useCase = new UpdateTokenUseCase(repository, groupValidation);
        Token token = Token.create(9L, "original", 100L, false,
                null, false, null, null, "default", false);
        token.assignId(5L);
        UpdateTokenCommand command = new UpdateTokenCommand(
                9L, 5L, true, 2, null, null, null,
                null, null, null, null, null, null, null);

        when(repository.findById(5L)).thenReturn(Optional.of(token));
        when(repository.updateStatus(token)).thenReturn(token);

        assertSame(token, useCase.update(command));
        verify(repository).updateStatus(token);
        verify(repository, never()).save(token);
        verify(repository).evictAuthCache(token.key());
    }

    @Test
    @DisplayName("覆盖式更新拒绝不存在或无权限的价格组")
    void rejectsInvalidOrUnauthorizedGroup() {
        TokenRepository repository = mock(TokenRepository.class);
        TokenGroupValidationPort groupValidation = mock(TokenGroupValidationPort.class);
        UpdateTokenUseCase useCase = new UpdateTokenUseCase(repository, groupValidation);
        Token token = Token.create(9L, "original", 100L, false,
                null, false, null, null, "basic", false);
        token.assignId(5L);
        UpdateTokenCommand command = new UpdateTokenCommand(
                9L, 5L, false, null, "updated", 100L, false,
                null, false, null, null, "unknown", false, null);

        when(repository.findById(5L)).thenReturn(Optional.of(token));
        when(groupValidation.canBind(9L, "unknown")).thenReturn(false);

        assertThrows(InvalidTokenParameterException.class, () -> useCase.update(command));
        verify(repository, never()).save(token);
        verify(repository, never()).evictAuthCache(token.key());
    }
}
