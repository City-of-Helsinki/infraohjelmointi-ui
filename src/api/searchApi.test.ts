import { SearchLimit, SearchOrder } from '@/interfaces/searchInterfaces';
import { mockError } from '@/mocks/mockError';
import { mockSearchResults } from '@/mocks/mockSearch';
import { setupStore } from '@/store';
import axios from 'axios';
import type { MockedFunction } from 'vitest';
import { searchApi } from './searchApi';

vi.mock('axios');

const mockedAxios = axios as MockedFunction<typeof axios>;

describe('searchApi', () => {
  beforeEach(() => {
    mockedAxios.mockReset();
    mockedAxios.mockResolvedValue({ data: mockSearchResults.data });
  });

  it('requests search results with all query inputs', async () => {
    const store = setupStore();
    const request = {
      params: 'hkrId=12345',
      limit: '20' as SearchLimit,
      order: 'old' as SearchOrder,
    };

    await store.dispatch(searchApi.endpoints.getSearchResults.initiate(request)).unwrap();

    expect(mockedAxios).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'localhost:4000/projects/search-results/?hkrId=12345&limit=20&order=old',
      }),
    );
  });

  it('requests backend-provided pagination URLs directly', async () => {
    const store = setupStore();
    const request = {
      fullPath: 'http://localhost:8000/projects/?limit=10&page=2',
      limit: '10' as SearchLimit,
      order: 'new' as SearchOrder,
    };

    await store.dispatch(searchApi.endpoints.getSearchResults.initiate(request)).unwrap();

    expect(mockedAxios).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'localhost:4000/projects/?limit=10&page=2',
      }),
    );
  });

  it('uses different cache entries when order changes', async () => {
    const store = setupStore();
    const request = {
      params: 'hkrId=12345',
      limit: '10' as SearchLimit,
      order: 'new' as SearchOrder,
    };

    await store.dispatch(searchApi.endpoints.getSearchResults.initiate(request)).unwrap();
    await store
      .dispatch(searchApi.endpoints.getSearchResults.initiate({ ...request, order: 'old' }))
      .unwrap();

    expect(mockedAxios).toHaveBeenCalledTimes(2);
  });

  it('exposes request failures through the query result', async () => {
    const store = setupStore();
    mockedAxios.mockRejectedValueOnce(mockError);

    await expect(
      store
        .dispatch(
          searchApi.endpoints.getSearchResults.initiate({
            params: 'hkrId=12345',
            limit: '10',
            order: 'new',
          }),
        )
        .unwrap(),
    ).rejects.toEqual({ status: 400, data: mockError.message });
  });
});
