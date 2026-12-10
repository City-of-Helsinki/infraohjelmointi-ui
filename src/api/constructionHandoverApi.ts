import { infraohjelmointiApi } from './infraohjelmointiApi';
import {
  ConstructionHandoverStatus,
  FinancingRowRequest,
  IConstructionHandover,
  IConstructionHandoverAttachment,
  IConstructionHandoverFinancing,
  IConstructionHandoverHistoryRequest,
  IConstructionHandoverHistoryResponse,
  IConstructionHandoverPatchRequest,
  IConstructionHandoverTransitionResponse,
} from '@/interfaces/constructionHandoverInterfaces';
import { notifyError, notifySuccess } from '@/reducers/notificationSlice';
import { t } from 'i18next';
import {
  getConstructionHandoverStatusLabelKey,
  isBackwardConstructionHandoverTransition,
} from '@/components/Project/ConstructionHandover/constructionHandoverUtils';
import { hydrateObjectUrls, objectUrlCacheLifecycle } from '@/utils/fileUtils';

async function hydrateHandoverAttachments(
  handover: IConstructionHandover,
): Promise<IConstructionHandover> {
  if (!handover.attachments || handover.attachments.length === 0) {
    return handover;
  }

  return {
    ...handover,
    attachments: await hydrateObjectUrls(
      handover.attachments,
      (attachment) => attachment.downloadUrl,
      (attachment, objectUrl) => ({ ...attachment, objectUrl }),
    ),
  };
}

export const constructionHandoverApi = infraohjelmointiApi.injectEndpoints({
  endpoints: (build) => ({
    getConstructionHandoversByProject: build.query<IConstructionHandover[], string>({
      async queryFn(projectId, _api, _extraOptions, baseQuery) {
        const handoversResult = await baseQuery({
          url: `/projects/${projectId}/construction-handovers/`,
        });

        if (handoversResult.error) {
          return { error: handoversResult.error };
        }

        const handovers = (handoversResult.data as IConstructionHandover[]) ?? [];
        const hydratedHandovers = await Promise.all(handovers.map(hydrateHandoverAttachments));

        return { data: hydratedHandovers };
      },
      ...objectUrlCacheLifecycle<IConstructionHandover[]>((handovers) =>
        handovers.flatMap(
          (handover) => handover.attachments?.map((attachment) => attachment.objectUrl) ?? [],
        ),
      ),
      providesTags: ['ConstructionHandovers'],
    }),
    getConstructionHandoverHistory: build.query<
      IConstructionHandoverHistoryResponse,
      IConstructionHandoverHistoryRequest
    >({
      query: ({ handoverId, pageSize }: IConstructionHandoverHistoryRequest) => ({
        url: `/construction-handovers/${handoverId}/history/?pageSize=${pageSize ?? 100}`,
      }),
      // Tie the history cache to the handover tag so any edit/status transition
      // (which invalidates 'ConstructionHandovers') refetches the log.
      providesTags: ['ConstructionHandovers'],
    }),
    postConstructionHandover: build.mutation<IConstructionHandover, { project: string | null }>({
      query: (handover: { project: string | null }) => ({
        url: '/construction-handovers/',
        method: 'POST',
        data: handover,
      }),
      invalidatesTags: ['ConstructionHandovers', 'Projects'],
    }),
    postConstructionHandoverFinancing: build.mutation<
      IConstructionHandoverFinancing,
      FinancingRowRequest
    >({
      query: (request: FinancingRowRequest) => ({
        url: '/construction-handover-financings/',
        method: 'POST',
        data: request,
      }),
      invalidatesTags: ['ConstructionHandovers'],
    }),
    patchConstructionHandover: build.mutation<
      IConstructionHandover,
      IConstructionHandoverPatchRequest
    >({
      query: (request: IConstructionHandoverPatchRequest) => ({
        url: `/construction-handovers/${request.id}/`,
        method: 'PATCH',
        data: request.data,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(
            notifySuccess({
              title: 'patchSuccess',
              message: 'constructionHandoverPatchSuccess',
              type: 'toast',
            }),
          );
        } catch (error) {
          console.error('Error patching construction handover: ', error);
        }
      },
      invalidatesTags: ['ConstructionHandovers', 'Projects'],
    }),
    patchConstructionHandoverFinancing: build.mutation<
      IConstructionHandoverFinancing,
      { id: string; request: FinancingRowRequest }
    >({
      query: ({ id, request }: { id: string; request: FinancingRowRequest }) => ({
        url: `/construction-handover-financings/${id}/`,
        method: 'PATCH',
        data: request,
      }),
      invalidatesTags: ['ConstructionHandovers'],
    }),
    deleteConstructionHandover: build.mutation<{ success: boolean }, string>({
      query: (id: string) => ({
        url: `/construction-handovers/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['ConstructionHandovers', 'Projects'],
    }),
    transitionConstructionHandoverStatus: build.mutation<
      IConstructionHandoverTransitionResponse,
      // `from` is only used client-side to pick the notification; it is not sent to the backend
      { id: string; to: ConstructionHandoverStatus; from?: ConstructionHandoverStatus }
    >({
      query: ({ id, to }) => ({
        url: `/construction-handovers/${id}/transitions/`,
        method: 'POST',
        data: { to },
      }),
      async onQueryStarted({ to, from }, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          const isReturn = !!from && isBackwardConstructionHandoverTransition(from, to);
          dispatch(
            notifySuccess(
              isReturn
                ? {
                    title: 'returnSuccess',
                    message:
                      to === ConstructionHandoverStatus.DRAFT
                        ? 'constructionHandoverReturnedToDraft'
                        : 'constructionHandoverReturnedToStatus',
                    parameter: t(getConstructionHandoverStatusLabelKey(to)),
                    type: 'toast',
                  }
                : {
                    title: 'statusTransitionSuccess',
                    message: 'constructionHandoverStatusTransitionSuccess',
                    parameter: t(`constructionHandoverForm.toStatus.${to}`),
                    type: 'toast',
                  },
            ),
          );
        } catch (error) {
          console.error('Error transitioning construction handover status: ', error);
          dispatch(
            notifyError({
              title: 'saveError',
              message: 'constructionHandoverStatusTransitionError',
              type: 'toast',
            }),
          );
        }
      },
      invalidatesTags: ['ConstructionHandovers', 'ProjectTasks', 'Projects'],
    }),
    deleteConstructionHandoverFinancing: build.mutation<void, string>({
      query: (id: string) => ({
        url: `/construction-handover-financings/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['ConstructionHandovers'],
    }),
    postHandoverAttachment: build.mutation<
      IConstructionHandoverAttachment[],
      { handoverId: string; formData: FormData }
    >({
      query: ({ handoverId, formData }) => ({
        url: `/construction-handovers/${handoverId}/attachments/`,
        method: 'POST',
        data: formData,
      }),
      invalidatesTags: ['ConstructionHandovers'],
    }),
    deleteHandoverAttachment: build.mutation<void, { handoverId: string; attachmentId: string }>({
      query: ({ handoverId, attachmentId }) => ({
        url: `/construction-handovers/${handoverId}/attachments/${attachmentId}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['ConstructionHandovers'],
    }),
  }),
});

export const {
  useGetConstructionHandoversByProjectQuery,
  useGetConstructionHandoverHistoryQuery,
  usePostConstructionHandoverMutation,
  usePostConstructionHandoverFinancingMutation,
  usePatchConstructionHandoverMutation,
  usePatchConstructionHandoverFinancingMutation,
  useDeleteConstructionHandoverMutation,
  useTransitionConstructionHandoverStatusMutation,
  useDeleteConstructionHandoverFinancingMutation,
  usePostHandoverAttachmentMutation,
  useDeleteHandoverAttachmentMutation,
} = constructionHandoverApi;
