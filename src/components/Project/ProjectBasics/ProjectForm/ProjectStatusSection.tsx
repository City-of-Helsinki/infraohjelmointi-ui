import { FormSectionTitle, NumericTextField, SelectField } from '@/components/shared';
import { FC, memo, useMemo, useEffect } from 'react';
import { useOptions } from '@/hooks/useOptions';
import {
  Control,
  UseFormGetFieldState,
  UseFormGetValues,
  UseFormSetValue,
  UseFormTrigger,
  UseFormWatch,
  useWatch,
} from 'react-hook-form';
import { IProjectForm } from '@/interfaces/formInterfaces';
import { IOption } from '@/interfaces/common';
import { Trans } from 'react-i18next';
import RadioCheckboxField from '@/components/shared/RadioCheckboxField';
import ErrorSummary from './ErrorSummary';
import { getFieldsIfEmpty } from '@/utils/validation';
import { mapIconKey } from '@/utils/common';
import {
  getProjectPhaseDetailOptions,
  phaseDetailBelongsToPhase,
} from '@/utils/projectPhaseDetails';
import { useAppSelector } from '@/hooks/common';
import { selectProjectMode } from '@/reducers/projectSlice';
import { RootState } from '@/store';
import { Tooltip } from 'hds-react';
import { IProject } from '@/interfaces/projectInterfaces';
import useConstructionProcurementMethod from '@/hooks/useConstructionProcurementMethod';
import {
  createProjectPhaseResolver,
  getProjectPhaseRequiredFields,
} from '@/utils/projectValidationRules';

interface IProjectStatusSectionProps {
  project: IProject | null;
  getValues: UseFormGetValues<IProjectForm>;
  setValue: UseFormSetValue<IProjectForm>;
  watch: UseFormWatch<IProjectForm>;
  getFieldProps: (name: string) => {
    name: string;
    label: string;
    control: Control<IProjectForm>;
  };
  control: Control<IProjectForm>;
  constructionEndYear: number | null | undefined;
  isInputDisabled: boolean;
  isUserOnlyProjectManager: boolean;
  isUserOnlyViewer: boolean;
  getFieldState: UseFormGetFieldState<IProjectForm>;
  trigger: UseFormTrigger<IProjectForm>;
  useWatchField: (
    name: keyof IProjectForm,
    control: Control<IProjectForm>,
  ) => IProjectForm[keyof IProjectForm];
}

const ProjectStatusSection: FC<IProjectStatusSectionProps> = ({
  getFieldProps,
  getValues,
  setValue,
  watch,
  control,
  isInputDisabled,
  isUserOnlyProjectManager,
  isUserOnlyViewer,
  getFieldState,
  trigger,
  useWatchField,
}) => {
  const phases = useOptions('phases');
  const allPhaseDetails = useAppSelector((state: RootState) => state.lists.projectPhaseDetails);
  const categories = useOptions('categories');
  const priorities = useOptions('priorities').toReversed(); // Higher priority first

  const watchedPhase = useWatchField('phase', control) as IOption | undefined;
  const currentPhase = watchedPhase?.value ?? '';
  const projectMode = useAppSelector(selectProjectMode);
  const phaseResolver = useMemo(
    () => createProjectPhaseResolver(phases, allPhaseDetails),
    [allPhaseDetails, phases],
  );
  const { phasesThatNeedYearBounds } = phaseResolver;

  const filteredPhaseDetails = useMemo(
    () => getProjectPhaseDetailOptions(allPhaseDetails, currentPhase),
    [allPhaseDetails, currentPhase],
  );

  const { constructionProcurementMethods, staraProcurementReasons, showStaraProcurementReason } =
    useConstructionProcurementMethod(
      watch,
      setValue,
      'constructionProcurementMethod',
      'staraProcurementReason',
    );

  // Watch all fields that are checked in phaseRequirements so the ErrorSummary updates live
  const watchedRequiredFields = useWatch({
    control,
    name: [
      'planningStartYear',
      'constructionEndYear',
      'estPlanningStart',
      'estConstructionEnd',
      'category',
      'masterClass',
      'class',
      'address',
      'phaseDetail',
      'estPlanningEnd',
      'personPlanning',
      'estConstructionStart',
      'personConstruction',
    ],
  });

  useEffect(() => {
    const currentDetail = getValues('phaseDetail');
    if (currentDetail?.value) {
      if (!phaseDetailBelongsToPhase(allPhaseDetails, currentDetail.value, currentPhase)) {
        setValue('phaseDetail', { value: '', label: '' }, { shouldDirty: true });
      }
    }
  }, [currentPhase, allPhaseDetails, getValues, setValue]);

  // Re-run phaseDetail's validation whenever phase changes so stale errors
  // are cleared once phaseDetail is no longer required
  useEffect(() => {
    if (getFieldState('phaseDetail').invalid) {
      trigger('phaseDetail');
    }
  }, [currentPhase, filteredPhaseDetails.length, getFieldState, trigger]);

  useEffect(() => {
    if (!showStaraProcurementReason && getValues('staraProcurementReason')?.value) {
      setValue('staraProcurementReason', { value: '', label: '' }, { shouldDirty: true });
    }
  }, [showStaraProcurementReason, getValues, setValue]);

  // Computed live from watched values — updates whenever a field is filled or cleared
  const phaseRequirements = useMemo(() => {
    const phase = getValues('phase').value;
    const fieldsIfEmpty = (fields: Array<string>) => getFieldsIfEmpty(fields, getValues);
    return fieldsIfEmpty(
      getProjectPhaseRequiredFields({
        phaseId: phase,
        projectMode,
        phaseResolver,
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    getValues,
    projectMode,
    phaseResolver,
    // watchedRequiredFields causes recomputation when any of the watched fields change
    watchedRequiredFields,
  ]);

  const isPhaseDetailsDisabled = useMemo(() => {
    return filteredPhaseDetails.length === 0;
  }, [filteredPhaseDetails]);

  const iconKey = mapIconKey(watchedPhase?.label ?? '');

  return (
    <div className="w-full" id="basics-status-section">
      <FormSectionTitle {...getFieldProps('status')} />
      <div className="form-row">
        <div className="form-col-xl">
          <SelectField
            {...getFieldProps('phase')}
            options={phases}
            required
            iconKey={iconKey}
            shouldUpdateIcon={true}
            readOnly={isUserOnlyViewer}
          />
        </div>
        <div className="form-col-xl">
          <SelectField
            {...getFieldProps('phaseDetail')}
            options={filteredPhaseDetails}
            disabled={isPhaseDetailsDisabled}
            required={filteredPhaseDetails.length > 0}
            readOnly={isUserOnlyViewer}
          />
        </div>
      </div>
      <div className="form-row">
        <div className="form-col-xl">
          <SelectField
            {...getFieldProps('constructionProcurementMethod')}
            options={constructionProcurementMethods}
            readOnly={isUserOnlyViewer}
            clearable
          />
        </div>
        {showStaraProcurementReason && (
          <div className="form-col-xl">
            <SelectField
              {...getFieldProps('staraProcurementReason')}
              options={staraProcurementReasons}
              readOnly={isUserOnlyViewer}
              clearable
            />
          </div>
        )}
      </div>
      {/* Error summary since phase has many requirements  */}
      {phaseRequirements.length > 0 && (
        <div className="form-row">
          <div className="error-summary-col">
            <ErrorSummary fields={phaseRequirements} />
          </div>
        </div>
      )}

      <div className="form-row">
        <RadioCheckboxField
          {...getFieldProps('programmed')}
          disabled={isInputDisabled}
          readOnly={isUserOnlyViewer}
        />
      </div>
      <div className="form-row">
        <div className="form-col-md">
          <NumericTextField
            {...getFieldProps('planningStartYear')}
            required={phasesThatNeedYearBounds.includes(currentPhase)}
            disabled={isInputDisabled || isUserOnlyViewer}
            stripLeadingZeros={false}
          />
        </div>
      </div>
      <div className="form-row">
        <div className="form-col-md">
          <NumericTextField
            {...getFieldProps('constructionEndYear')}
            required={phasesThatNeedYearBounds.includes(currentPhase)}
            disabled={isUserOnlyViewer || (isUserOnlyProjectManager ? false : isInputDisabled)}
            stripLeadingZeros={false}
          />
        </div>
      </div>
      <div className="form-row">
        <RadioCheckboxField {...getFieldProps('louhi')} readOnly={isUserOnlyViewer} />
      </div>
      <div className="form-row">
        <RadioCheckboxField {...getFieldProps('gravel')} readOnly={isUserOnlyViewer} />
      </div>
      <div className="form-row">
        <div className="form-col-xl">
          <SelectField
            {...getFieldProps('category')}
            options={categories}
            required
            disabled={isInputDisabled}
            readOnly={isUserOnlyViewer}
            clearable
            tooltip={
              <Tooltip>
                <Trans
                  i18nKey="projectForm.categoryTooltip"
                  components={{ p: <p />, strong: <strong /> }}
                />
              </Tooltip>
            }
          />
        </div>
      </div>
      <div className="form-row">
        <RadioCheckboxField
          {...getFieldProps('effectHousing')}
          disabled={isInputDisabled}
          readOnly={isUserOnlyViewer}
        />
      </div>
      <div className="form-row">
        <div className="form-col-xl">
          <SelectField
            {...getFieldProps('priority')}
            options={priorities}
            disabled={isInputDisabled}
            readOnly={isUserOnlyViewer}
            required
            clearable
            tooltip={
              <Tooltip>
                <Trans
                  i18nKey="projectForm.priorityTooltip"
                  components={{ p: <p />, strong: <strong /> }}
                />
              </Tooltip>
            }
          />
        </div>
      </div>
    </div>
  );
};

export default memo(ProjectStatusSection);
