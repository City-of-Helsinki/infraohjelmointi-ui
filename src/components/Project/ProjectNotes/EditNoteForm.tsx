import { Button, ButtonVariant, IconPenLine, Dialog, TextArea } from 'hds-react';
import { FC, memo, useCallback, useState } from 'react';
import { INote } from '@/interfaces/noteInterfaces';
import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import useProjectNoteForm from '@/forms/useNoteForm';
import DialogWrapper from '@/components/shared/DialogWrapper';
import { IProjectNoteForm } from '@/interfaces/formInterfaces';
import { usePatchNoteMutation } from '@/api/notesApi';
import FileInput from '@/components/shared/FileInput';
import usePostNoteImages from './usePostNoteImages';

interface IProjectEditNoteFormProps {
  isOpen: boolean;
  note: INote;
  close: () => void;
}

const ProjectEditNoteForm: FC<IProjectEditNoteFormProps> = ({ isOpen, close, note }) => {
  const { Content, ActionButtons } = Dialog;
  const { formMethods } = useProjectNoteForm(note);
  const { t } = useTranslation();
  const [patchNote] = usePatchNoteMutation();
  const [files, setFiles] = useState<File[] | null>(null);
  const { postImages } = usePostNoteImages();

  const { handleSubmit, control } = formMethods;

  const onSubmit = useCallback(
    async (form: IProjectNoteForm) => {
      await patchNote({ content: form.content, id: form.id });
      await postImages(form.id, files);
      setFiles(null);
      close();
    },
    [close, patchNote, postImages, files],
  );

  return (
    <DialogWrapper
      isOpen={isOpen}
      name="edit-note"
      title={t('editNote')}
      icon={<IconPenLine aria-hidden="true" />}
      size="l"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Content>
          <div className="mb-6">
            <Controller
              name="content"
              control={control}
              render={({ field, fieldState: { error } }) => (
                <TextArea
                  {...field}
                  id="textarea"
                  label={t('writeNote')}
                  data-testid="edit-note-textarea"
                  invalid={!!error}
                  errorText={error?.message}
                  aria-invalid={!!error}
                  required
                />
              )}
            />
          </div>
          <FileInput id="note-file-input" handleChange={setFiles} />
        </Content>
        <ActionButtons>
          <Button type="submit" data-testid="edit-note-save">
            {t('save')}
          </Button>
          <Button onClick={close} variant={ButtonVariant.Secondary}>
            {t('cancel')}
          </Button>
        </ActionButtons>
      </form>
    </DialogWrapper>
  );
};

export default memo(ProjectEditNoteForm);
