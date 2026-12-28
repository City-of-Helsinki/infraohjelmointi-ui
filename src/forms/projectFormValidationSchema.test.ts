import { TFunction } from 'i18next';
import { IProjectForm } from '@/interfaces/formInterfaces';
import {
  mockBudgetOverrunReasons,
  mockProjectPhaseDetails,
  mockProjectPhases,
} from '@/mocks/mockLists';
import {
  createProjectFormValidationSchema,
  IProjectFormValidationContext,
  IProjectFormValidationOptions,
} from './projectFormValidationSchema';

const t = ((key: string) => key) as unknown as TFunction<'translation'>;
const phases = mockProjectPhases.data.map((phase, index) => ({ ...phase, index }));
const proposalPhase = phases.find((phase) => phase.value === 'proposal')!;
const planningPhase = phases.find((phase) => phase.value === 'designPlanning')!;
const programmingPhase = phases.find((phase) => phase.value === 'programming')!;
const constructionPhase = phases.find((phase) => phase.value === 'construction')!;
const otherReason = mockBudgetOverrunReasons.data.find((reason) => reason.value === 'otherReason')!;

const createSchema = (
  projectMode: 'new' | 'edit' = 'edit',
  options: Partial<IProjectFormValidationOptions> = {},
) =>
  createProjectFormValidationSchema({
    projectMode,
    phases,
    phaseDetails: mockProjectPhaseDetails.data,
    budgetOverrunReasons: mockBudgetOverrunReasons.data,
    isUserOnlyProjectManager: false,
    isRestricted: false,
    canEditClass: () => true,
    t,
    ...options,
  });

const schema = createSchema();

const values = (phaseId: string): IProjectForm =>
  ({
    phase: { value: phaseId, label: '' },
    phaseDetail: { value: '', label: '' },
    personPlanning: { value: '', label: '' },
    personConstruction: { value: '', label: '' },
    budgetOverrunReason: { value: '', label: '' },
    otherBudgetOverrunReason: '',
  }) as IProjectForm;

describe('ProjectForm Yup validation schema', () => {
  it('requires responsible people only in their configured phases', async () => {
    await expect(
      schema.validateAt('personPlanning', values(proposalPhase.id), { strict: true }),
    ).resolves.toEqual({ value: '', label: '' });
    await expect(
      schema.validateAt('personConstruction', values(planningPhase.id), { strict: true }),
    ).resolves.toEqual({ value: '', label: '' });

    await expect(
      schema.validateAt('personPlanning', values(planningPhase.id), { strict: true }),
    ).rejects.toMatchObject({ message: 'validation.required' });
    await expect(
      schema.validateAt('personConstruction', values(constructionPhase.id), { strict: true }),
    ).rejects.toMatchObject({ message: 'validation.required' });
  });

  it('requires phase detail only when the selected phase has detail options', async () => {
    await expect(
      schema.validateAt('phaseDetail', values(proposalPhase.id), { strict: true }),
    ).resolves.toEqual({ value: '', label: '' });
    await expect(
      schema.validateAt('phaseDetail', values(constructionPhase.id), { strict: true }),
    ).rejects.toMatchObject({ message: 'validation.required' });
  });

  it('prevents only project managers from moving backwards from the persisted phase', async () => {
    const managerSchema = createSchema('edit', {
      isUserOnlyProjectManager: true,
      currentPhaseId: constructionPhase.id,
    });
    await expect(
      managerSchema.validateAt('phase', values(planningPhase.id), { strict: true }),
    ).rejects.toMatchObject({ message: 'validation.userNotAllowedToChangePhaseBackwards' });
    await expect(
      managerSchema.validateAt('phase', values(constructionPhase.id), { strict: true }),
    ).resolves.toEqual({ value: constructionPhase.id, label: '' });
    const planningManagerSchema = createSchema('edit', {
      isUserOnlyProjectManager: true,
      currentPhaseId: planningPhase.id,
    });
    await expect(
      planningManagerSchema.validateAt('phase', values(constructionPhase.id), { strict: true }),
    ).resolves.toEqual({ value: constructionPhase.id, label: '' });

    const unrestrictedSchema = createSchema('edit', { currentPhaseId: constructionPhase.id });
    await expect(
      unrestrictedSchema.validateAt('phase', values(planningPhase.id), { strict: true }),
    ).resolves.toEqual({ value: planningPhase.id, label: '' });
  });

  it.each([
    'projectCostForecast',
    'projectWorkQuantity',
    'planningCostForecast',
    'planningWorkQuantity',
    'constructionCostForecast',
    'constructionWorkQuantity',
    'costForecast',
  ])('preserves zero-decimal validation for %s', async (field) => {
    const projectValues = values(proposalPhase.id);

    for (const validValue of [0, 500, '500', '500.0', '500.00', '', null, undefined]) {
      await expect(
        schema.validateAt(field, { ...projectValues, [field]: validValue }, { strict: true }),
      ).resolves.toBe(validValue);
    }

    for (const invalidValue of ['500.5', '500.000', '500.', '20a5', '5e2', '   ']) {
      await expect(
        schema.validateAt(field, { ...projectValues, [field]: invalidValue }, { strict: true }),
      ).rejects.toMatchObject({ message: 'validation.wholeNumber' });
    }

    const maxLength = field === 'costForecast' ? 15 : 10;
    for (const input of ['1'.repeat(maxLength + 1), 'a'.repeat(maxLength + 1)]) {
      await expect(
        schema.validateAt(field, { ...projectValues, [field]: input }, { strict: true }),
      ).rejects.toMatchObject({ message: 'validation.maxLength' });
    }
    const boundaryValue = '1'.repeat(maxLength);
    await expect(
      schema.validateAt(field, { ...projectValues, [field]: boundaryValue }, { strict: true }),
    ).resolves.toBe(boundaryValue);
  });

  it('validates hkrId as an optional five-character identifier and preserves leading zeros', async () => {
    const projectValues = values(proposalPhase.id);
    for (const hkrId of ['', '12345', '00123', 0, 12345, 123456]) {
      await expect(
        schema.validateAt('hkrId', { ...projectValues, hkrId }, { strict: true }),
      ).resolves.toBe(hkrId);
    }
    await expect(
      schema.validateAt('hkrId', { ...projectValues, hkrId: '123456' }, { strict: true }),
    ).rejects.toMatchObject({ message: 'validation.maxLength' });
    await expect(
      schema.validateAt('hkrId', { ...projectValues, hkrId: '20a5' }, { strict: true }),
    ).rejects.toMatchObject({ message: 'validation.wholeNumber' });
  });

  it('requires the explanation only for the other budget-overrun reason', async () => {
    const otherReasonValues = values(proposalPhase.id);
    otherReasonValues.budgetOverrunReason = { value: otherReason.id, label: otherReason.value };

    await expect(
      schema.validateAt('budgetOverrunReason', otherReasonValues, { strict: true }),
    ).rejects.toMatchObject({ message: 'validation.required' });

    otherReasonValues.otherBudgetOverrunReason = 'External reason';
    await expect(
      schema.validateAt('budgetOverrunReason', otherReasonValues, { strict: true }),
    ).resolves.toEqual(otherReasonValues.budgetOverrunReason);
  });

  it('rejects whitespace-only required text without changing optional text behavior', async () => {
    const newProjectSchema = createSchema('new');
    const proposalValues = values(proposalPhase.id);

    await expect(
      newProjectSchema.validateAt('name', { ...proposalValues, name: '   ' }, { strict: true }),
    ).rejects.toHaveProperty('name', 'ValidationError');
    await expect(
      newProjectSchema.validateAt(
        'name',
        { ...proposalValues, name: 'Project name' },
        { strict: true },
      ),
    ).resolves.toBe('Project name');
    await expect(
      newProjectSchema.validateAt(
        'address',
        { ...proposalValues, address: '   ' },
        { strict: true },
      ),
    ).rejects.toHaveProperty('name', 'ValidationError');
    await expect(
      schema.validateAt('description', { ...proposalValues, description: '   ' }, { strict: true }),
    ).rejects.toHaveProperty('name', 'ValidationError');

    const otherReasonValues = values(proposalPhase.id);
    otherReasonValues.budgetOverrunReason = { value: otherReason.id, label: otherReason.value };
    otherReasonValues.otherBudgetOverrunReason = '   ';
    await expect(
      schema.validateAt('otherBudgetOverrunReason', otherReasonValues, { strict: true }),
    ).rejects.toHaveProperty('name', 'ValidationError');
    otherReasonValues.otherBudgetOverrunReason = 'Valid explanation';
    await expect(
      schema.validateAt('otherBudgetOverrunReason', otherReasonValues, { strict: true }),
    ).resolves.toBe('Valid explanation');

    await expect(
      schema.validateAt('otherBudgetOverrunReason', values(proposalPhase.id), { strict: true }),
    ).resolves.toBe('');
  });

  it('does not turn programming-phase ErrorSummary dates into new field requirements', async () => {
    await expect(
      schema.validateAt('estPlanningStart', values(programmingPhase.id), { strict: true }),
    ).resolves.toBeUndefined();
    await expect(
      schema.validateAt('planningStartYear', values(programmingPhase.id), { strict: true }),
    ).rejects.toMatchObject({ message: 'validation.required' });
  });

  it('validates year formats, bounds, and related dates in order', async () => {
    const projectValues = values(proposalPhase.id);
    for (const [field, input, overrides, message] of [
      ['planningStartYear', 'abc', {}, 'validation.year'],
      ['constructionEndYear', 'abc', {}, 'validation.year'],
      ['planningStartYear', '3001', {}, 'validation.maxValue'],
      ['planningStartYear', '2027', { constructionEndYear: '2026' }, 'validation.isBefore'],
      [
        'planningStartYear',
        '2026',
        { estPlanningStart: '15.06.2025', estPlanningEnd: '01.06.2026' },
        'validation.isBefore',
      ],
      ['constructionEndYear', '2025', { planningStartYear: '2026' }, 'validation.isAfter'],
      [
        'constructionEndYear',
        '2026',
        { estConstructionEnd: '01.06.2025', estConstructionStart: '15.06.2026' },
        'validation.isAfter',
      ],
    ] as const) {
      await expect(
        schema.validateAt(
          field,
          { ...projectValues, ...overrides, [field]: input },
          { strict: true },
        ),
      ).rejects.toMatchObject({ message });
    }
    const managerSchema = createSchema('edit', {
      isUserOnlyProjectManager: true,
      currentConstructionEndYear: 2028,
    });
    await expect(
      managerSchema.validateAt(
        'constructionEndYear',
        { ...projectValues, constructionEndYear: '2026', planningStartYear: '2027' },
        { strict: true },
      ),
    ).rejects.toMatchObject({ message: 'validation.userNotAllowedToChangeYearBackwards' });
  });

  it('warns about schedule year changes unless the year was edited', async () => {
    const projectValues = {
      ...values(proposalPhase.id),
      planningStartYear: '2025',
      estPlanningStart: '01.01.2026',
      constructionEndYear: '2025',
      estConstructionEnd: '01.01.2026',
    };
    await expect(schema.validateAt('estPlanningStart', projectValues)).rejects.toMatchObject({
      message: 'validation.planningStartYearChangingValidator',
    });
    await expect(schema.validateAt('estConstructionEnd', projectValues)).rejects.toMatchObject({
      message: 'validation.constructionEndYearValidator',
    });
    await expect(
      createSchema('edit', { isUserOnlyProjectManager: true }).validateAt(
        'estPlanningStart',
        projectValues,
      ),
    ).rejects.toMatchObject({ message: 'validation.userIsNotAllowedToModifyPlanningStartYear' });
    const context: IProjectFormValidationContext = {
      getFieldState: () => ({
        invalid: false,
        isDirty: true,
        isTouched: false,
        isValidating: false,
      }),
    };
    await expect(schema.validateAt('estPlanningStart', projectValues, { context })).resolves.toBe(
      projectValues.estPlanningStart,
    );
    await expect(schema.validateAt('estConstructionEnd', projectValues, { context })).resolves.toBe(
      projectValues.estConstructionEnd,
    );
  });

  it('validates warranty dates against the construction year and surrounding dates', async () => {
    const projectValues = {
      ...values(proposalPhase.id),
      constructionEndYear: '2026',
      estConstructionEnd: '01.06.2026',
      estWarrantyPhaseStart: '01.07.2026',
      estWarrantyPhaseEnd: '01.07.2027',
    };
    for (const [field, input, message] of [
      ['estWarrantyPhaseStart', '31.12.2025', 'validation.isSameOrAfter'],
      ['estWarrantyPhaseStart', '01.05.2026', 'validation.isSameOrAfter'],
      ['estWarrantyPhaseStart', '01.08.2027', 'validation.isBefore'],
      ['estWarrantyPhaseEnd', '31.12.2025', 'validation.isSameOrAfter'],
      ['estWarrantyPhaseEnd', '01.07.2026', 'validation.isAfter'],
    ] as const) {
      await expect(
        schema.validateAt(field, { ...projectValues, [field]: input }, { strict: true }),
      ).rejects.toMatchObject({ message });
    }
    await expect(schema.validateAt('estWarrantyPhaseStart', projectValues)).resolves.toBe(
      projectValues.estWarrantyPhaseStart,
    );
    await expect(schema.validateAt('estWarrantyPhaseEnd', projectValues)).resolves.toBe(
      projectValues.estWarrantyPhaseEnd,
    );
  });

  it.each(['masterClass', 'class'])('requires %s only in configured phases', async (field) => {
    const emptyOption = { value: '', label: '' };
    await expect(
      schema.validateAt(field, { ...values(proposalPhase.id), [field]: emptyOption }),
    ).resolves.toEqual(emptyOption);
    await expect(
      schema.validateAt(field, { ...values(programmingPhase.id), [field]: emptyOption }),
    ).rejects.toMatchObject({ message: 'validation.required' });
  });

  it.each([
    { masterClass: 'allowed', classId: '', subClass: '', checked: 'allowed', allowed: true },
    { masterClass: 'denied', classId: 'allowed', subClass: '', checked: 'allowed', allowed: true },
    { masterClass: 'allowed', classId: 'denied', subClass: '', checked: 'denied', allowed: false },
    {
      masterClass: 'denied',
      classId: 'denied',
      subClass: 'allowed',
      checked: 'allowed',
      allowed: true,
    },
    {
      masterClass: 'allowed',
      classId: 'allowed',
      subClass: 'denied',
      checked: 'denied',
      allowed: false,
    },
    { masterClass: '', classId: '', subClass: '', checked: '', allowed: false },
  ])(
    'checks the most specific selected class for restricted users: $checked',
    async ({ masterClass, classId, subClass, checked, allowed }) => {
      const canEditClass = vi.fn((classId?: string | null) => classId === 'allowed');
      const restrictedSchema = createSchema('edit', { isRestricted: true, canEditClass });
      const projectValues = {
        ...values(proposalPhase.id),
        masterClass: { value: masterClass, label: '' },
        class: { value: classId, label: '' },
        subClass: { value: subClass, label: '' },
      };

      const validation = restrictedSchema.validateAt('masterClass', projectValues, {
        strict: true,
      });
      if (allowed) {
        await expect(validation).resolves.toEqual(projectValues.masterClass);
      } else {
        await expect(validation).rejects.toMatchObject({ message: 'validation.restrictedClass' });
      }
      expect(canEditClass).toHaveBeenCalledExactlyOnceWith(checked);
    },
  );

  it('does not apply class restrictions to unrestricted users', async () => {
    const canEditClass = vi.fn(() => false);
    const unrestrictedSchema = createSchema('edit', { isRestricted: false, canEditClass });
    const projectValues = {
      ...values(proposalPhase.id),
      masterClass: { value: 'denied', label: '' },
      class: { value: 'denied', label: '' },
      subClass: { value: 'denied', label: '' },
    };

    await expect(
      unrestrictedSchema.validateAt('masterClass', projectValues, { strict: true }),
    ).resolves.toEqual(projectValues.masterClass);
    expect(canEditClass).not.toHaveBeenCalled();
  });

  it.each(['new', 'edit'] as const)(
    'enforces restricted class assignments when project mode is %s',
    async (projectMode) => {
      const canEditClass = vi.fn((classId?: string | null) => classId === 'allowed');
      const restrictedSchema = createSchema(projectMode, { isRestricted: true, canEditClass });
      const projectValues = {
        ...values(proposalPhase.id),
        masterClass: { value: 'allowed', label: '' },
        class: { value: '', label: '' },
        subClass: { value: '', label: '' },
      };

      await expect(
        restrictedSchema.validateAt('masterClass', projectValues, { strict: true }),
      ).resolves.toEqual(projectValues.masterClass);
      await expect(
        restrictedSchema.validateAt(
          'masterClass',
          { ...projectValues, subClass: { value: 'denied', label: '' } },
          { strict: true },
        ),
      ).rejects.toMatchObject({ message: 'validation.restrictedClass' });
    },
  );

  it('reports a required master class before checking restricted access', async () => {
    const canEditClass = vi.fn(() => false);
    const restrictedSchema = createSchema('new', { isRestricted: true, canEditClass });
    const projectValues = {
      ...values(programmingPhase.id),
      masterClass: { value: '', label: '' },
      class: { value: '', label: '' },
      subClass: { value: '', label: '' },
    };

    await expect(
      restrictedSchema.validateAt('masterClass', projectValues, { strict: true }),
    ).rejects.toMatchObject({ message: 'validation.required' });
    expect(canEditClass).not.toHaveBeenCalled();
  });
});
