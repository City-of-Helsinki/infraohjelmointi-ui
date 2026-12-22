import { IProjectHeaderForm } from '@/interfaces/formInterfaces';
import { TextInput, IconPenLine } from 'hds-react';
import { FC, MouseEvent, useCallback, useState } from 'react';
import { Control, Controller, UseFormTrigger } from 'react-hook-form';
import { IconButton } from '../../shared';
import './styles.css';
import { useAppSelector } from '@/hooks/common';
import { selectProjectMode } from '@/reducers/projectSlice';
import { useTranslation } from 'react-i18next';
import { selectUser } from '@/reducers/authSlice';
import { isUserOnlyViewer } from '@/utils/userRoleHelpers';

interface IProjectNameFormProps {
  control: Control<IProjectHeaderForm>;
  trigger: UseFormTrigger<IProjectHeaderForm>;
  /** Read-only even for an editing role, e.g. a restricted programmer outside their classes */
  isReadOnly?: boolean;
}

const ProjectNameForm: FC<IProjectNameFormProps> = ({ control, trigger, isReadOnly = false }) => {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const projectMode = useAppSelector(selectProjectMode);
  const user = useAppSelector(selectUser);
  const isOnlyViewer = isUserOnlyViewer(user) || isReadOnly;
  const handleSetEditing = useCallback(
    async (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      if (editing && !(await trigger('name'))) return;
      setEditing(!editing);
    },
    [editing, trigger],
  );

  return (
    <div className="project-name-form">
      <div>
        {/* Name */}
        <Controller
          name="name"
          control={control}
          render={({ field, fieldState }) =>
            editing ? (
              <TextInput
                id={field.name}
                {...field}
                className="mb-[var(--spacing-m)] w-80"
                placeholder={t('name') ?? ''}
                aria-label="project-name"
                invalid={Boolean(fieldState.error)}
                errorText={fieldState.error?.message}
              />
            ) : (
              <h3 className="text-heading-m text-white">
                {projectMode === 'new' ? t(`newProject`) : field.value}
              </h3>
            )
          }
        />
        {/* Address */}
        <Controller
          name="address"
          control={control}
          render={({ field, fieldState }) =>
            editing ? (
              <TextInput
                id={field.name}
                {...field}
                className="mb-[var(--spacing-m)]"
                placeholder={t('address') ?? ''}
                aria-label="project-address"
                invalid={Boolean(fieldState.error)}
                errorText={fieldState.error?.message}
              />
            ) : (
              <p className="text-white">{field.value}</p>
            )
          }
        />
        {/* Postal Code */}
        <Controller
          name="postalCode"
          control={control}
          render={({ field }) =>
            editing ? (
              <TextInput
                id={field.name}
                {...field}
                className="mb-[var(--spacing-m)]"
                placeholder={t('projectForm.postalCode') ?? ''}
                aria-label="project-postal-code"
              />
            ) : (
              <p className="text-white">{field.value}</p>
            )
          }
        />
        {/* City */}
        <Controller
          name="city"
          control={control}
          render={({ field }) =>
            editing ? (
              <TextInput
                id={field.name}
                {...field}
                placeholder={t('projectForm.city') ?? ''}
                aria-label="project-city"
              />
            ) : (
              <p className="text-white">{field.value}</p>
            )
          }
        />
      </div>
      {!isOnlyViewer && (
        <IconButton
          onClick={handleSetEditing}
          icon={IconPenLine}
          disabled={projectMode === 'new'}
          color="white"
          label="edit-project-name"
        />
      )}
    </div>
  );
};

export default ProjectNameForm;
