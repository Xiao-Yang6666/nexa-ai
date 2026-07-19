package com.nexa.application.modelgroup;

import com.nexa.domain.modelgroup.model.ModelGroup;
import com.nexa.domain.modelgroup.repository.ModelGroupAccessRepository;
import com.nexa.domain.modelgroup.repository.ModelGroupRepository;
import com.nexa.domain.modelgroup.vo.AccessPolicy;
import com.nexa.domain.modelgroup.vo.AccessSubjectType;
import com.nexa.domain.modelgroup.vo.ModelGroupStatus;
import com.nexa.domain.modelgroup.vo.ModelNames;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ResolveAccessibleModelGroupsUseCaseTest {

    private ModelGroupRepository groups;
    private ModelGroupAccessRepository access;
    private ResolveAccessibleModelGroupsUseCase useCase;

    @BeforeEach
    void setUp() {
        groups = mock(ModelGroupRepository.class);
        access = mock(ModelGroupAccessRepository.class);
        useCase = new ResolveAccessibleModelGroupsUseCase(groups, access);
    }

    @Test
    void returnsPublicAndUserGrantedGroupsButNotUngrantedPrivateGroups() {
        ModelGroup publicGroup = group(1L, "public", AccessPolicy.PUBLIC, "gpt-public");
        ModelGroup grantedPrivate = group(2L, "team", AccessPolicy.PRIVATE, "claude-team");
        when(groups.findByAccessPolicy(AccessPolicy.PUBLIC)).thenReturn(List.of(publicGroup));
        when(access.findGroupIdsBySubject(AccessSubjectType.TOKEN, 0L)).thenReturn(List.of());
        when(access.findGroupIdsBySubject(AccessSubjectType.USER, 7L)).thenReturn(List.of(2L));
        when(groups.findByIds(List.of(2L))).thenReturn(List.of(grantedPrivate));

        List<ModelGroup> resolved = useCase.resolve(7L, 0L, null);

        assertEquals(List.of("public", "team"), resolved.stream().map(ModelGroup::code).toList());
    }

    @Test
    void ordinaryUserStillReceivesSelectablePublicGroupsWithoutAnyGrant() {
        ModelGroup publicGroup = group(1L, "public", AccessPolicy.PUBLIC, "gpt-public");
        when(groups.findByAccessPolicy(AccessPolicy.PUBLIC)).thenReturn(List.of(publicGroup));
        when(access.findGroupIdsBySubject(AccessSubjectType.TOKEN, 0L)).thenReturn(List.of());
        when(access.findGroupIdsBySubject(AccessSubjectType.USER, 9L)).thenReturn(List.of());

        assertEquals(List.of("public"), useCase.resolve(9L, 0L, null).stream().map(ModelGroup::code).toList());
    }

    private ModelGroup group(long id, String code, AccessPolicy policy, String model) {
        return ModelGroup.builder()
                .id(id)
                .name(code)
                .code(code)
                .basePriceRatio(BigDecimal.ONE)
                .models(ModelNames.of(List.of(model)))
                .accessPolicy(policy)
                .status(ModelGroupStatus.ENABLED)
                .createdTime(1L)
                .updatedTime(1L)
                .build();
    }
}
