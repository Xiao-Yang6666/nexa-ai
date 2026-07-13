package com.nexa.application.modelgroup;

import com.nexa.application.modelgroup.port.AccountGroupUsagePort;
import com.nexa.domain.modelgroup.exception.ModelGroupInUseException;
import com.nexa.domain.modelgroup.model.ModelGroup;
import com.nexa.domain.modelgroup.repository.ModelGroupRepository;
import com.nexa.domain.modelgroup.vo.AccessPolicy;
import com.nexa.domain.modelgroup.vo.ModelGroupStatus;
import com.nexa.domain.modelgroup.vo.ModelNames;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@DisplayName("DeleteModelGroupUseCase")
class DeleteModelGroupUseCaseTest {

    @Test
    @DisplayName("绑定供应账号的价格组不可删除")
    void rejectsGroupBoundToProviderAccounts() {
        ModelGroupRepository repository = mock(ModelGroupRepository.class);
        AccountGroupUsagePort accountUsage = mock(AccountGroupUsagePort.class);
        DeleteModelGroupUseCase useCase = new DeleteModelGroupUseCase(repository, accountUsage);
        ModelGroup group = group(7L, "premium");

        when(repository.findById(7L)).thenReturn(Optional.of(group));
        when(accountUsage.usageOf("premium"))
                .thenReturn(new AccountGroupUsagePort.Usage(2, 1));

        assertThrows(ModelGroupInUseException.class, () -> useCase.delete(7L));
        verify(repository, never()).softDelete(org.mockito.ArgumentMatchers.anyLong(),
                org.mockito.ArgumentMatchers.anyLong());
    }

    private static ModelGroup group(long id, String code) {
        return ModelGroup.builder()
                .id(id)
                .name(code)
                .code(code)
                .basePriceRatio(BigDecimal.ONE)
                .models(ModelNames.of(List.of("gpt-4o")))
                .accessPolicy(AccessPolicy.PUBLIC)
                .status(ModelGroupStatus.ENABLED)
                .createdTime(1L)
                .updatedTime(1L)
                .build();
    }
}
