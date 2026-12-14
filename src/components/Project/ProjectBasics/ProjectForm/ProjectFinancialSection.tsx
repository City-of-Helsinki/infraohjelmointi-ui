import { FormSectionTitle, ListField, NumericTextField, SelectField } from '@/components/shared';
import { FC, memo, useCallback, useEffect, useMemo } from 'react';
import { useOptions } from '@/hooks/useOptions';
import {
  Control,
  FieldPath,
  UseFormGetValues,
  UseFormSetValue,
  UseFormTrigger,
  UseFormWatch,
} from 'react-hook-form';
import { IProjectForm } from '@/interfaces/formInterfaces';
import { IOption } from '@/interfaces/common';
import { validateMaxLength, validateNumericString } from '@/utils/validation';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/hooks/common';
import { selectIsProjectSaving } from '@/reducers/projectSlice';
import TextAreaField from '@/components/shared/TextAreaField';
import RadioCheckboxField from '@/components/shared/RadioCheckboxField';
import { Option } from 'hds-react';
import { selectProjectSapCosts } from '@/api/sapCostsApi';
import { IProject } from '@/interfaces/projectInterfaces';
import { ISapCost } from '@/interfaces/sapCostsInterfaces';
import useRestrictedClassAccess from '@/hooks/useRestrictedClassAccess';

interface IProjectFinancialSectionProps {
  project: IProject | null;
  control: Control<IProjectForm>;
  getValues: UseFormGetValues<IProjectForm>;
  watch: UseFormWatch<IProjectForm>;
  setValue: UseFormSetValue<IProjectForm>;
  trigger: UseFormTrigger<IProjectForm>;
  getFieldProps: (name: string) => {
    name: string;
    label: string;
    control: Control<IProjectForm>;
  };
  classOptions: {
    masterClasses: Option[];
    classes: Option[];
    subClasses: Option[];
  };
  isInputDisabled: boolean;
  isUserOnlyViewer: boolean;
}
const ProjectFinancialSection: FC<IProjectFinancialSectionProps> = ({
  project,
  getValues,
  getFieldProps,
  watch,
  setValue,
  trigger,
  classOptions,
  isInputDisabled,
  isUserOnlyViewer,
}) => {
  const { t } = useTranslation();

  const { masterClasses, classes, subClasses } = classOptions;
  const { isRestricted, canEditClass } = useRestrictedClassAccess();

  const isSaving = useAppSelector(selectIsProjectSaving);
  const sapCosts = useAppSelector((state) =>
    selectProjectSapCosts(state, new Date().getFullYear()),
  );

  const currentYearsSapValues = project?.currentYearsSapValues;
  const currentYearSapValues = useMemo(() => {
    if (currentYearsSapValues) {
      const filteredSapValues = currentYearsSapValues
        .filter((value): value is ISapCost & { project_id: string } => value.project_id != null)
        .map((value) => ({
          id: value.project_id,
          year: value.year,
          sap_id: value.id,
          project_task_costs: value.project_task_costs,
          project_task_commitments: value.project_task_commitments,
          production_task_costs: value.production_task_costs,
          production_task_commitments: value.production_task_commitments,
        }));
      return filteredSapValues.length > 0 ? filteredSapValues[0] : null;
    }
    return null;
  }, [currentYearsSapValues]);

  const getSapProps = useCallback(
    () => ({
      sapCosts: project ? sapCosts[project?.id] : null,
      sapCurrentYear: project ? currentYearSapValues : null,
    }),
    [project, sapCosts, currentYearSapValues],
  );

  const constructionPhases = useOptions('constructionPhases');
  const phases = useOptions('phases');
  const projectQualityLevels = useOptions('projectQualityLevels');
  const planningPhases = useOptions('planningPhases');
  const budgetOverrunReasons = useOptions('budgetOverrunReasons');

  const selectedBudgetOverrunReason = watch('budgetOverrunReason');
  const otherBudgetOverrunReason = budgetOverrunReasons.find(
    (item) => item.label === 'otherReason',
  );

  const isOtherBudgetOverrunReasonSelected =
    !!selectedBudgetOverrunReason &&
    !!otherBudgetOverrunReason &&
    selectedBudgetOverrunReason.value === otherBudgetOverrunReason.value;

  const validateBudgetOverrunReason = useMemo(
    () => ({
      validate: {
        isBudgetOverrunReasonValid: (budgetOverrunReason?: IOption) => {
          if (!budgetOverrunReason) return true;

          const mappedBudgetOverrunReason = budgetOverrunReasons.find(
            (item) => item.value === budgetOverrunReason.value,
          );
          const otherReason = getValues('otherBudgetOverrunReason');

          if (mappedBudgetOverrunReason?.label == 'otherReason' && otherReason == '') {
            return t('validation.required', { field: t('projectForm.otherBudgetOverrunReason') });
          }

          return true;
        },
      },
    }),
    [budgetOverrunReasons, getValues, t],
  );

  const validateOtherReasonField = useMemo(
    () => ({
      validate: {
        isOtherReasonFieldValid: (otherReasonField: string) => {
          const selectedReason = getValues('budgetOverrunReason');

          const budgetOverrunReason = budgetOverrunReasons.find(
            (item) => item.value === selectedReason?.value,
          );
          const isBudgetOverrunReasonOtherReason = budgetOverrunReason?.label == 'otherReason';

          if (isBudgetOverrunReasonOtherReason && otherReasonField == '') {
            return t('validation.required', { field: t('projectForm.otherBudgetOverrunReason') });
          }
          return true;
        },
      },
    }),
    [budgetOverrunReasons, getValues, t],
  );

  const budgetOverrunReasonsLoaded = budgetOverrunReasons.length > 0;

  useEffect(() => {
    // Without the options "other reason" cannot be detected, so saved values would be wiped
    if (!budgetOverrunReasonsLoaded) {
      return;
    }
    if (!isOtherBudgetOverrunReasonSelected) {
      // Clear the "other reason" text field and reset "on schedule" when "other reason" is not selected
      if (getValues('otherBudgetOverrunReason')) {
        setValue('otherBudgetOverrunReason', '', { shouldValidate: true, shouldDirty: true });
      }
      if (getValues('onSchedule') != null) {
        setValue('onSchedule', null, { shouldDirty: true });
      }
    } else if (getValues('onSchedule') == null) {
      // Set "on schedule" to true by default when "other reason" is selected
      setValue('onSchedule', true, { shouldDirty: true });
    }
  }, [budgetOverrunReasonsLoaded, isOtherBudgetOverrunReasonSelected, setValue, getValues]);

  const findPhase = useCallback(
    (value: string) => phases.find((phase) => phase.label === value)?.value ?? '',
    [phases],
  );

  const phasesRequiringClass = useMemo(
    () =>
      [
        findPhase('programming'),
        findPhase('draftInitiation'),
        findPhase('draftApproval'),
        findPhase('constructionPlan'),
        findPhase('constructionWait'),
        findPhase('constructionPreparation'),
        findPhase('construction'),
        findPhase('warrantyPeriod'),
        findPhase('completed'),
      ].filter((phase): phase is string => phase !== ''),
    [findPhase],
  );

  const currentPhase = watch('phase')?.value;

  const validateMasterClass = useMemo(
    () => ({
      validate: {
        isMasterClassValid: (masterClass?: IOption) => {
          const phase = getValues('phase').value;
          if (phasesRequiringClass.includes(phase) && !masterClass?.value) {
            return t('validation.required', { field: t('validation.masterClass') });
          }
          return true;
        },
        // Restricted programmers (IO-756) must save the project in one of their own classes
        isClassInRestrictedScope: (masterClass?: IOption) => {
          if (!isRestricted) {
            return true;
          }
          const selectedClass =
            getValues('subClass')?.value || getValues('class')?.value || masterClass?.value;
          return canEditClass(selectedClass) || t('validation.restrictedClass');
        },
      },
    }),
    [getValues, phasesRequiringClass, t, isRestricted, canEditClass],
  );

  const validateClass = useMemo(
    () => ({
      validate: {
        isClassValid: (selectedClass?: IOption) => {
          const phase = getValues('phase').value;
          if (phasesRequiringClass.includes(phase) && !selectedClass?.value) {
            return t('validation.required', { field: t('validation.class') });
          }
          return true;
        },
      },
    }),
    [getValues, phasesRequiringClass, t],
  );

  const renderSelectField = (
    name: string,
    options: Option[],
    size: 'full' | 'lg' | undefined,
    shouldTranslate: boolean,
    userIsProjectManager?: boolean,
    required?: boolean,
    rules?: { validate: Record<string, (_value?: IOption) => true | string> },
  ) => (
    <SelectField
      {...getFieldProps(name)}
      options={options}
      size={size}
      shouldTranslate={shouldTranslate}
      required={required}
      rules={rules}
      disabled={userIsProjectManager ? false : isInputDisabled}
      readOnly={isUserOnlyViewer}
      clearable
    />
  );

  const renderNumberField = (name: string, tooltip: string, hideLabel: boolean) => (
    <NumericTextField
      {...getFieldProps(name)}
      helperText={tooltip}
      hideLabel={hideLabel}
      allowZeroDecimals
      rules={validateMaxLength(10, t)}
      disabled={isUserOnlyViewer}
    />
  );

  return (
    <div className="w-full" id="basics-financials-section">
      <FormSectionTitle {...getFieldProps('financial')} />
      <div className="form-row">
        <div className="form-col-xxl">
          {renderSelectField(
            'masterClass',
            masterClasses,
            'full',
            false,
            false,
            phasesRequiringClass.includes(currentPhase),
            validateMasterClass,
          )}
        </div>
      </div>
      <div className="form-row">
        <div className="form-col-md">
          {renderSelectField(
            'class',
            classes,
            undefined,
            false,
            false,
            phasesRequiringClass.includes(currentPhase),
            validateClass,
          )}
        </div>
        <div className="form-col-md">
          {renderSelectField('subClass', subClasses, undefined, false)}
        </div>
      </div>
      <div className="form-row">
        <div className="form-col-sm">{renderNumberField('projectCostForecast', 'keur', true)}</div>
        <div className="form-col-lg">
          {renderSelectField('projectQualityLevel', projectQualityLevels, undefined, true, true)}
        </div>
        <div className="form-col-sm">{renderNumberField('projectWorkQuantity', 'm2', false)}</div>
      </div>
      <div className="form-row">
        <div className="form-col-sm">{renderNumberField('planningCostForecast', 'keur', true)}</div>
        <div className="form-col-lg">
          {renderSelectField('planningPhase', planningPhases, undefined, true, true)}
        </div>
        <div className="form-col-sm">{renderNumberField('planningWorkQuantity', 'm2', false)}</div>
      </div>
      <div className="form-row">
        <div className="form-col-sm">
          {renderNumberField('constructionCostForecast', 'keur', true)}
        </div>
        <div className="form-col-lg">
          {renderSelectField('constructionPhase', constructionPhases, undefined, true, true)}
        </div>
        <div className="form-col-sm">
          {renderNumberField('constructionWorkQuantity', 'm2', false)}
        </div>
      </div>
      <ListField
        {...getFieldProps('realizedCostLabel')}
        disabled={isInputDisabled}
        readOnly={isUserOnlyViewer}
        validateFields={(names) => trigger(names as FieldPath<IProjectForm>[])}
        fields={[
          {
            ...getFieldProps('costForecast'),
            rules: {
              ...validateMaxLength(15, t),
              ...validateNumericString(t, { allowZeroDecimals: true }),
            },
          },
          {
            ...getFieldProps('realizedCostCurrentYear'),
            ...getSapProps(),
            readOnly: true,
            isSapProject: true,
          },
          {
            ...getFieldProps('realizedCost'),
            ...getSapProps(),
            readOnly: true,
            isSapProject: true,
          },
          {
            ...getFieldProps('comittedCost'),
            ...getSapProps(),
            readOnly: true,
            isSapProject: true,
          },
          {
            ...getFieldProps('spentCost'),
            ...getSapProps(),
            readOnly: true,
            isSapProject: true,
          },
        ]}
        cancelEdit={isSaving}
      />
      <div className="form-row">
        <div className="form-col-xxl">
          <SelectField
            {...getFieldProps('budgetOverrunReason')}
            options={budgetOverrunReasons}
            rules={validateBudgetOverrunReason}
            size="full"
            disabled={isInputDisabled}
            readOnly={isUserOnlyViewer}
            clearable
          />
        </div>
        {isOtherBudgetOverrunReasonSelected && (
          <div className="form-col-md">
            <RadioCheckboxField {...getFieldProps('onSchedule')} readOnly={isUserOnlyViewer} />
          </div>
        )}
      </div>
      <div className="form-row">
        <div className="form-col-xxl">
          <TextAreaField
            {...getFieldProps('otherBudgetOverrunReason')}
            rules={{ ...validateMaxLength(200, t), ...validateOtherReasonField }}
            disabled={isUserOnlyViewer || !isOtherBudgetOverrunReasonSelected}
          />
        </div>
      </div>
    </div>
  );
};

export default memo(ProjectFinancialSection);
