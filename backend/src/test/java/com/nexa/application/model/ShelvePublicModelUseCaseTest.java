package com.nexa.application.model;

import com.nexa.application.model.command.ShelvePublicModelCommand;
import com.nexa.application.model.port.RefreshPricingPort;
import com.nexa.domain.model.exception.InvalidModelParameterException;
import com.nexa.domain.model.model.ModelMeta;
import com.nexa.domain.model.model.PublicModel;
import com.nexa.domain.model.repository.ModelMetaRepository;
import com.nexa.domain.model.repository.PublicModelRepository;
import com.nexa.domain.modelgroup.exception.ModelGroupNotFoundException;
import com.nexa.domain.modelgroup.model.ModelGroup;
import com.nexa.domain.modelgroup.repository.ModelGroupRepository;
import com.nexa.domain.modelgroup.vo.AccessPolicy;
import com.nexa.domain.modelgroup.vo.ModelNames;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ShelvePublicModelUseCaseTest {

    private ModelMetaRepository modelMetaRepository;
    private PublicModelRepository publicModelRepository;
    private ModelGroupRepository modelGroupRepository;
    private RefreshPricingPort refreshPricing;
    private ShelvePublicModelUseCase useCase;

    @BeforeEach
    void setUp() {
        modelMetaRepository = mock(ModelMetaRepository.class);
        publicModelRepository = mock(PublicModelRepository.class);
        modelGroupRepository = mock(ModelGroupRepository.class);
        refreshPricing = mock(RefreshPricingPort.class);
        useCase = new ShelvePublicModelUseCase(
                modelMetaRepository, publicModelRepository, modelGroupRepository, refreshPricing);
    }

    @Test
    void createsProductAndSynchronizesGroupMembership() {
        String modelName = "gpt-5.6";
        ModelGroup target = group(1L, "standard", List.of());
        ModelGroup removed = group(2L, "legacy", List.of(modelName));
        when(modelMetaRepository.findByModelName(modelName))
                .thenReturn(Optional.of(ModelMeta.create(modelName, null, null, null, null, null, null)));
        when(modelGroupRepository.findAll()).thenReturn(List.of(target, removed));
        when(publicModelRepository.findByPublicName(modelName)).thenReturn(Optional.empty());
        when(publicModelRepository.save(any(PublicModel.class))).thenAnswer(invocation -> {
            PublicModel saved = invocation.getArgument(0);
            saved.assignId(10L);
            return saved;
        });

        PublicModel saved = useCase.shelve(new ShelvePublicModelCommand(
                modelName, BigDecimal.ONE, true, "GPT-5.6", null, List.of(1L)));

        assertEquals(modelName, saved.publicName());
        assertTrue(target.containsModel(modelName));
        assertFalse(removed.containsModel(modelName));
        verify(modelGroupRepository, times(2)).save(any(ModelGroup.class));
        verify(refreshPricing).refresh();
    }

    @Test
    void retriesAsIdempotentUpdateWhenProductAlreadyExists() {
        String modelName = "gpt-5.2";
        PublicModel existing = PublicModel.create(
                modelName, BigDecimal.ONE, false, null, true, "Old", 0, null);
        existing.assignId(8L);
        ModelGroup group = group(1L, "standard", List.of(modelName));
        when(modelMetaRepository.findByModelName(modelName))
                .thenReturn(Optional.of(ModelMeta.create(modelName, null, null, null, null, null, null)));
        when(modelGroupRepository.findAll()).thenReturn(List.of(group));
        when(publicModelRepository.findByPublicName(modelName)).thenReturn(Optional.of(existing));
        when(publicModelRepository.save(existing)).thenReturn(existing);

        PublicModel saved = useCase.shelve(new ShelvePublicModelCommand(
                modelName, new BigDecimal("1.25"), true, "New", "", List.of(1L)));

        assertSame(existing, saved);
        assertEquals("New", saved.displayName());
        assertEquals(new BigDecimal("1.25"), saved.basePriceRatio());
        verify(modelGroupRepository, never()).save(any());
        verify(refreshPricing).refresh();
    }

    @Test
    void rejectsEnabledProductWithoutSupplyGroup() {
        String modelName = "gpt-5.6-sol";
        when(modelMetaRepository.findByModelName(modelName))
                .thenReturn(Optional.of(ModelMeta.create(modelName, null, null, null, null, null, null)));
        when(modelGroupRepository.findAll()).thenReturn(List.of());
        when(publicModelRepository.findByPublicName(modelName)).thenReturn(Optional.empty());

        assertThrows(InvalidModelParameterException.class, () -> useCase.shelve(
                new ShelvePublicModelCommand(modelName, BigDecimal.ONE, true, null, null, List.of())));
        verify(publicModelRepository, never()).save(any());
    }

    @Test
    void rejectsUnknownTargetGroupBeforeWritingProduct() {
        String modelName = "gpt-5.6-terra";
        when(modelMetaRepository.findByModelName(modelName))
                .thenReturn(Optional.of(ModelMeta.create(modelName, null, null, null, null, null, null)));
        when(modelGroupRepository.findAll()).thenReturn(List.of());

        assertThrows(ModelGroupNotFoundException.class, () -> useCase.shelve(
                new ShelvePublicModelCommand(modelName, BigDecimal.ONE, true, null, null, List.of(99L))));
        verify(publicModelRepository, never()).save(any());
    }

    private ModelGroup group(long id, String code, List<String> models) {
        ModelGroup group = ModelGroup.create(
                code, code, BigDecimal.ONE, ModelNames.of(models), AccessPolicy.PUBLIC, null, 1L);
        group.assignId(id);
        return group;
    }
}
