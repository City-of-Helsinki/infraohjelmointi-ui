import { Fragment } from 'react';
import { t } from 'i18next';
import { useGetCoordinatorNotesQuery } from '@/api/coordinatorNotesApi';
import { IconCross } from 'hds-react';
import './styles.css';
import { dateStringToMoment } from '@/utils/dates';
import { ICoordinatorNote } from '@/interfaces/noteInterfaces';
import CoordinatorNotesDialog from '@/components/CoordinatorNotesDialog/CoordinatorNotesDialog';

interface ICoordinatorNotesModalProps {
  id: string;
  name: string;
  type: string;
  selectedYear: number | null;
  isDialogOpen: boolean;
  onClose: () => void;
  onAddNote: () => void;
  onDialogClose: () => void;
}

interface NotesProps {
  notes: ICoordinatorNote[];
  selectedYear: number | null;
  id: string;
}

const Notes = (props: NotesProps) => {
  if (props.notes.length) {
    const matchingNotes = props.notes.filter(
      (note) => note.year === props.selectedYear && note.coordinatorClass === props.id,
    );

    const mappedNotes = matchingNotes.reverse().map((note) => {
      return (
        <Fragment key={note.id}>
          <p>{note.coordinatorNote}</p>
          <p id="coordinator">
            {note.updatedByFirstName} {note.updatedByLastName}
          </p>
          <p id="date">{dateStringToMoment(note.createdDate)}</p>
        </Fragment>
      );
    });
    return mappedNotes.length ? <div>{mappedNotes}</div> : <p>{t('noNotesYet')}</p>;
  }
  return <p>{t('noNotesYet')}</p>;
};

const CoordinatorNotesModal = ({
  id,
  name,
  type,
  selectedYear,
  isDialogOpen,
  onClose,
  onAddNote,
  onDialogClose,
}: ICoordinatorNotesModalProps) => {
  const { data: notes = [] } = useGetCoordinatorNotesQuery();

  const split = (str: string, index: number) => [str.slice(0, index), str.slice(index)][1];

  const formatClassName = () => {
    // delete numbers from the start of the name
    switch (type) {
      case 'masterClass': {
        return split(name, 4);
      }
      case 'class': {
        return split(name, 8);
      }
      case 'subClass': {
        return split(name, 11);
      }
      default: {
        return name;
      }
    }
  };

  return (
    <section className="dialog-container" data-testid="coordinator-notes-modal">
      <section className="dialog-top-part">
        <div id="left">
          <h1>{formatClassName()}</h1>
          <h2>{t('memo')}</h2>
        </div>
        <div id="right">
          <IconCross className="close-icon" onClick={onClose} />
        </div>
      </section>
      <hr />
      <section className="dialog-middle-part">
        <Notes notes={notes} selectedYear={selectedYear} id={id} />
      </section>
      <hr />
      <section className="dialog-bottom-part">
        <button className="dialog-add-note" onClick={onAddNote}>
          {t('addNewNote')}
        </button>
      </section>
      <CoordinatorNotesDialog
        isOpen={isDialogOpen}
        name={name}
        id={id}
        selectedYear={selectedYear}
        onClose={onDialogClose}
      />
    </section>
  );
};

export default CoordinatorNotesModal;
