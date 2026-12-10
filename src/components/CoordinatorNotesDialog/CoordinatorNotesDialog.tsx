import { useState, useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/hooks/common';
import { t } from 'i18next';
import {
  selectNotesDialogData,
  selectNotesDialogOpen,
  setNotesDialogOpen,
} from '@/reducers/planningSlice';
import { Button, ButtonVariant, IconCross, Dialog } from 'hds-react';
import './styles.css';
import { selectUser } from '@/reducers/authSlice';
import { usePostCoordinatorNoteMutation } from '@/api/coordinatorNotesApi';

export const CoordinatorNotesDialog = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const dialogOpen = useAppSelector(selectNotesDialogOpen);
  const dialogData = useAppSelector(selectNotesDialogData);
  const [postCoordinatorNote] = usePostCoordinatorNoteMutation();
  const [textAreaContent, setTextAreaContent] = useState('');
  const noteId = 'add-coordinator-note-title';
  const descriptionId = 'add-coordinator-note-content';

  const handleClose = useCallback(() => {
    dispatch(setNotesDialogOpen(false));
  }, [dispatch]);

  const handleSubmit = async () => {
    if (textAreaContent.length === 0) {
      return;
    }
    try {
      await postCoordinatorNote({
        coordinatorNote: textAreaContent,
        coordinatorClassName: dialogData.name,
        coordinatorClass: dialogData.id,
        updatedByFirstName: user?.first_name ?? 'null',
        updatedByLastName: user?.last_name ?? 'null',
        updatedBy: user?.uuid ?? 'null',
        year: dialogData.selectedYear,
      }).unwrap();
      setTextAreaContent('');
      handleClose();
    } catch {
      // The error toast is shown by the mutation
    }
  };

  return (
    <>
      {dialogOpen && (
        <Dialog
          data-testid="coordinator-notes-dialog"
          id={noteId}
          aria-labelledby={noteId}
          aria-describedby={descriptionId}
          isOpen={dialogOpen}
          close={handleClose}
          closeButtonLabelText={t('closeCoordinatorNotesDialog')}
        >
          <form>
            <section className="dialog-top-part">
              <h1>
                {t('addNote')} {dialogData.name}{' '}
              </h1>
              <IconCross className="close-icon" onClick={() => handleClose()} />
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
              <Button
                onClick={() => handleClose()}
                variant={ButtonVariant.Secondary}
                data-testid="cancel-note"
              >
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
