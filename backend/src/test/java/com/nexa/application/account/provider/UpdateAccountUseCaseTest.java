package com.nexa.application.account.provider;

import com.nexa.application.account.provider.command.UpdateAccountCommand;
import com.nexa.domain.account.provider.exception.InvalidAccountParameterException;
import com.nexa.domain.account.provider.repository.AccountRepository;
import com.nexa.domain.account.provider.vo.AccountGroupRef;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

class UpdateAccountUseCaseTest {

    @Test
    void rejectsUnknownGroupWithoutSaving() {
        AccountRepository repository = mock(AccountRepository.class);
        UpdateAccountUseCase useCase = new UpdateAccountUseCase(repository, code -> false);

        InvalidAccountParameterException exception = assertThrows(
                InvalidAccountParameterException.class,
                () -> useCase.update(command(List.of(AccountGroupRef.of("missing", 50)))));

        assertEquals("unknown account group: missing", exception.getMessage());
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsDuplicateGroupWithoutSaving() {
        AccountRepository repository = mock(AccountRepository.class);
        UpdateAccountUseCase useCase = new UpdateAccountUseCase(repository, code -> true);
        List<AccountGroupRef> groups = List.of(
                AccountGroupRef.of("default", 10),
                AccountGroupRef.of("default", 20));

        InvalidAccountParameterException exception = assertThrows(
                InvalidAccountParameterException.class,
                () -> useCase.update(command(groups)));

        assertEquals("duplicate account group: default", exception.getMessage());
        verify(repository, never()).save(any());
    }

    private static UpdateAccountCommand command(List<AccountGroupRef> groups) {
        return new UpdateAccountCommand(
                1L,
                "account",
                "openai",
                "api_key",
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                groups);
    }
}
