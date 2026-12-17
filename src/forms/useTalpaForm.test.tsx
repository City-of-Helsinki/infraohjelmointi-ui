import { act, renderHook } from '@testing-library/react';
import useTalpaForm from './useTalpaForm';
import { BudgetItemNumber } from '@/components/Project/ProjectTalpa/budgetItemNumber';
import { ITalpaProjectOpening, TalpaReadiness } from '@/interfaces/talpaInterfaces';
import mockTalpaProject from '@/mocks/mockTalpaProject';
import { TalpaProfileName } from '@/components/Project/ProjectTalpa/profileName';
import { IProject } from '@/interfaces/projectInterfaces';

const mockUseAppSelector = vi.fn();
const mockUseGetTalpaProjectOpeningByProjectQuery = vi.fn();
let mockTalpaProjectData: ITalpaProjectOpening | null = null;

vi.mock('@/hooks/common', () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  useAppSelector: (selector: any) => mockUseAppSelector(selector),
}));

vi.mock('@/api/talpaApi', () => ({
  useGetTalpaProjectOpeningByProjectQuery: (arg: unknown) =>
    mockUseGetTalpaProjectOpeningByProjectQuery(arg),
}));

vi.mock('@/hooks/usePostalCode', () => ({
  usePostalCode: (address: string) => {
    if (address === 'Testitie 1') {
      return { postalCode: '00100', city: 'Helsinki' };
    }
    return { postalCode: '', city: '' };
  },
}));

type SelectorName =
  'selectPlanningClasses' | 'selectPlanningSubClasses' | 'selectResponsiblePersonsRaw';

function buildTalpaProject(overrides: Partial<ITalpaProjectOpening> = {}): ITalpaProjectOpening {
  return {
    ...mockTalpaProject,
    ...overrides,
  };
}

describe('useTalpaForm', () => {
  beforeEach(() => {
    mockUseAppSelector.mockReset();
    mockTalpaProjectData = null;
    mockUseGetTalpaProjectOpeningByProjectQuery.mockReset();
    mockUseGetTalpaProjectOpeningByProjectQuery.mockImplementation(() => ({
      data: mockTalpaProjectData,
    }));
  });

  it.each([
    'projectNumberRange',
    'projectType',
    'priority',
    'serviceClass',
    'assetClass',
    'readiness',
  ] as const)('requires a non-empty selection for %s', async (field) => {
    mockUseAppSelector.mockReturnValue([]);
    const { result } = renderHook(() => useTalpaForm(null));

    await act(async () => {
      result.current.setValue(field, { label: '', value: '' });
      await result.current.trigger(field);
    });
    expect(result.current.getFieldState(field).error).toBeDefined();

    await act(async () => {
      result.current.setValue(field, { label: 'Selected', value: 'selected' });
      await result.current.trigger(field);
    });
    expect(result.current.getFieldState(field).error).toBeUndefined();
  });

  it('returns default form values when no talpa project data is loaded', () => {
    const project = {
      id: 'project-1',
      estPlanningStart: '01.05.2025',
      estConstructionEnd: '30.11.2025',
      estWarrantyPhaseEnd: '31.12.2025',
      projectClass: 'ddbf3ce8-5bc4-410b-8759-e68d80dad99e',
      personProgramming: {
        id: 'programmer-1',
        firstName: 'Erkki',
        lastName: 'Esimerkki',
        person: 'person-1',
      },
      address: 'Testitie 1',
    } as IProject;

    const planningClass = {
      id: 'ddbf3ce8-5bc4-410b-8759-e68d80dad99e',
      name: '8 03 01 01 Uudisrakentaminen',
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const selectors: Record<SelectorName, any> = {
      selectPlanningClasses: [planningClass],
      selectPlanningSubClasses: [],
      selectResponsiblePersonsRaw: [
        {
          id: 'person-1',
          firstName: 'Erkki',
          lastName: 'Esimerkki',
          email: 'erkki.esimerkki@example.com',
        },
      ],
    };

    mockUseAppSelector.mockImplementation((selector: { name: SelectorName }) => {
      return selectors[selector.name];
    });

    const { result } = renderHook(() => useTalpaForm(project));

    expect(mockUseGetTalpaProjectOpeningByProjectQuery).toHaveBeenCalledWith('project-1');

    const values = result.current.getValues();

    expect(values).toEqual({
      budgetItemNumber: BudgetItemNumber.InfraInvestment,
      budgetAccount: '8 03 01 01 Uudisrakentaminen',
      projectNumberRange: null,
      templateProject: '2814I00000',
      projectType: null,
      priority: null,
      projectName: '',
      projectStart: '01.05.2025',
      projectEnd: '31.12.2031',
      streetAddress: 'Testitie 1',
      postalCode: '00100',
      responsiblePerson: 'Erkki Esimerkki',
      responsiblePersonEmail: 'erkki.esimerkki@example.com',
      serviceClass: null,
      assetClass: null,
      profileName: TalpaProfileName.FixedStructures,
      holdingTime: '',
      investmentProfile: 'Z12550',
      readiness: {
        label: TalpaReadiness.Kesken,
        value: TalpaReadiness.Kesken,
      },
    });
  });

  it.each([
    {
      className: '8 08 01 Esirakentaminen',
      subClassName: '8 08 01 02 Länsisatama',
      expectedBudgetAccount: '8 08 01 02 Länsisatama',
    },
    {
      className: '8 09 01 Malminkartano-Kannelmäki',
      subClassName: '8 09 01 02 Kadut uudisrakentaminen',
      expectedBudgetAccount: '8 09 01 02 Kadut uudisrakentaminen',
    },
    {
      className: '8 03 01 01 Uudisrakentaminen',
      subClassName: 'Eteläinen suurpiiri',
      expectedBudgetAccount: '8 03 01 01 Uudisrakentaminen',
    },
    {
      className:
        '8 01 01 Kiinteistöjen ostot ja lunastukset sekä kaavoitus- ja täydennysrakennuskorvaukset',
      subClassName: null,
      expectedBudgetAccount:
        '8 01 01 Kiinteistöjen ostot ja lunastukset sekä kaavoitus- ja täydennysrakennuskorvaukset',
    },
  ])(
    'sets budgetAccount correctly for class "$className"',
    ({ className, subClassName, expectedBudgetAccount }) => {
      const project = {
        id: 'project-2',
        estPlanningStart: '01.01.2026',
        estConstructionEnd: '31.12.2026',
        projectClass: 'sub-class-1',
        address: 'Testitie 1',
      } as IProject;

      const planningClass = {
        id: 'class-1',
        name: className,
      };

      const planningSubClass = {
        id: 'sub-class-1',
        name: subClassName,
        parent: 'class-1',
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const selectors: Record<SelectorName, any> = {
        selectPlanningClasses: [planningClass],
        selectPlanningSubClasses: [planningSubClass],
        selectResponsiblePersonsRaw: [],
      };

      mockUseAppSelector.mockImplementation((selector: { name: SelectorName }) => {
        return selectors[selector.name];
      });

      const { result } = renderHook(() => useTalpaForm(project));
      const values = result.current.getValues();

      expect(values.budgetAccount).toBe(expectedBudgetAccount);
    },
  );

  it('populates form values when talpa project data is loaded', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const selectors: Record<SelectorName, any> = {
      selectPlanningClasses: [],
      selectPlanningSubClasses: [],
      selectResponsiblePersonsRaw: [],
    };

    mockUseAppSelector.mockImplementation((selector: { name: SelectorName }) => {
      return selectors[selector.name];
    });

    const project = { id: 'f0edf54d-4367-49c7-bb42-1420cacebb3e' } as IProject;

    const talpaProject = buildTalpaProject();

    const { result, rerender } = renderHook(() => useTalpaForm(project));

    expect(mockUseGetTalpaProjectOpeningByProjectQuery).toHaveBeenCalledWith(project.id);

    mockTalpaProjectData = talpaProject;
    rerender();

    const values = result.current.getValues();

    expect(values.id).toBe('a5566bf7-a6fc-49bc-99b9-65341a684a32');
    expect(values.budgetItemNumber).toBe(BudgetItemNumber.InfraInvestment);
    expect(values.projectNumberRange).toEqual({
      label: 'Etelainen suurpiiri / 2814I00003 - 2814I00300',
      value: 'ed0ce936-49c5-4ac7-b964-f8b51104842b',
    });
    expect(values.templateProject).toBe('2814I00000');
    expect(values.projectType).toEqual({
      label: 'Uudisrakentaminen',
      value: '7c81a524-906d-478d-be10-be708ccffa41',
    });
    expect(values.priority).toEqual({
      label: 'A / Etelainen suurpiiri',
      value: '7c81a524-906d-478d-be10-be708ccffa41',
    });
    expect(values.projectStart).toBe('10.01.2025');
    expect(values.projectEnd).toBe('20.02.2025');
    expect(values.serviceClass).toEqual({
      label: '3551 Liikunta- ja ulkoilupalvelut',
      value: '973b4005-7dd9-4193-af28-a17a8f7d8a59',
    });
    expect(values.assetClass).toEqual({
      label: 'Kadut, tiet ja torit (puistot) (20 v) / 8106100',
      value: '95d58127-342e-4649-bed6-d8430a0a06ca',
    });
    expect(values.holdingTime).toBe(20);
    expect(values.readiness).toEqual({
      label: TalpaReadiness.Kesken,
      value: TalpaReadiness.Kesken,
    });
  });

  it('keeps edited values when external form values are updated', () => {
    const selectors: Record<SelectorName, unknown> = {
      selectPlanningClasses: [],
      selectPlanningSubClasses: [],
      selectResponsiblePersonsRaw: [],
    };

    mockUseAppSelector.mockImplementation((selector: { name: SelectorName }) => {
      return selectors[selector.name];
    });

    const project = { id: 'project-1' } as IProject;
    const { result, rerender } = renderHook(() => useTalpaForm(project));

    result.current.setValue('projectName', 'Edited by user', { shouldDirty: true });
    mockTalpaProjectData = buildTalpaProject({ projectName: 'Loaded from server' });

    rerender();

    expect(result.current.getValues('projectName')).toBe('Edited by user');
  });

  it('wraps template project label to option when budget item number is not infra investment', () => {
    mockTalpaProjectData = buildTalpaProject({
      id: 'a5566bf7-a6fc-49bc-99b9-65341a684a33',
      budgetAccount: '8 01 03 01 Muu esirakentaminen',
      projectNumberRange: {
        id: '09868124-3ea1-495e-8486-970fcac28877',
        projectTypePrefix: BudgetItemNumber.PreConstruction,
        budgetAccount: '8 01 03 01 Muu esirakentaminen (MuuEsir.)',
        budgetAccountNumber: '8 01 03 01',
        rangeStart: '2814E01600',
        rangeEnd: '2814E03999',
        majorDistrict: '',
        majorDistrictName: '',
        area: '',
        unit: 'Mao',
        contactPerson: '',
        contactEmail: '',
        transferNote: '',
        notes: '',
        isActive: true,
        updatedDate: '2025-01-01',
      },
      templateProject: '2814E00012',
      projectType: {
        id: '7c81a524-906d-478d-be10-be708ccffa41',
        code: '8010301',
        name: 'Muu esirakentaminen',
        category: '',
        priority: 'B',
        description: '',
        isActive: true,
        notes: '',
      },
      projectName: 'Toinen projekti',
      projectStartDate: '2025-03-15',
      projectEndDate: '2025-04-15',
      streetAddress: 'Testitie 2',
      postalCode: '00200',
      responsiblePerson: 'John Doe',
      responsiblePersonEmail: 'john@example.com',
      serviceClass: null,
      assetClass: {
        id: '95d58127-342e-4649-bed6-d8430a0a06ca',
        componentClass: '8103000',
        account: '103000',
        name: 'Maa- ja vesialueet',
        hasHoldingPeriod: false,
        holdingPeriodYears: null,
        category: 'Aineelliset hyodykkeet',
        isActive: true,
      },
      holdingTime: undefined,
      profileName: 'Profiili B',
      investmentProfile: 'Z12525',
      readiness: TalpaReadiness.Kesken,
      project: 'f0edf54d-4367-49c7-bb42-1420cacebb3e',
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const selectors: Record<SelectorName, any> = {
      selectPlanningClasses: [],
      selectPlanningSubClasses: [],
      selectResponsiblePersonsRaw: [],
    };

    mockUseAppSelector.mockImplementation((selector: { name: SelectorName }) => {
      return selectors[selector.name];
    });

    const { result } = renderHook(() => useTalpaForm(null));

    const values = result.current.getValues();

    expect(values.templateProject).toEqual({
      label:
        '2814E00012 Malli, Esirakentaminen Tek, tulosyksikkö 2811200, kustannuspaikka 28112000',
      value: '2814E00012',
    });
    expect(values.projectNumberRange).toEqual({
      label: 'Mao / 2814E01600 - 2814E03999',
      value: '09868124-3ea1-495e-8486-970fcac28877',
    });
    expect(values.projectStart).toBe('15.03.2025');
    expect(values.holdingTime).toBe('Ei pitoaikaa');
  });
});
