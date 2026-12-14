import axios from 'axios';
import type { MockedFunction } from 'vitest';
import { ISapCost } from '@/interfaces/sapCostsInterfaces';
import { setupStore } from '@/store';
import { sapCostsApi } from './sapCostsApi';

vi.mock('axios');

const mockedAxios = axios as MockedFunction<typeof axios>;

const createSapCost = (overrides: Partial<ISapCost> = {}): ISapCost => ({
  id: 'sap-cost-1',
  year: 2025,
  sap_id: 'sap-id-1',
  project_task_costs: 100,
  project_task_commitments: 200,
  production_task_costs: 300,
  production_task_commitments: 400,
  group_combined_commitments: 500,
  group_combined_costs: 600,
  project_id: 'project-1',
  project_group_id: 'group-1',
  ...overrides,
});

describe('sapCostsApi', () => {
  beforeEach(() => {
    mockedAxios.mockReset();
  });

  it('maps SAP cost responses to project and group lookups', async () => {
    mockedAxios.mockResolvedValueOnce({
      data: [
        createSapCost(),
        createSapCost({
          id: 'sap-cost-2',
          project_id: null,
          project_group_id: 'group-2',
        }),
      ],
    });

    const store = setupStore();
    const result = await store.dispatch(sapCostsApi.endpoints.getSapCosts.initiate(2025)).unwrap();

    expect(result.projects['project-1']).toEqual({
      id: 'project-1',
      sap_id: 'sap-cost-1',
      project_task_costs: 100,
      project_task_commitments: 200,
      production_task_costs: 300,
      production_task_commitments: 400,
    });
    expect(result.groups['group-2']).toEqual({
      id: 'group-2',
      sap_id: 'sap-cost-2',
      group_combined_commitments: 500,
      group_combined_costs: 600,
    });
  });

  it('accumulates current-year results by year across start-year requests', async () => {
    mockedAxios
      .mockResolvedValueOnce({
        data: [
          createSapCost({ year: 2025 }),
          createSapCost({
            id: 'sap-group-1',
            year: 2025,
            project_id: null,
            project_group_id: 'group-1',
          }),
        ],
      })
      .mockResolvedValueOnce({
        data: [
          createSapCost({
            id: 'sap-cost-2',
            year: 2026,
            project_id: 'project-2',
            project_group_id: 'group-2',
          }),
          createSapCost({
            id: 'sap-group-2',
            year: 2026,
            project_id: null,
            project_group_id: 'group-2',
          }),
        ],
      });

    const store = setupStore();
    await store.dispatch(sapCostsApi.endpoints.getSapCurrentYearCosts.initiate(2025)).unwrap();
    await store.dispatch(sapCostsApi.endpoints.getSapCurrentYearCosts.initiate(2026)).unwrap();

    const result = sapCostsApi.endpoints.getSapCurrentYearCosts.select(2026)(store.getState()).data;
    expect(result?.projectsByYear).toEqual({
      2025: {
        'project-1': {
          id: 'project-1',
          sap_id: 'sap-cost-1',
          project_task_costs: 100,
          project_task_commitments: 200,
          production_task_costs: 300,
          production_task_commitments: 400,
          year: 2025,
        },
      },
      2026: {
        'project-2': {
          id: 'project-2',
          sap_id: 'sap-cost-2',
          project_task_costs: 100,
          project_task_commitments: 200,
          production_task_costs: 300,
          production_task_commitments: 400,
          year: 2026,
        },
      },
    });
    expect(result?.groupsByYear).toEqual({
      2025: {
        'group-1': {
          id: 'group-1',
          sap_id: 'sap-group-1',
          group_combined_commitments: 500,
          group_combined_costs: 600,
          year: 2025,
        },
      },
      2026: {
        'group-2': {
          id: 'group-2',
          sap_id: 'sap-group-2',
          group_combined_commitments: 500,
          group_combined_costs: 600,
          year: 2026,
        },
      },
    });
  });
});
