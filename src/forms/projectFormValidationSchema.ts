import * as yup from 'yup';
import { TFunction } from 'i18next';
import { IListItem, IOption } from '@/interfaces/common';
import { IProjectForm } from '@/interfaces/formInterfaces';
import { createProjectPhaseResolver } from '@/utils/projectValidationRules';
import { requiredText } from '@/utils/yupValidation';
import {
  IScheduleDates,
  validateAfter,
  validateBefore,
  validateMaxNumber,
  validateSameOrAfter,
  validateScheduleDateOrder,
} from '@/utils/validation';
import { createDateToStartOfYear, getToday, isBefore, updateYear } from '@/utils/dates';
import { UseFormGetFieldState, UseFormGetValues } from 'react-hook-form';

export interface IProjectFormValidationContext {
  getFieldState?: UseFormGetFieldState<IProjectForm>;
}

export interface IProjectFormValidationOptions {
  projectMode: 'new' | 'edit';
  phases: IListItem[];
  phaseDetails: IListItem[];
  budgetOverrunReasons: IListItem[];
  isUserOnlyProjectManager: boolean;
  isRestricted: boolean;
  canEditClass: (classId?: string | null) => boolean;
  currentConstructionEndYear?: number | null;
  currentPhaseId?: string | null;
  t: TFunction<'translation'>;
}

const getPhaseIndexByPhaseId = (phaseId: string | undefined, phases: IListItem[]) =>
  phases.find(({ id }) => id === phaseId)?.index;

const createGetValues = (values: IProjectForm) =>
  ((name?: keyof IProjectForm) => (name ? values[name] : values)) as UseFormGetValues<IProjectForm>;

export const createProjectFormValidationSchema = ({
  projectMode,
  phases,
  phaseDetails,
  budgetOverrunReasons,
  isUserOnlyProjectManager,
  isRestricted,
  canEditClass,
  currentConstructionEndYear,
  currentPhaseId,
  t,
}: IProjectFormValidationOptions) => {
  const phaseOptions = phases.map((phase) => ({ value: phase.id, label: phase.value }));
  const phaseResolver = createProjectPhaseResolver(phaseOptions, phaseDetails);
  const phaseIdsRequiringClass = new Set(
    [
      'programming',
      'draftInitiation',
      'draftApproval',
      'constructionPlan',
      'constructionWait',
      'constructionPreparation',
      'construction',
      'warrantyPeriod',
      'completed',
    ]
      .map((label) => phases.find((phase) => phase.value === label)?.id ?? '')
      .filter(Boolean),
  );

  const requiredMessage = (field: string) =>
    t('validation.required', { field: t(`validation.${field}`) }) ?? '';
  const optionSchema = (field: string, required = false) => {
    let schema = yup.mixed<IOption>().nullable();
    if (required) {
      schema = schema.test('required', requiredMessage(field), (option) => Boolean(option?.value));
    }
    return schema;
  };
  const textSchema = (maxLength: number, label: string, required = false) =>
    (required ? requiredText(`validation.${label}`) : yup.string()).test(
      'text-validation',
      function (value) {
        if (value == null) {
          return true;
        }
        if (value.length > maxLength) {
          return this.createError({ message: t('validation.maxLength', { value: maxLength }) });
        }
        return true;
      },
    );
  const numericTextSchema = (maxLength: number, allowZeroDecimals = false) =>
    yup.string().test('numeric-validation', function (value) {
      if (value == null || value === '') return true;
      const pattern = allowZeroDecimals ? /^\d+(\.0{1,2})?$/ : /^\d+$/;
      if (!pattern.test(value)) {
        return this.createError({ message: t('validation.wholeNumber') });
      }
      if (value.length > maxLength) {
        return this.createError({ message: t('validation.maxLength', { value: maxLength }) });
      }
      return true;
    });
  const validatePlanningStartYear = (year: number, values: IProjectForm): string | true => {
    if (values.constructionEndYear && year > Number.parseInt(values.constructionEndYear, 10)) {
      return t('validation.isBefore', { value: t('validation.constructionEndYear') });
    }
    if (!values.estPlanningStart) return true;
    const updatedPlanningStart = updateYear(year, values.estPlanningStart);
    if (updatedPlanningStart && !isBefore(updatedPlanningStart, values.estPlanningEnd)) {
      return t('validation.isBefore', { value: t('validation.estPlanningEnd') });
    }
    return true;
  };

  const validateConstructionEndYear = (year: number, values: IProjectForm): string | true => {
    if (
      isUserOnlyProjectManager &&
      currentConstructionEndYear != null &&
      currentConstructionEndYear > year
    ) {
      return t('validation.userNotAllowedToChangeYearBackwards');
    }
    if (values.planningStartYear && year < Number.parseInt(values.planningStartYear, 10)) {
      return t('validation.isAfter', { value: t('validation.planningStartYear') });
    }
    if (!values.estConstructionEnd || !values.estConstructionStart) return true;
    const updatedConstructionEnd = updateYear(year, values.estConstructionEnd);
    if (updatedConstructionEnd && isBefore(updatedConstructionEnd, values.estConstructionStart)) {
      return t('validation.isAfter', { value: t('validation.estConstructionStart') });
    }
    return true;
  };

  const yearSchema = (field: 'planningStartYear' | 'constructionEndYear') =>
    yup.string().test('year-validation', function (value) {
      const { phase } = this.parent as IProjectForm;
      const phaseId = phase?.value ?? '';
      const required = phaseResolver.phasesThatNeedYearBounds.includes(phaseId);
      if (value == null || value === '') {
        return required ? this.createError({ message: requiredMessage(field) }) : true;
      }
      if (!/^\d+$/.test(value)) {
        return this.createError({ message: t('validation.wholeNumber') });
      }

      const year = Number.parseInt(value, 10);
      const minMax = validateMaxNumber(3000, t);
      if (year < minMax.min.value) {
        return this.createError({ message: minMax.min.message });
      }
      if (year > minMax.max.value) {
        return this.createError({ message: minMax.max.message });
      }

      const values = this.parent as IProjectForm;
      const result =
        field === 'planningStartYear'
          ? validatePlanningStartYear(year, values)
          : validateConstructionEndYear(year, values);
      return result === true ? true : this.createError({ message: result });
    });

  const validateScheduleYearChange = (
    formField: keyof IProjectForm,
    date: string | null,
    values: IProjectForm,
    context: IProjectFormValidationContext | undefined,
  ): string | true => {
    if (!date || (formField !== 'estPlanningStart' && formField !== 'estConstructionEnd')) {
      return true;
    }
    const yearField =
      formField === 'estPlanningStart' ? 'planningStartYear' : 'constructionEndYear';
    const yearToBeSet = date.split('.')[2];
    const state = context?.getFieldState?.(yearField);
    if (state?.isDirty || yearToBeSet === values[yearField] || !yearToBeSet) return true;
    if (formField === 'estConstructionEnd') return t('validation.constructionEndYearValidator');
    return isUserOnlyProjectManager
      ? t('validation.userIsNotAllowedToModifyPlanningStartYear')
      : t('validation.planningStartYearChangingValidator');
  };

  const validateWarrantyDate = (
    formField: keyof IProjectForm,
    date: string | null,
    values: IProjectForm,
  ): string | true => {
    if (formField !== 'estWarrantyPhaseStart' && formField !== 'estWarrantyPhaseEnd') return true;
    const yearStart = createDateToStartOfYear(values.constructionEndYear);
    if (date && values.constructionEndYear && isBefore(date, yearStart)) {
      return t('validation.isSameOrAfter', { value: t('validation.constructionEndYear') });
    }
    const getValues = createGetValues(values);
    if (formField === 'estWarrantyPhaseEnd') {
      return validateAfter(date, 'estWarrantyPhaseStart', getValues, t);
    }
    const afterConstruction = validateSameOrAfter(date, 'estConstructionEnd', getValues, t);
    if (afterConstruction !== true) return afterConstruction;
    return validateBefore(date, 'estWarrantyPhaseEnd', getValues, t);
  };

  const scheduleDateSchema = (
    field: keyof IScheduleDates,
    formField: keyof IProjectForm,
    required: (values: IProjectForm) => boolean,
  ) =>
    yup
      .string()
      .nullable()
      .test('schedule-date-validation', function (date = null) {
        const values = this.parent as IProjectForm;
        const yearResult = validateScheduleYearChange(
          formField,
          date,
          values,
          this.options.context as IProjectFormValidationContext | undefined,
        );
        if (yearResult !== true) return this.createError({ message: yearResult });
        if (required(values) && !date) {
          const labels: Partial<Record<keyof IProjectForm, string>> = {
            estPlanningStart: 'estPlanningStart',
            estPlanningEnd: 'estPlanningEnd',
            estConstructionStart: 'estConstructionStart',
            estConstructionEnd: 'estConstructionEnd',
            estWarrantyPhaseEnd: 'estWarrantyPhaseEnd',
          };
          return this.createError({ message: requiredMessage(labels[formField] ?? '') });
        }

        const dates: IScheduleDates = {
          planningStart: values.estPlanningStart,
          planningEnd: values.estPlanningEnd,
          presenceStart: values.presenceStart,
          presenceEnd: values.presenceEnd,
          visibilityStart: values.visibilityStart,
          visibilityEnd: values.visibilityEnd,
          constructionStart: values.estConstructionStart,
          constructionEnd: values.estConstructionEnd,
        };
        if (formField !== 'estWarrantyPhaseStart' && formField !== 'estWarrantyPhaseEnd') {
          const scheduleResult = validateScheduleDateOrder(field, date, dates, t);
          if (scheduleResult !== true) {
            return this.createError({ message: scheduleResult });
          }
        }

        if (formField === 'estConstructionEnd') {
          const warrantyStart = values.estWarrantyPhaseStart;
          if (date && warrantyStart && isBefore(warrantyStart, date)) {
            return this.createError({
              message: t('validation.isBefore', { value: t('validation.estWarrantyPhaseStart') }),
            });
          }
        }

        const warrantyResult = validateWarrantyDate(formField, date, values);
        return warrantyResult === true ? true : this.createError({ message: warrantyResult });
      });

  const phaseSchema = yup.mixed<IOption>().test('phase-validation', function (value) {
    const phaseId = value?.value ?? '';
    if (!phaseId) return this.createError({ message: requiredMessage('phase') });

    if (isUserOnlyProjectManager) {
      const previousIndex = getPhaseIndexByPhaseId(currentPhaseId ?? undefined, phases);
      const nextIndex = getPhaseIndexByPhaseId(phaseId, phases);
      if (previousIndex !== undefined && nextIndex !== undefined && nextIndex < previousIndex) {
        return this.createError({ message: t('validation.userNotAllowedToChangePhaseBackwards') });
      }
    }
    const values = this.parent as IProjectForm;
    if (
      (phaseId === phaseResolver.warrantyPeriodPhase || phaseId === phaseResolver.completedPhase) &&
      isBefore(getToday(), values.estConstructionEnd)
    ) {
      return this.createError({
        message: t('validation.phaseTooEarly', { value: value?.label }),
      });
    }
    if (phaseId === phaseResolver.completedPhase) {
      const warrantyEnd = values.estWarrantyPhaseEnd;
      if (warrantyEnd && isBefore(getToday(), warrantyEnd)) {
        return this.createError({ message: t('validation.completedPhaseTooEarly') });
      }
    }
    return true;
  });

  const programmedSchema = yup.mixed<boolean>().test('programmed-validation', function (value) {
    const values = this.parent as IProjectForm;
    const phaseId = values.phase?.value ?? '';
    const suspended = values.phaseDetail?.value === 'suspended';
    if (suspended) return true;
    if (
      phaseId === phaseResolver.proposalPhase ||
      phaseId === phaseResolver.designPhase ||
      !phaseId
    ) {
      return value
        ? this.createError({
            message: t('validation.requiredFalse', { field: t('validation.programmed') }),
          })
        : true;
    }
    return value
      ? true
      : this.createError({
          message: t('validation.requiredTrue', { field: t('validation.programmed') }),
        });
  });

  const responsiblePersonSchema = (field: 'personPlanning' | 'personConstruction') =>
    optionSchema(field).test('responsible-person-required', function (value) {
      const phaseId = (this.parent as IProjectForm).phase?.value ?? '';
      const required =
        field === 'personPlanning'
          ? phaseResolver.phasesThatNeedResponsiblePerson.includes(phaseId)
          : phaseResolver.phasesThatNeedConstructionPerson.includes(phaseId);
      if (required && !value?.value) {
        return this.createError({
          message: requiredMessage(field),
        });
      }
      return true;
    });

  const classRequiredSchema = (field: 'masterClass' | 'class') =>
    optionSchema(field).test('class-validation', function (value) {
      const values = this.parent as IProjectForm;
      const phaseId = values.phase?.value ?? '';
      if (phaseIdsRequiringClass.has(phaseId) && !value?.value) {
        return this.createError({ message: requiredMessage(field) });
      }
      if (field === 'masterClass' && isRestricted) {
        const selectedClass = values.subClass?.value || values.class?.value || value?.value;
        if (!canEditClass(selectedClass)) {
          return this.createError({ message: t('validation.restrictedClass') });
        }
      }
      return true;
    });

  const schema = yup
    .object({
      ...(projectMode === 'new'
        ? {
            name: textSchema(200, 'name', true),
            address: requiredText('validation.address'),
          }
        : {}),
      type: optionSchema('type', true),
      typeQualifier: optionSchema('typeQualifier', true),
      hkrId: numericTextSchema(5),
      sapProject: textSchema(15, 'sapProject'),
      description: textSchema(1000, 'description', true),
      phase: phaseSchema,
      phaseDetail: optionSchema('phaseDetail').test(
        'phase-detail-required',
        requiredMessage('phaseDetail'),
        function (value) {
          const phaseId = (this.parent as IProjectForm).phase?.value ?? '';
          return !phaseResolver.hasPhaseDetailsForPhase(phaseId) || Boolean(value?.value);
        },
      ),
      programmed: programmedSchema,
      category: optionSchema('category', true),
      priority: optionSchema('priority', true),
      planningStartYear: yearSchema('planningStartYear'),
      constructionEndYear: yearSchema('constructionEndYear'),
      estPlanningStart: scheduleDateSchema('planningStart', 'estPlanningStart', (values) =>
        phaseResolver.phasesThatNeedPlanning.includes(values.phase?.value ?? ''),
      ),
      estPlanningEnd: scheduleDateSchema('planningEnd', 'estPlanningEnd', (values) =>
        phaseResolver.phasesThatNeedPlanning.includes(values.phase?.value ?? ''),
      ),
      presenceStart: scheduleDateSchema('presenceStart', 'presenceStart', () => false),
      presenceEnd: scheduleDateSchema('presenceEnd', 'presenceEnd', () => false),
      visibilityStart: scheduleDateSchema('visibilityStart', 'visibilityStart', () => false),
      visibilityEnd: scheduleDateSchema('visibilityEnd', 'visibilityEnd', () => false),
      estConstructionStart: scheduleDateSchema(
        'constructionStart',
        'estConstructionStart',
        (values) => phaseResolver.phasesThatNeedConstruction.includes(values.phase?.value ?? ''),
      ),
      estConstructionEnd: scheduleDateSchema('constructionEnd', 'estConstructionEnd', (values) =>
        phaseResolver.phasesThatNeedConstruction.includes(values.phase?.value ?? ''),
      ),
      estWarrantyPhaseStart: scheduleDateSchema(
        'constructionStart',
        'estWarrantyPhaseStart',
        () => false,
      ),
      estWarrantyPhaseEnd: scheduleDateSchema(
        'constructionEnd',
        'estWarrantyPhaseEnd',
        (values) => values.phase?.value === phaseResolver.warrantyPeriodPhase,
      ),
      personPlanning: responsiblePersonSchema('personPlanning'),
      personConstruction: responsiblePersonSchema('personConstruction'),
      masterClass: classRequiredSchema('masterClass'),
      class: classRequiredSchema('class'),
      projectCostForecast: numericTextSchema(10, true),
      projectWorkQuantity: numericTextSchema(10, true),
      planningCostForecast: numericTextSchema(10, true),
      planningWorkQuantity: numericTextSchema(10, true),
      constructionCostForecast: numericTextSchema(10, true),
      constructionWorkQuantity: numericTextSchema(10, true),
      costForecast: yup.string().test('realized-cost-validation', function (value) {
        if (value == null || value === '') return true;
        if (value.length > 15) {
          return this.createError({ message: t('validation.maxLength', { value: 15 }) });
        }
        return /^\d+(\.0{1,2})?$/.test(value)
          ? true
          : this.createError({ message: t('validation.wholeNumber') });
      }),
      budgetOverrunReason: optionSchema('budgetOverrunReason').test(
        'other-reason-required',
        t('validation.required', { field: t('projectForm.otherBudgetOverrunReason') }),
        function (value) {
          const reason = budgetOverrunReasons.find((item) => item.id === value?.value);
          return (
            reason?.value !== 'otherReason' ||
            (this.parent as IProjectForm).otherBudgetOverrunReason !== ''
          );
        },
      ),
      otherBudgetOverrunReason: yup
        .string()
        .when('budgetOverrunReason', {
          is: (value: IOption | null) =>
            budgetOverrunReasons.find((reason) => reason.id === value?.value)?.value ===
            'otherReason',
          then: () => requiredText('projectForm.otherBudgetOverrunReason'),
        })
        .max(200, t('validation.maxLength', { value: 200 })),
    })
    .required();

  return schema as unknown as yup.ObjectSchema<IProjectForm, yup.AnyObject, IProjectForm, ''>;
};
