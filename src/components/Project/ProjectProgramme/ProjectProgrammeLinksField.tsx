import { memo } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, ButtonVariant, IconPlus, Link } from 'hds-react';
import LinkField from '@/components/shared/LinkField';
import TextAreaField from '@/components/shared/TextAreaField';
import type { IProjectProgrammeForm } from '@/interfaces/projectProgrammeInterfaces';
import { toSafeUrl } from '@/utils/urlUtils';
import { ProjectProgrammeSectionId } from './sections/projectProgrammeSections';
import { FormMode } from '@/interfaces/formInterfaces';

interface IProjectProgrammeLinksFieldProps {
  section: ProjectProgrammeSectionId;
  mode?: FormMode;
}

function ProjectProgrammeLinksField({
  section,
  mode = 'edit',
}: Readonly<IProjectProgrammeLinksFieldProps>) {
  const { t } = useTranslation();
  const { control, getValues } = useFormContext<IProjectProgrammeForm>();
  const { fields, append } = useFieldArray({
    control,
    name: `${section}.links`,
    keyName: 'formId',
  });
  const linksWithValue = fields.filter((field) => field.value);

  if (linksWithValue.length === 0 && mode === 'view') {
    return null;
  }

  return (
    <>
      <div className="input-wrapper" id="projectProgrammeLinksTitle">
        <h4 className="text-heading-s">{t('projectProgrammeForm.links')}</h4>
      </div>
      {fields.map((field, index) => {
        if (mode === 'view') {
          const href = toSafeUrl(field.value);
          return field.value ? (
            <div key={field.formId} className="mb-4">
              {href ? (
                <Link href={href} external openInNewTab={href.startsWith('http')}>
                  {field.value}
                </Link>
              ) : (
                <span>{field.value}</span>
              )}
              {field.description && <p className="whitespace-pre-wrap">{field.description}</p>}
            </div>
          ) : null;
        }

        return (
          <div key={field.formId}>
            <LinkField<IProjectProgrammeForm>
              name={`${section}.links.${index}.value`}
              label={`${t('projectProgrammeForm.linkLabel')} ${index + 1}`}
            />
            <TextAreaField
              name={`${section}.links.${index}.description`}
              label={t('projectProgrammeForm.linkDescription', {
                linkNumber: index + 1,
              })}
              rules={{
                validate: (value) =>
                  !value?.trim() ||
                  !!getValues(`${section}.links.${index}.value`)?.trim() ||
                  t('projectProgrammeForm.linkRequiredForDescription'),
              }}
            />
          </div>
        );
      })}
      {mode === 'edit' && (
        <div className="input-wrapper" id="projectProgrammeAddLinkButton">
          <Button
            type="button"
            variant={ButtonVariant.Secondary}
            iconStart={<IconPlus />}
            onClick={() => append({ value: '', description: '' })}
          >
            {t('projectProgrammeForm.addNewLink')}
          </Button>
        </div>
      )}
    </>
  );
}

export default memo(ProjectProgrammeLinksField);
