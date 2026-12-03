import {
  IAppStateValue,
  IAppStateValueRequest,
  IAppStateValues,
  IForcedToFrameDataUpdated,
  IForcedToFrameState,
} from '@/interfaces/adminInterfaces';
import { clearLoading, setLoading } from '@/reducers/loaderSlice';
import { notifyError } from '@/reducers/notificationSlice';
import { infraohjelmointiApi } from './infraohjelmointiApi';

const GET_APP_STATE_VALUES_LOADER_ID = 'get-app-state-values';
const CHANGE_FORCED_TO_FRAME_STATUS_LOADER_ID = 'change-forced-to-frame-status';

const getForcedToFrameState = (appStateValues: IAppStateValue[]): IForcedToFrameState => {
  const value = appStateValues.find((v) => v.name === 'forcedToFrameStatus');
  return {
    id: value?.id ?? '',
    isOpen: value?.value ?? false,
    lastModified: value?.updatedDate ?? '',
  };
};

const getForcedToFrameDataUpdated = (
  appStateValues: IAppStateValue[],
): IForcedToFrameDataUpdated => {
  const value = appStateValues.find((v) => v.name === 'forcedToFrameDataUpdated');
  return {
    id: value?.id ?? '',
    hasBeenMoved: value?.value ?? false,
    lastModified: value?.updatedDate ?? '',
  };
};

const transformAppStateValues = (response: unknown): IAppStateValues => {
  const appStateValues = Array.isArray(response) ? (response as IAppStateValue[]) : [];
  return {
    forcedToFrameState: getForcedToFrameState(appStateValues),
    forcedToFrameDataUpdated: getForcedToFrameDataUpdated(appStateValues),
  };
};

export const appStateValueApi = infraohjelmointiApi.injectEndpoints({
  endpoints: (build) => ({
    getAppStateValues: build.query<IAppStateValues, void>({
      query: () => ({
        url: '/app-state-value/',
      }),
      transformResponse: transformAppStateValues,
      providesTags: ['AppStateValues'],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        dispatch(
          setLoading({ text: 'Loading app state values', id: GET_APP_STATE_VALUES_LOADER_ID }),
        );
        try {
          await queryFulfilled;
        } catch {
          dispatch(
            notifyError({
              message: 'appDataError',
              type: 'notification',
              title: 'loadError',
            }),
          );
        } finally {
          dispatch(clearLoading(GET_APP_STATE_VALUES_LOADER_ID));
        }
      },
    }),
    upsertAppStateValue: build.mutation<IAppStateValue, IAppStateValueRequest>({
      query: (request) =>
        request.id
          ? { url: `/app-state-value/${request.id}/`, method: 'PATCH', data: request }
          : { url: '/app-state-value/', method: 'POST', data: request },
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        dispatch(
          setLoading({
            text: 'Change forced to frame status',
            id: CHANGE_FORCED_TO_FRAME_STATUS_LOADER_ID,
          }),
        );
        try {
          const { data } = await queryFulfilled;
          dispatch(
            appStateValueApi.util.updateQueryData('getAppStateValues', undefined, (draft) => {
              if (data.name === 'forcedToFrameStatus') {
                draft.forcedToFrameState = getForcedToFrameState([data]);
              } else if (data.name === 'forcedToFrameDataUpdated') {
                draft.forcedToFrameDataUpdated = getForcedToFrameDataUpdated([data]);
              }
            }),
          );
        } catch {
          dispatch(
            notifyError({
              message: 'forcedToFrameStatusUpdateError',
              type: 'notification',
              title: 'undefined',
            }),
          );
        } finally {
          dispatch(clearLoading(CHANGE_FORCED_TO_FRAME_STATUS_LOADER_ID));
        }
      },
    }),
  }),
  overrideExisting: false,
});

export const { useGetAppStateValuesQuery, useUpsertAppStateValueMutation } = appStateValueApi;
