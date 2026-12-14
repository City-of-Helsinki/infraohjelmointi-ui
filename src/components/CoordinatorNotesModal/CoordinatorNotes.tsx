import { useCallback, useRef, useState } from 'react';
import { IconSpeechbubble, IconSpeechbubbleText } from 'hds-react';
import { useGetCoordinatorNotesQuery } from '@/api/coordinatorNotesApi';
import useOnClickOutsideRef from '@/hooks/useOnClickOutsideRef';
import CoordinatorNotesModal from './CoordinatorNotesModal';

interface ICoordinatorNotesProps {
  id: string;
  name: string;
  type: string;
  year: number;
}

const CoordinatorNotes = ({ id, name, type, year }: ICoordinatorNotesProps) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);

  // Return only this coordinator's note status so the cell re-renders only when it changes
  const { hasNotes } = useGetCoordinatorNotesQuery(undefined, {
    selectFromResult: ({ data }) => ({
      hasNotes: !!data?.some((note) => note.year === year && note.coordinatorClass === id),
    }),
  });

  const closeModal = useCallback(() => setIsModalOpen(false), []);
  const toggleModal = useCallback(() => setIsModalOpen((open) => !open), []);
  const openDialog = useCallback(() => setIsDialogOpen(true), []);
  const closeDialog = useCallback(() => setIsDialogOpen(false), []);

  // The add-note dialog is portaled to document.body, so its clicks count as outside clicks
  const closeModalOnOutsideClick = useCallback(() => {
    if (isModalOpen && !isDialogOpen) {
      closeModal();
    }
  }, [closeModal, isDialogOpen, isModalOpen]);

  useOnClickOutsideRef(containerRef, closeModalOnOutsideClick, isModalOpen);

  return (
    <span ref={containerRef} className="contents" data-testid={`coordinator-notes-${id}-${year}`}>
      <button id="coordinator-note" onClick={toggleModal}>
        {hasNotes ? <IconSpeechbubbleText color="white" /> : <IconSpeechbubble color="white" />}
      </button>
      {isModalOpen && (
        <CoordinatorNotesModal
          id={id}
          name={name}
          type={type}
          selectedYear={year}
          isDialogOpen={isDialogOpen}
          onClose={closeModal}
          onAddNote={openDialog}
          onDialogClose={closeDialog}
        />
      )}
    </span>
  );
};

export default CoordinatorNotes;
