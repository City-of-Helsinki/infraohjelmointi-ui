import axios from 'axios';
import { appStateValueApi } from './appStateValueApi';
import { projectApi } from './projectApi';
import { setupStore } from '@/store';
import { API_URL } from '@/config/env';
import type { MockedFunction } from 'vitest';

vi.mock('axios');
const mockedAxios = axios as MockedFunction<typeof axios>;

const forcedToFrameStatus = {
  id: 'status-id',
  name: 'forcedToFrameStatus',
  value: true,
  updatedDate: '2026-01-01T10:00:00Z',
};

const forcedToFrameDataUpdated = {
  id: 'data-updated-id',
  name: 'forcedToFrameDataUpdated',
  value: true,
  updatedDate: '2026-02-01T10:00:00Z',
};

describe('appStateValueApi', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('getAppStateValues', () => {
    const getAppStateValues = (store = setupStore()) =>
      store.dispatch(appStateValueApi.endpoints.getAppStateValues.initiate()).unwrap();

    it('maps the response into forced to frame state and data updated values', async () => {
      mockedAxios.mockResolvedValueOnce({ data: [forcedToFrameStatus, forcedToFrameDataUpdated] });

      expect(await getAppStateValues()).toEqual({
        forcedToFrameState: {
          id: 'status-id',
          isOpen: true,
          lastModified: '2026-01-01T10:00:00Z',
        },
        forcedToFrameDataUpdated: {
          id: 'data-updated-id',
          hasBeenMoved: true,
          lastModified: '2026-02-01T10:00:00Z',
        },
      });
    });

    it('falls back to empty values when the response is not an array or values are missing', async () => {
      const emptyResult = {
        forcedToFrameState: { id: '', isOpen: false, lastModified: '' },
        forcedToFrameDataUpdated: { id: '', hasBeenMoved: false, lastModified: '' },
      };

      mockedAxios.mockResolvedValueOnce({ data: null });
      expect(await getAppStateValues()).toEqual(emptyResult);

      mockedAxios.mockResolvedValueOnce({ data: [] });
      expect(await getAppStateValues()).toEqual(emptyResult);
    });

    it('notifies an error and clears the loader on failure', async () => {
      const store = setupStore();
      mockedAxios.mockRejectedValueOnce(new Error('API error'));

      await expect(getAppStateValues(store)).rejects.toEqual({
        status: undefined,
        data: 'API error',
      });

      expect(store.getState().notifications).toEqual([
        expect.objectContaining({ message: 'appDataError', color: 'error' }),
      ]);
      expect(store.getState().loader.isLoading).toBe(false);
    });
  });

  describe('upsertAppStateValue', () => {
    it('PATCHes an existing value when id is given', async () => {
      mockedAxios.mockResolvedValueOnce({ data: forcedToFrameStatus });

      await setupStore()
        .dispatch(
          appStateValueApi.endpoints.upsertAppStateValue.initiate({
            name: 'forcedToFrameStatus',
            value: true,
            id: 'status-id',
          }),
        )
        .unwrap();

      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({ url: `${API_URL}/app-state-value/status-id/`, method: 'PATCH' }),
      );
    });

    it('POSTs a new value when id is missing', async () => {
      mockedAxios.mockResolvedValueOnce({ data: forcedToFrameStatus });

      await setupStore()
        .dispatch(
          appStateValueApi.endpoints.upsertAppStateValue.initiate({
            name: 'forcedToFrameStatus',
            value: true,
          }),
        )
        .unwrap();

      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({ url: `${API_URL}/app-state-value/`, method: 'POST' }),
      );
    });

    it('applies the mutation response to the cached app state values without refetching', async () => {
      const store = setupStore();
      mockedAxios.mockResolvedValueOnce({
        data: [{ ...forcedToFrameStatus, value: false }, forcedToFrameDataUpdated],
      });
      await store.dispatch(appStateValueApi.endpoints.getAppStateValues.initiate()).unwrap();

      mockedAxios.mockResolvedValueOnce({
        data: { ...forcedToFrameStatus, updatedDate: '2026-03-01T10:00:00Z' },
      });
      await store
        .dispatch(
          appStateValueApi.endpoints.upsertAppStateValue.initiate({
            name: 'forcedToFrameStatus',
            value: true,
            id: 'status-id',
          }),
        )
        .unwrap();

      expect(appStateValueApi.endpoints.getAppStateValues.select()(store.getState()).data).toEqual({
        forcedToFrameState: {
          id: 'status-id',
          isOpen: true,
          lastModified: '2026-03-01T10:00:00Z',
        },
        forcedToFrameDataUpdated: {
          id: 'data-updated-id',
          hasBeenMoved: true,
          lastModified: '2026-02-01T10:00:00Z',
        },
      });
      expect(mockedAxios).toHaveBeenCalledTimes(2);
    });

    it('notifies an error on failure', async () => {
      const store = setupStore();
      mockedAxios.mockRejectedValueOnce(new Error('API error'));

      await expect(
        store
          .dispatch(
            appStateValueApi.endpoints.upsertAppStateValue.initiate({
              name: 'forcedToFrameStatus',
              value: true,
              id: 'status-id',
            }),
          )
          .unwrap(),
      ).rejects.toBeDefined();

      expect(store.getState().notifications).toEqual([
        expect.objectContaining({ message: 'forcedToFrameStatusUpdateError', color: 'error' }),
      ]);
      expect(store.getState().loader.isLoading).toBe(false);
    });
  });

  describe('patchForcedToFrameProjects', () => {
    it('PATCHes the bulk update endpoint and notifies success', async () => {
      const store = setupStore();
      mockedAxios.mockResolvedValueOnce({ data: forcedToFrameDataUpdated });

      await store.dispatch(projectApi.endpoints.patchForcedToFrameProjects.initiate()).unwrap();

      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({
          url: `${API_URL}/projects/bulk-update/forced-to-frame/`,
          method: 'PATCH',
        }),
      );
      expect(store.getState().notifications).toEqual([
        expect.objectContaining({ message: 'forcedToFrameUpdated', color: 'success' }),
      ]);
      expect(store.getState().loader.isLoading).toBe(false);
    });

    it('notifies an error on failure', async () => {
      const store = setupStore();
      mockedAxios.mockRejectedValueOnce(new Error('API error'));

      await expect(
        store.dispatch(projectApi.endpoints.patchForcedToFrameProjects.initiate()).unwrap(),
      ).rejects.toBeDefined();

      expect(store.getState().notifications).toEqual([
        expect.objectContaining({ message: 'forcedToFrameDataUpdateError', color: 'error' }),
      ]);
    });
  });
});
