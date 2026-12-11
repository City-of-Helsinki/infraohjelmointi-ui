import { ICoordinatorNote, ICoordinatorNoteRequest } from '@/interfaces/noteInterfaces';
import { notifyError, notifySuccess } from '@/reducers/notificationSlice';
import { infraohjelmointiApi } from './infraohjelmointiApi';

export const coordinatorNotesApi = infraohjelmointiApi.injectEndpoints({
  endpoints: (build) => ({
    getCoordinatorNotes: build.query<ICoordinatorNote[], void>({
      query: () => ({ url: '/coordinator-notes/' }),
      providesTags: ['CoordinatorNotes'],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          dispatch(
            notifyError({
              message: 'coordinatorNotesGetError',
              title: 'loadError',
              type: 'toast',
              duration: 5000,
            }),
          );
        }
      },
    }),
    postCoordinatorNote: build.mutation<ICoordinatorNote, ICoordinatorNoteRequest>({
      query: (note) => ({
        url: '/coordinator-notes/',
        method: 'POST',
        data: note,
      }),
      invalidatesTags: (result) => (result ? ['CoordinatorNotes'] : []),
      async onQueryStarted(note, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(
            notifySuccess({
              message: 'noteAddedToClass',
              title: 'noteAddSuccess',
              type: 'toast',
              duration: 3000,
              parameter: note.coordinatorClassName,
            }),
          );
        } catch {
          dispatch(
            notifyError({
              title: 'noteAddError',
              type: 'toast',
              duration: 3000,
            }),
          );
        }
      },
    }),
  }),
  overrideExisting: false,
});

export const { useGetCoordinatorNotesQuery, usePostCoordinatorNoteMutation } = coordinatorNotesApi;
