import { IAppStateValue } from '@/interfaces/adminInterfaces';
import {
  IProject,
  IProjectHistoryRequest,
  IProjectHistoryResponse,
  IProjectPatchRequestObject,
  IProjectPostRequestObject,
  IPwProjectNameResponse,
} from '@/interfaces/projectInterfaces';
import { clearLoading, setLoading } from '@/reducers/loaderSlice';
import { notifyError, notifySuccess } from '@/reducers/notificationSlice';
import { infraohjelmointiApi } from './infraohjelmointiApi';

const UPDATE_FORCED_TO_FRAME_DATA_LOADER_ID = 'update-forced-to-frame-data';

export const projectApi = infraohjelmointiApi.injectEndpoints({
  endpoints: (build) => ({
    getProjectById: build.query<IProject, string>({
      query: (projectId) => ({
        url: `/projects/${projectId}/`,
      }),
      providesTags: (result, error, projectId) => [{ type: 'Projects', id: projectId }],
    }),
    getProjectHistory: build.query<IProjectHistoryResponse, IProjectHistoryRequest>({
      query: ({ projectId, year, field, operation, page, pageSize }) => {
        const params = new URLSearchParams();
        if (year !== undefined && year !== null) params.append('year', String(year));
        if (field) params.append('field', field);
        if (operation) params.append('operation', operation);
        if (page) params.append('page', String(page));
        if (pageSize) params.append('page_size', String(pageSize));
        const queryString = params.toString();
        const suffix = queryString ? `?${queryString}` : '';
        return {
          url: `/projects/${projectId}/history/${suffix}`,
        };
      },
      // Tie the history cache to the project so editing it refetches the log.
      providesTags: (result, error, { projectId }) => [{ type: 'Projects', id: projectId }],
    }),
    // IO-935: which PW project an hkrId points to, confirmed before saving it
    getPwProjectName: build.query<IPwProjectNameResponse, string>({
      query: (hkrId) => ({
        url: '/projects/pw-project-name/',
        params: { hkrId },
      }),
      keepUnusedDataFor: 0,
    }),
    postProject: build.mutation<IProject, IProjectPostRequestObject>({
      query: (request) => ({
        url: '/projects/',
        method: 'POST',
        data: request.data,
      }),
    }),
    patchProject: build.mutation<IProject, IProjectPatchRequestObject>({
      query: (request) => ({
        url: `/projects/${request.id}/`,
        method: 'PATCH',
        data: request.data,
      }),
      invalidatesTags: (result, error, request) => [
        { type: 'Projects', id: request.id },
        'ProjectTasks',
      ],
    }),
    deleteProject: build.mutation<{ id: string }, string>({
      query: (projectId) => ({
        url: `/projects/${projectId}/`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, projectId) => [
        { type: 'Projects', id: projectId },
        'ProjectTasks',
      ],
    }),
    patchForcedToFrameProjects: build.mutation<IAppStateValue, void>({
      query: () => ({
        url: '/projects/bulk-update/forced-to-frame/',
        method: 'PATCH',
      }),
      invalidatesTags: ['AppStateValues', 'Projects', 'Classes', 'Groups', 'Locations'],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        dispatch(
          setLoading({
            text: 'Update all forced to frame data',
            id: UPDATE_FORCED_TO_FRAME_DATA_LOADER_ID,
          }),
        );
        try {
          await queryFulfilled;
          dispatch(
            notifySuccess({
              message: 'forcedToFrameUpdated',
              title: 'updateSuccessful',
              type: 'toast',
              duration: 5000,
            }),
          );
        } catch {
          dispatch(
            notifyError({
              message: 'forcedToFrameDataUpdateError',
              type: 'notification',
              title: 'patchError',
            }),
          );
        } finally {
          dispatch(clearLoading(UPDATE_FORCED_TO_FRAME_DATA_LOADER_ID));
        }
      },
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetProjectByIdQuery,
  useLazyGetProjectByIdQuery,
  useGetProjectHistoryQuery,
  useLazyGetProjectHistoryQuery,
  useLazyGetPwProjectNameQuery,
  usePostProjectMutation,
  usePatchProjectMutation,
  useDeleteProjectMutation,
  usePatchForcedToFrameProjectsMutation,
} = projectApi;
