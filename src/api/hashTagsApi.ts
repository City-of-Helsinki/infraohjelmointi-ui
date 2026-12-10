import axios from 'axios';
import { API_URL } from '@/config/env';
import { IError } from '@/interfaces/common';
import {
  IHashTag,
  IHashTagPatchRequest,
  IHashTagPostRequest,
  IHashTagsResponse,
} from '@/interfaces/hashTagsInterfaces';
import { notifyError, notifySuccess } from '@/reducers/notificationSlice';
import { toSerializableError } from '@/utils/reduxErrorUtils';
import { infraohjelmointiApi } from './infraohjelmointiApi';

export interface IHashTagPostError {
  status: number | undefined;
  data: IError;
}

export const sortByHashtagName = (hashtags: Array<IHashTag>) =>
  [...hashtags].sort((a, b) => a.value.localeCompare(b.value, 'fi', { sensitivity: 'base' }));

const replaceById = (hashtags: Array<IHashTag>, hashtag: IHashTag) => {
  const index = hashtags.findIndex(({ id }) => id === hashtag.id);
  if (index !== -1) {
    hashtags[index] = hashtag;
  }
};

export const hashTagsApi = infraohjelmointiApi.injectEndpoints({
  endpoints: (build) => ({
    getHashTags: build.query<IHashTagsResponse, void>({
      query: () => ({ url: '/project-hashtags/' }),
      transformResponse: (response: IHashTagsResponse) => ({
        hashTags: sortByHashtagName(response.hashTags),
        popularHashTags: sortByHashtagName(response.popularHashTags),
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          dispatch(
            notifyError({
              message: 'hashtagGetError',
              title: 'loadError',
              type: 'toast',
              duration: 5000,
            }),
          );
        }
      },
    }),
    patchHashTag: build.mutation<IHashTag, IHashTagPatchRequest>({
      query: ({ id, data }) => ({
        url: `/project-hashtags/${id}/`,
        method: 'PATCH',
        data,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data: hashtag } = await queryFulfilled;
          dispatch(
            hashTagsApi.util.updateQueryData('getHashTags', undefined, (draft) => {
              replaceById(draft.hashTags, hashtag);
              replaceById(draft.popularHashTags, hashtag);
            }),
          );
          dispatch(
            notifySuccess({
              message: 'hashtagPatchSuccess',
              title: 'hashtagPatchSuccess',
              type: 'toast',
              duration: 1500,
            }),
          );
        } catch {
          dispatch(
            notifyError({
              message: 'hashtagPatchError',
              title: 'patchError',
              type: 'toast',
              duration: 1500,
            }),
          );
        }
      },
    }),
    postHashTag: build.mutation<IHashTag, IHashTagPostRequest>({
      // Bypasses baseQuery, which drops the interceptor-parsed validation `errors`
      async queryFn(request) {
        try {
          const res = await axios.post(`${API_URL}/project-hashtags/`, request);
          return { data: res.data as IHashTag };
        } catch (e) {
          const data = toSerializableError(e);
          // API returns default DRF errors ({ value: [message] }); uniqueness is the only `value` validator
          const valueErrors = (e as { value?: unknown } | undefined)?.value;
          if (!data.errors?.length && Array.isArray(valueErrors) && valueErrors.length > 0) {
            data.errors = [
              { attr: 'value', code: 'hashtagUnique', detail: String(valueErrors[0]) },
            ];
          }
          return { error: { status: data.status, data } satisfies IHashTagPostError };
        }
      },
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data: hashtag } = await queryFulfilled;
          dispatch(
            hashTagsApi.util.updateQueryData('getHashTags', undefined, (draft) => {
              draft.hashTags = sortByHashtagName([...draft.hashTags, hashtag]);
            }),
          );
          dispatch(
            notifySuccess({
              message: 'hashtagPostSuccess',
              title: 'hashtagPostSuccess',
              type: 'toast',
              duration: 1500,
            }),
          );
        } catch (e) {
          const error = (e as { error?: IHashTagPostError }).error;
          if (!error?.data.errors?.length) {
            dispatch(
              notifyError({
                message: 'hashtagPostError',
                title: 'postError',
                type: 'toast',
                duration: 1500,
              }),
            );
          }
        }
      },
    }),
  }),
  overrideExisting: false,
});

export const { useGetHashTagsQuery, usePatchHashTagMutation, usePostHashTagMutation } = hashTagsApi;
