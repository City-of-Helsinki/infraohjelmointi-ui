import {
  IPersonalDataRetentionConfirmResponse,
  IPersonalDataRetentionProject,
} from '@/interfaces/personalDataRetentionInterfaces';
import { infraohjelmointiApi } from './infraohjelmointiApi';

export const personalDataRetentionApi = infraohjelmointiApi.injectEndpoints({
  endpoints: (build) => ({
    getPersonalDataRetentionProjects: build.query<IPersonalDataRetentionProject[], void>({
      query: () => ({ url: '/personal-data-retention/' }),
      providesTags: ['PersonalDataRetention'],
    }),
    confirmPersonalDataRetention: build.mutation<IPersonalDataRetentionConfirmResponse, string>({
      query: (projectId) => ({
        url: `/personal-data-retention/${projectId}/confirm/`,
        method: 'POST',
      }),
      // The removed project leaves the list; no refetch needed
      async onQueryStarted(projectId, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          return;
        }
        dispatch(
          personalDataRetentionApi.util.updateQueryData(
            'getPersonalDataRetentionProjects',
            undefined,
            (projects) => projects.filter((p) => p.projectId !== projectId),
          ),
        );
      },
    }),
  }),
});

export const { useGetPersonalDataRetentionProjectsQuery, useConfirmPersonalDataRetentionMutation } =
  personalDataRetentionApi;
