import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import useProjectProgrammeForm from './useProjectProgrammeForm';
import { IProjectProgrammeForm } from '@/interfaces/projectProgrammeInterfaces';
import { setupStore } from '@/store';

const store = setupStore();
const emptyAttachments = { attachments: [], newFiles: [], removedAttachmentIds: [] };

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <Provider store={store}>{children}</Provider>
);

describe('useProjectProgrammeForm', () => {
  it.each([
    ['', false],
    ['   ', false],
    ['\t\n', false],
    ['Project', true],
    ['  Project  ', true],
  ])('validates required text %j consistently with the shared helper', async (value, valid) => {
    const { result } = renderHook(
      () => useProjectProgrammeForm(undefined, undefined, 'basicInfo'),
      {
        wrapper,
      },
    );

    let isValid = false;
    await act(async () => {
      result.current.setValue('basicInfo.projectName', value);
      isValid = await result.current.trigger('basicInfo.projectName');
    });

    expect(isValid).toBe(valid);
    expect(result.current.getValues('basicInfo.projectName')).toBe(value);
  });

  it('returns empty defaults for all sections when there is no saved data', () => {
    const { result } = renderHook(() => useProjectProgrammeForm(undefined), { wrapper });

    expect(result.current.getValues()).toEqual({
      basicInfo: {
        ...emptyAttachments,
        projectName: '',
        district: '',
        projectProgrammeCompiler: '',
        personsInvolved: '',
        estimatedCosts: '',
        inspector: '',
        summary: '',
        strategyGoals: '',
        costClass: '',
        projectSize: '',
        risks: '',
        studyAndPlanningNeeds: '',
        planningAndImplementationFeasibility: '',
        specialConsiderations: '',
        otherConsiderations: '',
        links: [{ value: '', description: '' }],
      },
      designCriteria: {
        ...emptyAttachments,
        guidingZoningRegulations: '',
        siteValuesProtectionAndSignificance: '',
        relationshipToPublicAreaServices: '',
        links: [{ value: '', description: '' }],
      },
      trafficPlanningCriteria: {
        ...emptyAttachments,
        targetTrafficChanges: '',
        pedestrianTraffic: '',
        bicycleTraffic: '',
        carTraffic: '',
        serviceAndPickupTraffic: '',
        otherTraffic: '',
        accessibility: '',
        noiseManagement: '',
        winterMaintenance: '',
        links: [{ value: '', description: '' }],
      },
      urbanSpacingPlanningCriteria: {
        ...emptyAttachments,
        targetUrbanAppearance: '',
        surfaceMaterials: '',
        structures: '',
        technicalNetworksAndSystems: '',
        lighting: '',
        greenery: '',
        lumoConsiderationAndProtection: '',
        natureTypes: '',
        equipmentAndFurnishings: '',
        waters: '',
        stormwaterManagement: '',
        links: [{ value: '', description: '' }],
      },
      maintenanceNeeds: {
        ...emptyAttachments,
        maintenanceNeeds: '',
        links: [{ value: '', description: '' }],
      },
      interactionAndRelatedProjects: {
        ...emptyAttachments,
        collaborationAndExperts: '',
        interactionNotes: '',
        links: [{ value: '', description: '' }],
      },
      otherAttachments: {
        attachments: [],
        newFiles: [],
        removedAttachmentIds: [],
        links: [{ value: '', description: '' }],
      },
    });
  });

  it('hydrates design criteria values from saved data', () => {
    const formData: IProjectProgrammeForm = {
      designCriteria: {
        guidingZoningRegulations: 'Zoning',
        siteValuesProtectionAndSignificance: 'Site values',
        relationshipToPublicAreaServices: 'Public area services',
        links: [{ value: 'https://design.fi' }],
      },
    };

    const { result } = renderHook(() => useProjectProgrammeForm(formData), { wrapper });

    expect(result.current.getValues('designCriteria')).toEqual({
      ...emptyAttachments,
      guidingZoningRegulations: 'Zoning',
      siteValuesProtectionAndSignificance: 'Site values',
      relationshipToPublicAreaServices: 'Public area services',
      links: [{ value: 'https://design.fi', description: '' }],
    });
  });

  it('hydrates maintenance needs values from saved data', () => {
    const formData: IProjectProgrammeForm = {
      maintenanceNeeds: {
        maintenanceNeeds: 'Regular maintenance required',
        links: [{ value: 'https://maintenance.fi' }],
      },
    };

    const { result } = renderHook(() => useProjectProgrammeForm(formData), { wrapper });

    expect(result.current.getValues('maintenanceNeeds')).toEqual({
      ...emptyAttachments,
      maintenanceNeeds: 'Regular maintenance required',
      links: [{ value: 'https://maintenance.fi', description: '' }],
    });
  });

  it('hydrates traffic planning criteria values from saved data', () => {
    const formData: IProjectProgrammeForm = {
      trafficPlanningCriteria: {
        targetTrafficChanges: 'Target traffic changes info',
        pedestrianTraffic: 'Pedestrian info',
        bicycleTraffic: 'Bicycle info',
        carTraffic: 'Car traffic info',
        accessibility: 'Accessibility info',
        links: [{ value: 'https://traffic.fi' }],
      },
    };

    const { result } = renderHook(() => useProjectProgrammeForm(formData), { wrapper });

    expect(result.current.getValues('trafficPlanningCriteria')).toEqual({
      ...emptyAttachments,
      targetTrafficChanges: 'Target traffic changes info',
      pedestrianTraffic: 'Pedestrian info',
      bicycleTraffic: 'Bicycle info',
      carTraffic: 'Car traffic info',
      serviceAndPickupTraffic: '',
      otherTraffic: '',
      accessibility: 'Accessibility info',
      noiseManagement: '',
      winterMaintenance: '',
      links: [{ value: 'https://traffic.fi', description: '' }],
    });
  });

  it('hydrates urban spacing planning criteria values from saved data', () => {
    const formData: IProjectProgrammeForm = {
      urbanSpacingPlanningCriteria: {
        targetUrbanAppearance: 'Urban appearance',
        lighting: 'Lighting info',
        greenery: 'Greenery info',
        links: [{ value: 'https://urban.fi' }],
      },
    };

    const { result } = renderHook(() => useProjectProgrammeForm(formData), { wrapper });

    expect(result.current.getValues('urbanSpacingPlanningCriteria')).toEqual({
      ...emptyAttachments,
      targetUrbanAppearance: 'Urban appearance',
      surfaceMaterials: '',
      structures: '',
      technicalNetworksAndSystems: '',
      lighting: 'Lighting info',
      greenery: 'Greenery info',
      lumoConsiderationAndProtection: '',
      natureTypes: '',
      equipmentAndFurnishings: '',
      waters: '',
      stormwaterManagement: '',
      links: [{ value: 'https://urban.fi', description: '' }],
    });
  });

  it('hydrates interaction and related projects values from saved data', () => {
    const formData: IProjectProgrammeForm = {
      interactionAndRelatedProjects: {
        collaborationAndExperts: 'Collaboration info',
        interactionNotes: 'Interaction notes',
        links: [{ value: 'https://interaction.fi' }],
      },
    };

    const { result } = renderHook(() => useProjectProgrammeForm(formData), { wrapper });

    expect(result.current.getValues('interactionAndRelatedProjects')).toEqual({
      ...emptyAttachments,
      collaborationAndExperts: 'Collaboration info',
      interactionNotes: 'Interaction notes',
      links: [{ value: 'https://interaction.fi', description: '' }],
    });
  });

  it('hydrates basic info values and resolves district object to its name', () => {
    const formData: IProjectProgrammeForm = {
      basicInfo: {
        projectName: 'Mock project',
        district: { name: 'Keskinen' },
        summary: null,
        links: [{ value: 'https://basic.fi' }],
      },
    };

    const { result } = renderHook(() => useProjectProgrammeForm(formData), { wrapper });
    const basicInfo = result.current.getValues('basicInfo');

    expect(basicInfo?.projectName).toBe('Mock project');
    expect(basicInfo?.district).toBe('Keskinen');
    expect(basicInfo?.summary).toBe('');
    expect(basicInfo?.links).toEqual([{ value: 'https://basic.fi', description: '' }]);
  });

  it('re-hydrates all sections when saved data changes', () => {
    const initialData: IProjectProgrammeForm = {
      basicInfo: { projectName: 'First' },
      designCriteria: { guidingZoningRegulations: 'First zoning' },
      trafficPlanningCriteria: { pedestrianTraffic: 'First pedestrian' },
      urbanSpacingPlanningCriteria: { targetUrbanAppearance: 'First urban' },
      maintenanceNeeds: { maintenanceNeeds: 'First maintenance' },
      interactionAndRelatedProjects: { collaborationAndExperts: 'First collaboration' },
    };

    const { result, rerender } = renderHook(
      (formData: IProjectProgrammeForm) => useProjectProgrammeForm(formData),
      { initialProps: initialData, wrapper },
    );

    expect(result.current.getValues('designCriteria.guidingZoningRegulations')).toBe(
      'First zoning',
    );
    expect(result.current.getValues('trafficPlanningCriteria.pedestrianTraffic')).toBe(
      'First pedestrian',
    );
    expect(result.current.getValues('maintenanceNeeds.maintenanceNeeds')).toBe('First maintenance');
    expect(result.current.getValues('interactionAndRelatedProjects.collaborationAndExperts')).toBe(
      'First collaboration',
    );

    rerender({
      basicInfo: { projectName: 'Second' },
      designCriteria: { guidingZoningRegulations: 'Second zoning' },
      trafficPlanningCriteria: { pedestrianTraffic: 'Second pedestrian' },
      urbanSpacingPlanningCriteria: { targetUrbanAppearance: 'Second urban' },
      maintenanceNeeds: { maintenanceNeeds: 'Second maintenance' },
      interactionAndRelatedProjects: { collaborationAndExperts: 'Second collaboration' },
    });

    expect(result.current.getValues('basicInfo.projectName')).toBe('Second');
    expect(result.current.getValues('designCriteria.guidingZoningRegulations')).toBe(
      'Second zoning',
    );
    expect(result.current.getValues('trafficPlanningCriteria.pedestrianTraffic')).toBe(
      'Second pedestrian',
    );
    expect(result.current.getValues('urbanSpacingPlanningCriteria.targetUrbanAppearance')).toBe(
      'Second urban',
    );
    expect(result.current.getValues('maintenanceNeeds.maintenanceNeeds')).toBe(
      'Second maintenance',
    );
    expect(result.current.getValues('interactionAndRelatedProjects.collaborationAndExperts')).toBe(
      'Second collaboration',
    );
    expect(result.current.formState.isDirty).toBe(false);
  });

  it('normalizes link objects, drops empty ones and falls back to one empty link for all sections', () => {
    const formData: IProjectProgrammeForm = {
      basicInfo: {
        links: [
          { value: 'https://one.fi', description: 'First' },
          { value: '' },
          { value: 'https://two.fi' },
        ],
      },
      designCriteria: { links: [{ value: '' }] },
      trafficPlanningCriteria: { links: [{ value: 'https://traffic.fi' }] },
      urbanSpacingPlanningCriteria: { links: [{ value: 'https://urban.fi' }, { value: '' }] },
      maintenanceNeeds: { links: [{ value: 'https://maintenance.fi' }, { value: '' }] },
      interactionAndRelatedProjects: {
        links: [{ value: '' }, { value: 'https://interaction.fi' }],
      },
    };

    const { result } = renderHook(() => useProjectProgrammeForm(formData), { wrapper });

    expect(result.current.getValues('basicInfo.links')).toEqual([
      { value: 'https://one.fi', description: 'First' },
      { value: 'https://two.fi', description: '' },
    ]);
    expect(result.current.getValues('designCriteria.links')).toEqual([
      { value: '', description: '' },
    ]);
    expect(result.current.getValues('trafficPlanningCriteria.links')).toEqual([
      { value: 'https://traffic.fi', description: '' },
    ]);
    expect(result.current.getValues('urbanSpacingPlanningCriteria.links')).toEqual([
      { value: 'https://urban.fi', description: '' },
    ]);
    expect(result.current.getValues('maintenanceNeeds.links')).toEqual([
      { value: 'https://maintenance.fi', description: '' },
    ]);
    expect(result.current.getValues('interactionAndRelatedProjects.links')).toEqual([
      { value: 'https://interaction.fi', description: '' },
    ]);
  });
});
