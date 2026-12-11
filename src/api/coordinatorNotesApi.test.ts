import axios from 'axios';
import { waitFor } from '@testing-library/react';
import { coordinatorNotesApi } from './coordinatorNotesApi';
import { setupStore } from '@/store';
import { API_URL } from '@/config/env';
import { mockCoordinatorNotes } from '@/mocks/mockCoordinatorNotes';
import { ICoordinatorNote, ICoordinatorNoteRequest } from '@/interfaces/noteInterfaces';
import type { Mocked, MockedFunction } from 'vitest';

vi.mock('axios');
const mockedAxios = axios as Mocked<typeof axios> & MockedFunction<typeof axios>;

const notes = mockCoordinatorNotes.data;

const setupStoreWithNotes = async () => {
  const store = setupStore();
  mockedAxios.mockResolvedValueOnce(mockCoordinatorNotes);
  await store.dispatch(coordinatorNotesApi.endpoints.getCoordinatorNotes.initiate());
  return store;
};

const selectNotes = (store: ReturnType<typeof setupStore>) =>
  coordinatorNotesApi.endpoints.getCoordinatorNotes.select()(store.getState()).data;

const notificationMessages = (store: ReturnType<typeof setupStore>) =>
  store.getState().notifications.map(({ title, message }) => message ?? title);

describe('coordinatorNotesApi', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('getCoordinatorNotes', () => {
    it('GETs the coordinator notes', async () => {
      const store = await setupStoreWithNotes();

      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({ url: `${API_URL}/coordinator-notes/` }),
      );
      expect(selectNotes(store)).toStrictEqual(notes);
    });

    it('notifies an error when loading fails', async () => {
      const store = setupStore();
      mockedAxios.mockRejectedValueOnce(new Error('API error'));

      await store.dispatch(coordinatorNotesApi.endpoints.getCoordinatorNotes.initiate());

      expect(notificationMessages(store)).toEqual(['coordinatorNotesGetError']);
    });
  });

  describe('postCoordinatorNote', () => {
    const request: ICoordinatorNoteRequest = {
      coordinatorNote: 'New note',
      coordinatorClassName: '8 03 Liikenneväylät',
      coordinatorClass: 'class-1',
      updatedByFirstName: 'Matti',
      updatedByLastName: 'Meikäläinen',
      updatedBy: 'user-1',
      year: 2026,
    };
    const created: ICoordinatorNote = {
      ...request,
      year: 2026,
      id: 'note-new',
      createdDate: '2026-12-10T10:00:00+02:00',
    };

    it('POSTs the note, notifies success and refetches the notes', async () => {
      const store = await setupStoreWithNotes();
      mockedAxios.mockResolvedValueOnce({ data: created });
      mockedAxios.mockResolvedValueOnce({ data: [...notes, created] });

      await store.dispatch(coordinatorNotesApi.endpoints.postCoordinatorNote.initiate(request));

      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({
          url: `${API_URL}/coordinator-notes/`,
          method: 'POST',
          data: request,
        }),
      );
      expect(store.getState().notifications).toEqual([
        expect.objectContaining({
          title: 'noteAddSuccess',
          message: 'noteAddedToClass',
          parameter: request.coordinatorClassName,
        }),
      ]);
      await waitFor(() => expect(selectNotes(store)).toStrictEqual([...notes, created]));
    });

    it('notifies an error and keeps the cache on failure', async () => {
      const store = await setupStoreWithNotes();
      mockedAxios.mockRejectedValueOnce(new Error('API error'));

      await store.dispatch(coordinatorNotesApi.endpoints.postCoordinatorNote.initiate(request));

      expect(notificationMessages(store)).toEqual(['noteAddError']);
      expect(selectNotes(store)).toStrictEqual(notes);
      expect(mockedAxios).toHaveBeenCalledTimes(2);
    });
  });
});
