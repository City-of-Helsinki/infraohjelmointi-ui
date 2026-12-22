import { useAppSelector } from '@/hooks/common';
import { t } from 'i18next';
import { Button, ButtonVariant, IconCross, Dialog, TextArea } from 'hds-react';
import './styles.css';
import { selectUser } from '@/reducers/authSlice';
import { usePostCoordinatorNoteMutation } from '@/api/coordinatorNotesApi';
import { requiredText } from '@/utils/yupValidation';
import { yupResolver } from '@hookform/resolvers/yup';
import { Controller, Resolver, useForm } from 'react-hook-form';
import * as yup from 'yup';

const coordinatorNoteSchema = yup.object({
  content: requiredText('note'),
});

interface ICoordinatorNoteFormValues {
  content: string;
}

interface ICoordinatorNotesDialogProps {
  isOpen: boolean;
  name: string;
  id: string;
  selectedYear: number | null;
  onClose: () => void;
}

export const CoordinatorNotesDialog = ({
  isOpen,
  name,
  id,
  selectedYear,
  onClose,
}: ICoordinatorNotesDialogProps) => {
  const user = useAppSelector(selectUser);
  const [postCoordinatorNote] = usePostCoordinatorNoteMutation();
  const noteId = 'add-coordinator-note-title';
  const descriptionId = 'add-coordinator-note-content';
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ICoordinatorNoteFormValues>({
    defaultValues: { content: '' },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    resolver: yupResolver(coordinatorNoteSchema, {
      strict: true,
    }) as Resolver<ICoordinatorNoteFormValues>,
  });
  const validationError = errors.content
    ? errors.content.message || t('validation.required', { field: t('note') })
    : '';

  const onSubmit = async ({ content }: ICoordinatorNoteFormValues) => {
    try {
      await postCoordinatorNote({
        coordinatorNote: content,
        coordinatorClassName: name,
        coordinatorClass: id,
        updatedByFirstName: user?.first_name ?? 'null',
        updatedByLastName: user?.last_name ?? 'null',
        updatedBy: user?.uuid ?? 'null',
        year: selectedYear,
      }).unwrap();
      reset({ content: '' });
      onClose();
    } catch {
      // The error toast is shown by the mutation
    }
  };

  return (
    <>
      {isOpen && (
        <Dialog
          data-testid="coordinator-notes-dialog"
          id={noteId}
          aria-labelledby={noteId}
          aria-describedby={descriptionId}
          isOpen={isOpen}
          close={onClose}
          closeButtonLabelText={t('closeCoordinatorNotesDialog')}
        >
          <form>
            <section className="dialog-top-part">
              <h1>
                {t('addNote')} {name}{' '}
              </h1>
              <IconCross className="close-icon" onClick={onClose} />
            </section>
            <hr />
            <section className="dialog-middle-part">
              <Controller
                name="content"
                control={control}
                render={({ field }) => (
                  <TextArea
                    {...field}
                    id={descriptionId}
                    label={t('note')}
                    invalid={Boolean(validationError)}
                    errorText={validationError}
                    aria-invalid={Boolean(validationError)}
                    required
                  />
                )}
              />
            </section>
            <hr />
            <section className="dialog-bottom-part">
              <Button
                id="add-note-button"
                onClick={handleSubmit(onSubmit)}
                data-testid="cancel-note"
                type="button"
              >
                {t('addNote')}
              </Button>
              <Button onClick={onClose} variant={ButtonVariant.Secondary} data-testid="cancel-note">
                {t('cancel')}
              </Button>
            </section>
          </form>
        </Dialog>
      )}
    </>
  );
};

export default CoordinatorNotesDialog;
