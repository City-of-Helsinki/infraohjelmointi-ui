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
import { useAppSelector } from '@/hooks/common';
import { selectIsProjectSaving } from '@/reducers/projectSlice';
import TextAreaField from '@/components/shared/TextAreaField';
import RadioCheckboxField from '@/components/shared/RadioCheckboxField';
import { Option } from 'hds-react';
import { selectProjectSapCosts } from '@/api/sapCostsApi';
import { IProject } from '@/interfaces/projectInterfaces';
import { ISapCost } from '@/interfaces/sapCostsInterfaces';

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
  const { masterClasses, classes, subClasses } = classOptions;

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

  const renderSelectField = (
    name: string,
    options: Option[],
    size: 'full' | 'lg' | undefined,
    shouldTranslate: boolean,
    userIsProjectManager?: boolean,
    required?: boolean,
  ) => (
    <SelectField
      {...getFieldProps(name)}
      options={options}
      size={size}
      shouldTranslate={shouldTranslate}
      required={required}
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
            disabled={isUserOnlyViewer || !isOtherBudgetOverrunReasonSelected}
          />
        </div>
      </div>
    </div>
  );
};

export default memo(ProjectFinancialSection);
