import { FormSectionTitle } from '@/components/shared';
import { FC, memo, useMemo } from 'react';
import { useOptions } from '@/hooks/useOptions';
import { Control, useWatch } from 'react-hook-form';
import { IProjectForm } from '@/interfaces/formInterfaces';
import { useTranslation } from 'react-i18next';
import { Fieldset } from 'hds-react';
import DateField from '@/components/shared/DateField';
import { createProjectPhaseResolver } from '@/utils/projectValidationRules';

interface IProjectScheduleSectionProps {
  control: Control<IProjectForm>;
  getFieldProps: (name: string) => {
    name: string;
    label: string;
    control: Control<IProjectForm>;
  };
  isUserOnlyViewer: boolean;
}

const ProjectScheduleSection: FC<IProjectScheduleSectionProps> = ({
  control,
  getFieldProps,
  isUserOnlyViewer,
}) => {
  const { t } = useTranslation();

  const phases = useOptions('phases');

  const phaseResolver = useMemo(() => createProjectPhaseResolver(phases), [phases]);
  const { phasesThatNeedPlanning, phasesThatNeedConstruction, warrantyPeriodPhase } = phaseResolver;

  const currentPhase = useWatch({
    control,
    name: 'phase',
  })?.value;

  return (
    <div className="w-full" id="basics-schedule-section">
      <FormSectionTitle {...getFieldProps('schedule')} />
      <Fieldset heading={t('projectForm.planning')} className="w-full" id="planning">
        <div className="form-row">
          <div className="form-col-md">
            <DateField
              {...getFieldProps('estPlanningStart')}
              required={phasesThatNeedPlanning.includes(currentPhase)}
              disabled={isUserOnlyViewer}
            />
          </div>
          <div className="form-col-md">
            <DateField
              {...getFieldProps('estPlanningEnd')}
              required={phasesThatNeedPlanning.includes(currentPhase)}
              disabled={isUserOnlyViewer}
            />
          </div>
        </div>
        <div className="form-row">
          <div className="form-col-md">
            <DateField {...getFieldProps('presenceStart')} disabled={isUserOnlyViewer} />
          </div>
          <div className="form-col-md">
            <DateField {...getFieldProps('presenceEnd')} disabled={isUserOnlyViewer} />
          </div>
        </div>
        <div className="form-row">
          <div className="form-col-md">
            <DateField {...getFieldProps('visibilityStart')} disabled={isUserOnlyViewer} />
          </div>
          <div className="form-col-md">
            <DateField {...getFieldProps('visibilityEnd')} disabled={isUserOnlyViewer} />
          </div>
        </div>
      </Fieldset>
      <Fieldset heading={t('projectForm.construction')} className="w-full" id="construction">
        <div className="form-row">
          <div className="form-col-md">
            <DateField
              {...getFieldProps('estConstructionStart')}
              disabled={isUserOnlyViewer}
              required={phasesThatNeedConstruction.includes(currentPhase)}
            />
          </div>
          <div className="form-col-md">
            <DateField
              {...getFieldProps('estConstructionEnd')}
              disabled={isUserOnlyViewer}
              required={phasesThatNeedConstruction.includes(currentPhase)}
            />
          </div>
        </div>
      </Fieldset>
      <Fieldset heading={t('projectForm.warrantyPhase')} className="w-full" id="warranty">
        <div className="form-row">
          <div className="form-col-md">
            <DateField {...getFieldProps('estWarrantyPhaseStart')} disabled={isUserOnlyViewer} />
          </div>
          <div className="form-col-md">
            <DateField
              {...getFieldProps('estWarrantyPhaseEnd')}
              disabled={isUserOnlyViewer}
              required={currentPhase === warrantyPeriodPhase}
            />
          </div>
        </div>
      </Fieldset>
    </div>
  );
};

export default memo(ProjectScheduleSection);
