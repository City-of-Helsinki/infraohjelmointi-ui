import {
  ITranslationLookupCreateRequest,
  ITranslationLookupCreateResponse,
  ITranslationOverrideRequest,
  ITranslationOverrideBatchRequest,
  ITranslationOverrideBatchResponse,
  ITranslationOverrideResponse,
  ITranslationOverrides,
} from '@/interfaces/translationOverrideInterfaces';
import type { Language } from '@/i18n/language';
import { infraohjelmointiApi } from './infraohjelmointiApi';

export const translationOverrideApi = infraohjelmointiApi.injectEndpoints({
  endpoints: (build) => ({
    getTranslationOverrides: build.query<ITranslationOverrides, Language>({
      query: (language) => ({
        url: '/translation-overrides/',
        params: { language },
      }),
      providesTags: ['TranslationOverrides'],
    }),
    saveTranslationOverride: build.mutation<
      ITranslationOverrideResponse,
      ITranslationOverrideRequest
    >({
      query: (request) => ({
        url: '/translation-overrides/',
        method: 'POST',
        data: request,
      }),
      invalidatesTags: ['TranslationOverrides'],
    }),
    saveTranslationOverrides: build.mutation<
      ITranslationOverrideBatchResponse,
      ITranslationOverrideBatchRequest
    >({
      query: (request) => ({
        url: '/translation-overrides/',
        method: 'POST',
        data: request,
      }),
      invalidatesTags: ['TranslationOverrides'],
    }),
    createTranslationLookupItem: build.mutation<
      ITranslationLookupCreateResponse,
      ITranslationLookupCreateRequest
    >({
      query: (request) => ({
        url: '/translation-overrides/items/',
        method: 'POST',
        data: request,
      }),
      invalidatesTags: ['TranslationOverrides'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetTranslationOverridesQuery,
  useSaveTranslationOverrideMutation,
  useSaveTranslationOverridesMutation,
  useCreateTranslationLookupItemMutation,
} = translationOverrideApi;
