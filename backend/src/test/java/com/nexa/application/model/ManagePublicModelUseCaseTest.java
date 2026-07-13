package com.nexa.application.model;

import com.nexa.application.model.port.RefreshPricingPort;
import com.nexa.domain.model.model.PublicModel;
import com.nexa.domain.model.repository.PublicModelRepository;
import com.nexa.domain.modelgroup.model.ModelGroup;
import com.nexa.domain.modelgroup.repository.ModelGroupRepository;
import com.nexa.domain.modelgroup.vo.AccessPolicy;
import com.nexa.domain.modelgroup.vo.ModelNames;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ManagePublicModelUseCaseTest {

    private PublicModelRepository publicModels;
    private ModelGroupRepository modelGroups;
    private RefreshPricingPort refreshPricing;
    private ManagePublicModelUseCase useCase;

    @BeforeEach
    void setUp() {
        publicModels = mock(PublicModelRepository.class);
        modelGroups = mock(ModelGroupRepository.class);
        refreshPricing = mock(RefreshPricingPort.class);
        useCase = new ManagePublicModelUseCase(publicModels, modelGroups, refreshPricing);
    }

    @Test
    void disablingModelRemovesItFromEverySupplyGroup() {
        PublicModel model = publicModel(7L, "gpt-5.2", true);
        ModelGroup containing = group(1L, "default", List.of("gpt-5.2", "gpt-5.6"));
        ModelGroup unrelated = group(2L, "other", List.of("gpt-5.6-sol"));
        when(publicModels.findById(7L)).thenReturn(Optional.of(model));
        when(publicModels.save(model)).thenReturn(model);
        when(modelGroups.findAll()).thenReturn(List.of(containing, unrelated));

        useCase.update(7L, null, null, null, false, null, null, null);

        assertFalse(model.enabled());
        assertFalse(containing.containsModel("gpt-5.2"));
        assertTrue(containing.containsModel("gpt-5.6"));
        verify(modelGroups).save(containing);
        verify(modelGroups, never()).save(unrelated);
        verify(refreshPricing).refresh();
    }

    @Test
    void enablingModelDoesNotRewriteSupplyGroups() {
        PublicModel model = publicModel(8L, "gpt-5.6", false);
        when(publicModels.findById(8L)).thenReturn(Optional.of(model));
        when(publicModels.save(model)).thenReturn(model);

        useCase.update(8L, null, null, null, true, null, null, null);

        assertTrue(model.enabled());
        verify(modelGroups, never()).findAll();
        verify(modelGroups, never()).save(any());
    }

    @Test
    void deletingModelAlsoRemovesSupplyGroupMembership() {
        PublicModel model = publicModel(9L, "gpt-5.6-terra", true);
        ModelGroup containing = group(1L, "default", List.of("gpt-5.6-terra"));
        when(publicModels.findById(9L)).thenReturn(Optional.of(model));
        when(modelGroups.findAll()).thenReturn(List.of(containing));

        useCase.delete(9L);

        assertFalse(containing.containsModel("gpt-5.6-terra"));
        verify(publicModels).deleteById(9L);
        verify(modelGroups).save(containing);
        verify(refreshPricing).refresh();
    }

    private PublicModel publicModel(long id, String name, boolean enabled) {
        PublicModel model = PublicModel.create(
                name, BigDecimal.ONE, false, null, enabled, name, 0, null);
        model.assignId(id);
        return model;
    }

    private ModelGroup group(long id, String code, List<String> models) {
        ModelGroup group = ModelGroup.create(
                code, code, BigDecimal.ONE, ModelNames.of(models), AccessPolicy.PUBLIC, null, 1L);
        group.assignId(id);
        return group;
    }
}
