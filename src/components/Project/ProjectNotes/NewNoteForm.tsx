import useProjectNoteForm from '@/forms/useNoteForm';
import { IProjectNoteForm } from '@/interfaces/formInterfaces';
import { INoteRequest } from '@/interfaces/noteInterfaces';
import { Button, ButtonSize, TextArea } from 'hds-react';
import { memo, useCallback, useState } from 'react';
import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { usePostNoteMutation } from '@/api/notesApi';
import FileInput from '@/components/shared/FileInput';
import usePostNoteImages from './usePostNoteImages';

const ProjectNewNoteForm = () => {
  const { formMethods, formValues } = useProjectNoteForm();
  const { t } = useTranslation();
  const {
    handleSubmit,
    control,
    reset,
    formState: { isDirty },
  } = formMethods;
  const [postNote] = usePostNoteMutation();
  const [files, setFiles] = useState<File[] | null>(null);
  const { postImages, isPostingNoteImage } = usePostNoteImages();

  const onSubmit = useCallback(
    async (form: IProjectNoteForm) => {
      try {
        const note = await postNote(form as INoteRequest).unwrap();
        await postImages(note.id, files);
        reset(formValues);
        setFiles(null);
      } catch (e) {
        console.log('Error posting note: ', e);
      }
    },
    [formValues, reset, postNote, postImages, files],
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="new-note-form-container">
        <div className="mb-6 w-full" data-testid="new-note-textarea">
          <Controller
            name="content"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <TextArea
                {...field}
                id="textarea"
                label={t('writeNote')}
                invalid={!!error}
                errorText={error?.message}
                aria-invalid={!!error}
                aria-required="true"
              />
            )}
          />
        </div>
        {isPostingNoteImage ? null : <FileInput id="note-file-input" handleChange={setFiles} />}
        <Button size={ButtonSize.Small} type="submit" disabled={!isDirty}>
          {t('save')}
        </Button>
      </div>
    </form>
  );
};

export default memo(ProjectNewNoteForm);
