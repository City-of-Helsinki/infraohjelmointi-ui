import axios from 'axios';
import type { MockedFunction } from 'vitest';
import { constructionHandoverApi } from './constructionHandoverApi';
import { projectApi } from './projectApi';
import { ConstructionHandoverStatus } from '@/interfaces/constructionHandoverInterfaces';
import { setupStore } from '@/store';

vi.mock('axios');
const mockedAxios = axios as MockedFunction<typeof axios>;

describe('construction handover project cache', () => {
  afterEach(() => vi.clearAllMocks());

  it.each(['create', 'patch', 'transition', 'delete'] as const)(
    'refreshes the project summary after %s',
    async (operation) => {
      const store = setupStore();
      const expectedStatus = operation === 'delete' ? 'NOT_STARTED' : 'READY';
      mockedAxios
        .mockResolvedValueOnce({
          data: { id: 'project-id', constructionHandoverStatus: 'STARTED' },
        })
        .mockResolvedValueOnce({ data: { id: 'handover-id', project: 'project-id' } })
        .mockResolvedValueOnce({
          data: { id: 'project-id', constructionHandoverStatus: expectedStatus },
        });

      const subscription = store.dispatch(
        projectApi.endpoints.getProjectById.initiate('project-id'),
      );
      try {
        await subscription.unwrap();
        if (operation === 'create') {
          await store
            .dispatch(
              constructionHandoverApi.endpoints.postConstructionHandover.initiate({
                project: 'project-id',
              }),
            )
            .unwrap();
        } else if (operation === 'patch') {
          await store
            .dispatch(
              constructionHandoverApi.endpoints.patchConstructionHandover.initiate({
                id: 'handover-id',
                data: {},
              }),
            )
            .unwrap();
        } else if (operation === 'transition') {
          await store
            .dispatch(
              constructionHandoverApi.endpoints.transitionConstructionHandoverStatus.initiate({
                id: 'handover-id',
                to: ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
              }),
            )
            .unwrap();
        } else {
          await store
            .dispatch(
              constructionHandoverApi.endpoints.deleteConstructionHandover.initiate('handover-id'),
            )
            .unwrap();
        }

        await vi.waitFor(() => {
          expect(mockedAxios).toHaveBeenCalledTimes(3);
          expect(
            projectApi.endpoints.getProjectById.select('project-id')(store.getState()).data
              ?.constructionHandoverStatus,
          ).toBe(expectedStatus);
        });
      } finally {
        subscription.unsubscribe();
        store.dispatch(constructionHandoverApi.util.resetApiState());
      }
    },
  );
});
