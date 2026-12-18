import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { FormSectionTitle, TextField } from '@/components/shared';
import { useProjectProgrammeTooltip } from '@/hooks/useProjectProgrammeTooltip';
import TextAreaField from '@/components/shared/TextAreaField';
import {
  getFieldPropsForProjectProgrammeForm,
  getRequiredFieldNames,
} from '@/utils/projectProgrammeUtils';

interface IBasicInfoSectionProps {
  briefProgramme: boolean;
}

export const BASIC_INFO_BRIEF_FIELDS = [
  { field: 'projectName' },
  { field: 'district' },
  { field: 'projectProgrammeCompiler' },
  { field: 'personsInvolved', required: false },
  { field: 'estimatedCosts' },
  { field: 'inspector', required: false },
  { field: 'summary' },
] as const;

export const BASIC_INFO_FULL_FIELDS = [
  { field: 'projectName' },
  { field: 'district' },
  { field: 'projectProgrammeCompiler' },
  { field: 'personsInvolved' },
  { field: 'inspector', required: false },
  { field: 'summary' },
  { field: 'strategyGoals' },
  { field: 'costClass' },
  { field: 'projectSize' },
  { field: 'risks' },
  { field: 'studyAndPlanningNeeds' },
  { field: 'planningAndImplementationFeasibility' },
  { field: 'specialConsiderations', required: false },
  { field: 'otherConsiderations', required: false },
] as const;

function BasicInfoSection({ briefProgramme }: Readonly<IBasicInfoSectionProps>) {
  const { t } = useTranslation();
  const tooltip = useProjectProgrammeTooltip();
  const requiredFields = getRequiredFieldNames(
    briefProgramme ? BASIC_INFO_BRIEF_FIELDS : BASIC_INFO_FULL_FIELDS,
  );
  const isRequired = (field: string) => requiredFields.includes(field);

  return (
    <div className="mb-12" data-testid="project-programme-basic-info-form">
      <FormSectionTitle
        name="projectProgrammeBasicInfo"
        label="projectProgrammeForm.basicInfoSectionTitle"
      />
      <p className="mb-8">{t('projectProgrammeForm.requiredSectionHelperText')}</p>
      <TextField
        {...getFieldPropsForProjectProgrammeForm('basicInfo.projectName')}
        size="full"
        required={isRequired('projectName')}
      />
      <div className="flex w-full gap-6">
        <div className="flex-1">
          <TextField
            {...getFieldPropsForProjectProgrammeForm('basicInfo.district')}
            size="full"
            required={isRequired('district')}
          />
        </div>
        <div className="flex-1">
          <TextField
            {...getFieldPropsForProjectProgrammeForm('basicInfo.projectProgrammeCompiler')}
            size="full"
            required={isRequired('projectProgrammeCompiler')}
          />
        </div>
      </div>
      <TextField
        {...getFieldPropsForProjectProgrammeForm('basicInfo.personsInvolved')}
        size="full"
        required={isRequired('personsInvolved')}
      />
      {briefProgramme && (
        <TextField
          {...getFieldPropsForProjectProgrammeForm('basicInfo.estimatedCosts')}
          size="full"
          required={isRequired('estimatedCosts')}
        />
      )}
      <TextField {...getFieldPropsForProjectProgrammeForm('basicInfo.inspector')} size="full" />
      <TextAreaField
        {...getFieldPropsForProjectProgrammeForm('basicInfo.summary')}
        required={isRequired('summary')}
        tooltip={tooltip('summary')}
      />
      {!briefProgramme && (
        <>
          <TextAreaField
            {...getFieldPropsForProjectProgrammeForm('basicInfo.strategyGoals')}
            required={isRequired('strategyGoals')}
            tooltip={tooltip('strategyGoals')}
          />
          <TextAreaField
            {...getFieldPropsForProjectProgrammeForm('basicInfo.costClass')}
            required={isRequired('costClass')}
            tooltip={tooltip('costClass')}
          />
          <TextField
            {...getFieldPropsForProjectProgrammeForm('basicInfo.projectSize')}
            size="full"
            required={isRequired('projectSize')}
          />
          <TextAreaField
            {...getFieldPropsForProjectProgrammeForm('basicInfo.risks')}
            required={isRequired('risks')}
            tooltip={tooltip('risks')}
          />
          <TextAreaField
            {...getFieldPropsForProjectProgrammeForm('basicInfo.studyAndPlanningNeeds')}
            required={isRequired('studyAndPlanningNeeds')}
            tooltip={tooltip('studyAndPlanningNeeds')}
          />
          <TextAreaField
            {...getFieldPropsForProjectProgrammeForm(
              'basicInfo.planningAndImplementationFeasibility',
            )}
            required={isRequired('planningAndImplementationFeasibility')}
            tooltip={tooltip('planningAndImplementationFeasibility')}
          />
          <TextAreaField
            {...getFieldPropsForProjectProgrammeForm('basicInfo.specialConsiderations')}
            tooltip={tooltip('specialConsiderations')}
          />
          <TextAreaField
            {...getFieldPropsForProjectProgrammeForm('basicInfo.otherConsiderations')}
            tooltip={tooltip('otherConsiderations')}
          />
        </>
      )}
    </div>
  );
}

export default memo(BasicInfoSection);
