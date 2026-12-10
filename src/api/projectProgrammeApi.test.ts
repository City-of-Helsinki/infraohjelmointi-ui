import axios from 'axios';
import type { MockedFunction } from 'vitest';
import { projectApi } from './projectApi';
import { projectProgrammeApi } from './projectProgrammeApi';
import { setupStore } from '@/store';

vi.mock('axios');
const mockedAxios = axios as MockedFunction<typeof axios>;

describe('projectProgrammeApi project cache', () => {
  it.each(['create', 'switch', 'complete', 'reopen'] as const)(
    'refreshes the project summary after %s',
    async (operation) => {
      const store = setupStore();
      const expectedStatus =
        operation === 'create' ? 'NOT_STARTED' : operation === 'complete' ? 'READY' : 'IN_PROGRESS';
      mockedAxios
        .mockResolvedValueOnce({
          data: {
            id: 'project-id',
            projectProgrammeStatus: operation === 'reopen' ? 'READY' : 'NOT_STARTED',
          },
        })
        .mockResolvedValueOnce({ data: { id: 'programme-id', project: 'project-id' } })
        .mockResolvedValueOnce({
          data: { id: 'project-id', projectProgrammeStatus: expectedStatus },
        });

      const subscription = store.dispatch(
        projectApi.endpoints.getProjectById.initiate('project-id'),
      );
      try {
        await subscription.unwrap();
        if (operation === 'create') {
          await store
            .dispatch(
              projectProgrammeApi.endpoints.postProjectProgramme.initiate({
                project: 'project-id',
              }),
            )
            .unwrap();
        } else if (operation === 'switch') {
          await store
            .dispatch(
              projectProgrammeApi.endpoints.postSwitchProjectProgrammeType.initiate('programme-id'),
            )
            .unwrap();
        } else {
          await store
            .dispatch(
              projectProgrammeApi.endpoints.transitionProjectProgrammeStatus.initiate({
                id: 'programme-id',
                to: operation === 'complete' ? 'COMPLETE' : 'DRAFT',
              }),
            )
            .unwrap();
        }

        await vi.waitFor(() => {
          expect(mockedAxios).toHaveBeenCalledTimes(3);
          expect(
            projectApi.endpoints.getProjectById.select('project-id')(store.getState()).data
              ?.projectProgrammeStatus,
          ).toBe(expectedStatus);
        });
      } finally {
        subscription.unsubscribe();
        store.dispatch(projectProgrammeApi.util.resetApiState());
      }
    },
  );
});
