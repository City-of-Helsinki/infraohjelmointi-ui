import { IGroupSapCost, IProjectSapCost, ISapCost } from '@/interfaces/sapCostsInterfaces';
import type { RootState } from '@/store';
import { groupBy, keyBy, mapValues } from 'lodash';
import { infraohjelmointiApi } from './infraohjelmointiApi';

export interface ISapCostsLookup {
  projects: Record<string, IProjectSapCost>;
  groups: Record<string, IGroupSapCost>;
}

export interface ISapCurrentYearCostsLookup {
  projectsByYear: Record<string, Record<string, IProjectSapCost>>;
  groupsByYear: Record<string, Record<string, IGroupSapCost>>;
}

const EMPTY_PROJECT_SAP_COSTS: Record<string, IProjectSapCost> = {};
const EMPTY_GROUP_SAP_COSTS: Record<string, IGroupSapCost> = {};
const EMPTY_PROJECT_SAP_COSTS_BY_YEAR: Record<string, Record<string, IProjectSapCost>> = {};
const EMPTY_GROUP_SAP_COSTS_BY_YEAR: Record<string, Record<string, IGroupSapCost>> = {};

const isProjectSapCost = (sapCost: ISapCost): sapCost is ISapCost & { project_id: string } =>
  sapCost.project_id != null;

const toSapCostsLookup = (sapCosts: ISapCost[]): ISapCostsLookup => ({
  projects: keyBy(
    sapCosts.filter(isProjectSapCost).map((sapCost) => ({
      id: sapCost.project_id,
      sap_id: sapCost.id,
      project_task_costs: sapCost.project_task_costs,
      project_task_commitments: sapCost.project_task_commitments,
      production_task_costs: sapCost.production_task_costs,
      production_task_commitments: sapCost.production_task_commitments,
    })),
    'id',
  ),
  groups: keyBy(
    sapCosts
      .filter((sapCost) => !isProjectSapCost(sapCost))
      .map((sapCost) => ({
        id: sapCost.project_group_id,
        sap_id: sapCost.id,
        group_combined_commitments: sapCost.group_combined_commitments,
        group_combined_costs: sapCost.group_combined_costs,
      })),
    'id',
  ),
});

const toSapCurrentYearCostsLookup = (sapCosts: ISapCost[]): ISapCurrentYearCostsLookup => ({
  projectsByYear: mapValues(groupBy(sapCosts.filter(isProjectSapCost), 'year'), (yearSapCosts) =>
    keyBy(
      yearSapCosts.map((sapCost) => ({
        id: sapCost.project_id,
        sap_id: sapCost.id,
        project_task_costs: sapCost.project_task_costs,
        project_task_commitments: sapCost.project_task_commitments,
        production_task_costs: sapCost.production_task_costs,
        production_task_commitments: sapCost.production_task_commitments,
        year: sapCost.year,
      })),
      'id',
    ),
  ),
  groupsByYear: mapValues(
    groupBy(
      sapCosts.filter((sapCost) => !isProjectSapCost(sapCost)),
      'year',
    ),
    (yearSapCosts) =>
      keyBy(
        yearSapCosts.map((sapCost) => ({
          id: sapCost.project_group_id,
          sap_id: sapCost.id,
          group_combined_commitments: sapCost.group_combined_commitments,
          group_combined_costs: sapCost.group_combined_costs,
          year: sapCost.year,
        })),
        'id',
      ),
  ),
});

export const sapCostsApi = infraohjelmointiApi.injectEndpoints({
  endpoints: (build) => ({
    getSapCosts: build.query<ISapCostsLookup, number>({
      query: (year) => ({
        url: `/sap-costs/${year}/`,
      }),
      transformResponse: toSapCostsLookup,
      providesTags: (result, error, year) => [{ type: 'SapCosts', id: year }],
    }),
    getSapCurrentYearCosts: build.query<ISapCurrentYearCostsLookup, number>({
      query: (year) => ({
        url: `/sap-current-year-costs/${year}`,
      }),
      serializeQueryArgs: ({ endpointName }) => endpointName,
      forceRefetch: ({ currentArg, previousArg }) => currentArg !== previousArg,
      transformResponse: toSapCurrentYearCostsLookup,
      merge(currentCacheData, incomingData) {
        currentCacheData.projectsByYear = {
          ...currentCacheData.projectsByYear,
          ...incomingData.projectsByYear,
        };
        currentCacheData.groupsByYear = {
          ...currentCacheData.groupsByYear,
          ...incomingData.groupsByYear,
        };
      },
      providesTags: ['SapCosts'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetSapCostsQuery, useGetSapCurrentYearCostsQuery } = sapCostsApi;

export const selectProjectSapCosts = (state: RootState, year: number) =>
  sapCostsApi.endpoints.getSapCosts.select(year)(state).data?.projects ?? EMPTY_PROJECT_SAP_COSTS;

export const selectGroupSapCosts = (state: RootState, year: number) =>
  sapCostsApi.endpoints.getSapCosts.select(year)(state).data?.groups ?? EMPTY_GROUP_SAP_COSTS;

export const selectProjectSapCurrentYearByYear = (state: RootState, year: number) =>
  sapCostsApi.endpoints.getSapCurrentYearCosts.select(year)(state).data?.projectsByYear ??
  EMPTY_PROJECT_SAP_COSTS_BY_YEAR;

export const selectGroupSapCurrentYearByYear = (state: RootState, year: number) =>
  sapCostsApi.endpoints.getSapCurrentYearCosts.select(year)(state).data?.groupsByYear ??
  EMPTY_GROUP_SAP_COSTS_BY_YEAR;
