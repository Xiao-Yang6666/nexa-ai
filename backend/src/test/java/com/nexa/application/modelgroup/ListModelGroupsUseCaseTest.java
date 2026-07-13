package com.nexa.application.modelgroup;

import com.nexa.application.modelgroup.port.AccountGroupUsagePort;
import com.nexa.application.modelgroup.result.ModelGroupSummary;
import com.nexa.domain.modelgroup.model.ModelGroup;
import com.nexa.domain.modelgroup.repository.ModelGroupRepository;
import com.nexa.domain.modelgroup.vo.AccessPolicy;
import com.nexa.domain.modelgroup.vo.ModelGroupStatus;
import com.nexa.domain.modelgroup.vo.ModelNames;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@DisplayName("ListModelGroupsUseCase")
class ListModelGroupsUseCaseTest {

    @Test
    @DisplayName("管理端汇总返回每个价格组的账号总数与启用数")
    void returnsProviderAccountSummaryCounts() {
        ModelGroupRepository repository = mock(ModelGroupRepository.class);
        AccountGroupUsagePort accountUsage = mock(AccountGroupUsagePort.class);
        ListModelGroupsUseCase useCase = new ListModelGroupsUseCase(repository, accountUsage);
        ModelGroup basic = group(1L, "basic");
        ModelGroup premium = group(2L, "premium");

        when(repository.findAll()).thenReturn(List.of(basic, premium));
        when(accountUsage.usageOf("basic"))
                .thenReturn(new AccountGroupUsagePort.Usage(3, 2));
        when(accountUsage.usageOf("premium"))
                .thenReturn(AccountGroupUsagePort.Usage.EMPTY);

        List<ModelGroupSummary> result = useCase.listSummaries(null);

        assertEquals(2, result.size());
        assertEquals("basic", result.get(0).group().code());
        assertEquals(3, result.get(0).accountCount());
        assertEquals(2, result.get(0).activeAccountCount());
        assertEquals("premium", result.get(1).group().code());
        assertEquals(0, result.get(1).accountCount());
        assertEquals(0, result.get(1).activeAccountCount());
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
