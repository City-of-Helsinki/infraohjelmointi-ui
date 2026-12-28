import { FormSectionTitle, NumericTextField, SelectField, TextField } from '@/components/shared';
import TextAreaField from '@/components/shared/TextAreaField';
import { IProject } from '@/interfaces/projectInterfaces';
import { FC, memo } from 'react';
import { useOptions } from '@/hooks/useOptions';
import { Control, UseFormGetValues, UseFormWatch } from 'react-hook-form';
import { IProjectForm } from '@/interfaces/formInterfaces';
import { useTranslation } from 'react-i18next';
import { ProjectHashTags } from './ProjectHashTags';
import { useAppSelector } from '@/hooks/common';
import { selectProjectMode } from '@/reducers/projectSlice';

interface IProjectInfoSectionProps {
  project: IProject | null;
  control: Control<IProjectForm>;
  getFieldProps: (name: string) => {
    name: string;
    label: string;
    control: Control<IProjectForm>;
  };
  getValues: UseFormGetValues<IProjectForm>;
  watch: UseFormWatch<IProjectForm>;
  isInputDisabled: boolean;
  projectMode: 'edit' | 'new';
  isUserOnlyViewer: boolean;
}

const ProjectInfoSection: FC<IProjectInfoSectionProps> = ({
  project,
  getFieldProps,
  control,
  isInputDisabled,
  isUserOnlyViewer,
  watch,
}) => {
  const types = useOptions('types');
  const typeQualifiers = useOptions('typeQualifiers');
  const { t } = useTranslation();
  const projectMode = useAppSelector(selectProjectMode);

  const address = watch('address');
  const postalCode = watch('postalCode');
  const city = watch('city');
  const showPostalCodeInfo = address && !postalCode;
  const showCityInfo = address && !city;

  return (
    <div className="w-full" id="basics-info-section">
      <FormSectionTitle {...getFieldProps('basics')} />
      <div className="form-row">
        <div className="form-col-xl">
          {projectMode === 'new' && (
            <TextField {...getFieldProps('name')} required disabled={isUserOnlyViewer} />
          )}
          <SelectField
            {...getFieldProps('type')}
            options={types}
            disabled={isInputDisabled}
            required
            readOnly={isUserOnlyViewer}
          />
        </div>
        <div className="form-col-xl">
          <NumericTextField
            {...getFieldProps('hkrId')}
            disabled={isInputDisabled || isUserOnlyViewer}
            stripLeadingZeros={false}
          />
        </div>
      </div>
      <div className="form-row">
        <div className="form-col-xl">
          <SelectField
            {...getFieldProps('typeQualifier')}
            options={typeQualifiers}
            required
            readOnly={isUserOnlyViewer}
          />
        </div>
        <div className="form-col-xl">
          <TextField
            {...getFieldProps('sapProject')}
            control={control}
            disabled={isInputDisabled || isUserOnlyViewer}
          />
        </div>
      </div>
      <div className="form-row">
        <div className="form-col-xl">
          <TextAreaField
            testId="project-form-description"
            {...getFieldProps('description')}
            size="l"
            required
            disabled={isUserOnlyViewer}
          />
        </div>
      </div>
      {projectMode === 'new' && (
        <>
          <div className="form-row">
            <div className="form-col-xl">
              <TextField {...getFieldProps('address')} required disabled={isUserOnlyViewer} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-col-xl">
              <TextField
                {...getFieldProps('postalCode')}
                disabled={isUserOnlyViewer}
                infoText={showPostalCodeInfo ? t('projectForm.noPostalCodeFound') : undefined}
              />
            </div>
            <div className="form-col-xl">
              <TextField
                {...getFieldProps('city')}
                disabled={isUserOnlyViewer}
                infoText={showCityInfo ? t('projectForm.noCityFound') : undefined}
              />
            </div>
          </div>
        </>
      )}
      <div className="form-row">
        <ProjectHashTags
          name="hashTags"
          label={'projectForm.hashTags'}
          control={control}
          project={project}
          projectMode={projectMode}
          readOnly={isUserOnlyViewer}
          watch={watch}
        />
      </div>
    </div>
  );
};

export default memo(ProjectInfoSection);
