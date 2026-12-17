import { ISearchResults, ISearchResultsQuery } from '@/interfaces/searchInterfaces';
import { infraohjelmointiApi } from './infraohjelmointiApi';

export const searchApi = infraohjelmointiApi.injectEndpoints({
  endpoints: (build) => ({
    getSearchResults: build.query<ISearchResults, ISearchResultsQuery>({
      query: ({ params, fullPath, limit, order }) => {
        const endOfFullPath = fullPath?.split('/projects')[1];
        if (endOfFullPath) {
          return { url: `/projects${endOfFullPath}` };
        }

        return {
          url: `/projects/search-results/?${params}&limit=${limit}&order=${order}`,
        };
      },
    }),
  }),
  overrideExisting: false,
});

export const { useGetSearchResultsQuery } = searchApi;
