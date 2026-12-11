import { useState } from 'react';
import { useAppSelector } from '@/hooks/common';
import { t } from 'i18next';
import { Button, ButtonVariant, IconCross, Dialog } from 'hds-react';
import './styles.css';
import { selectUser } from '@/reducers/authSlice';
import { usePostCoordinatorNoteMutation } from '@/api/coordinatorNotesApi';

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
  const [textAreaContent, setTextAreaContent] = useState('');
  const noteId = 'add-coordinator-note-title';
  const descriptionId = 'add-coordinator-note-content';

  const handleSubmit = async () => {
    if (textAreaContent.length === 0) {
      return;
    }
    try {
      await postCoordinatorNote({
        coordinatorNote: textAreaContent,
        coordinatorClassName: name,
        coordinatorClass: id,
        updatedByFirstName: user?.first_name ?? 'null',
        updatedByLastName: user?.last_name ?? 'null',
        updatedBy: user?.uuid ?? 'null',
        year: selectedYear,
      }).unwrap();
      setTextAreaContent('');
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
              <h2>{t('note')} *</h2>
              <textarea
                className="dialog-textarea"
                value={textAreaContent}
                onChange={(e) => setTextAreaContent(e.target.value)}
                required
              ></textarea>
            </section>
            <hr />
            <section className="dialog-bottom-part">
              <Button id="add-note-button" onClick={() => handleSubmit()} data-testid="cancel-note">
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
