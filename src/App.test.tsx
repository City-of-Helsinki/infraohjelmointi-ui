import axios from 'axios';
import { act, waitFor } from '@testing-library/react';

import {
  renderWithProviders,
  sendFinanceUpdateEvent,
  sendProjectUpdateEvent,
} from './utils/testUtils';
import App from './App';
import { mockGetResponseProvider } from './utils/mockGetResponseProvider';
import {
  mockClasses,
  mockCoordinatorClasses,
  mockCoordinatorCollectiveSubLevels,
  mockCoordinatorMasterClasses,
  mockCoordinatorOtherClassificationSubLevels,
  mockCoordinatorOtherClassifications,
  mockCoordinatorSubClasses,
  mockMasterClasses,
  mockProjectClasses,
  mockProjectCoordinatorClasses,
  mockSubClasses,
} from './mocks/mockClasses';
import {
  mockCoordinatorDistricts,
  mockDistricts,
  mockDivisions,
  mockLocations,
  mockSubDivisions,
} from './mocks/mockLocations';
import {
  mockBudgetOverrunReasons,
  mockProjectPhaseDetails,
  mockConstructionProcurementMethods,
  mockConstructionPhases,
  mockPlanningPhases,
  mockProjectCategories,
  mockProjectPhases,
  mockProjectQualityLevels,
  mockProjectTypeQualifiers,
  mockProjectTypes,
  mockResponsiblePersons,
  mockResponsibleZones,
  mockStaraProcurementReasons,
} from './mocks/mockLists';
import { mockError } from './mocks/mockError';
import { IError } from './interfaces/common';
import { classApi } from './api/classApi';
import { locationApi } from './api/locationApi';
import { mockHashTags } from './mocks/mockHashTags';
import { getHashTagsThunk, sortByHashtagName } from './reducers/hashTagsSlice';
import { Route } from 'react-router';
import { getListsThunk, sortOptions } from './reducers/listsSlice';
import { groupApi } from './api/groupApi';
import mockProject from './mocks/mockProject';
import { mockUser } from './mocks/mockUsers';
import type { Mocked, MockedFunction } from 'vitest';

vi.mock('axios');
vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

const mockedAxios = axios as Mocked<typeof axios> & MockedFunction<typeof axios>;

const render = async () =>
  await act(async () =>
    renderWithProviders(<Route path="*" element={<App />} />, {
      preloadedState: {
        auth: { user: mockUser.data, error: {} },
      },
    }),
  );

describe('App', () => {
  beforeEach(() => {
    mockGetResponseProvider();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('adds all needed data to store', async () => {
    const { store } = await render();

    const {
      class: { planning: planningClasses, coordination: coordinationClasses },
      location: { planning: planningLocations, coordination: coordinationLocations },
      lists,
      hashTags,
    } = store.getState();

    await waitFor(() => {
      expect(lists.categories).toStrictEqual(mockProjectCategories.data);
      expect(lists.responsiblePersons).toStrictEqual(sortOptions(mockResponsiblePersons.data));
      expect(lists.phases).toStrictEqual(mockProjectPhases.data);
      expect(lists.types).toStrictEqual(mockProjectTypes.data);
      expect(lists.typeQualifiers).toStrictEqual(mockProjectTypeQualifiers.data);
      expect(lists.projectPhaseDetails).toStrictEqual(mockProjectPhaseDetails.data);
      expect(lists.constructionProcurementMethods).toStrictEqual(
        mockConstructionProcurementMethods.data,
      );
      expect(lists.staraProcurementReasons).toStrictEqual(mockStaraProcurementReasons.data);
      expect(lists.projectQualityLevels).toStrictEqual(mockProjectQualityLevels.data);
      expect(lists.constructionPhases).toStrictEqual(mockConstructionPhases.data);
      expect(lists.planningPhases).toStrictEqual(mockPlanningPhases.data);
      expect(lists.responsibleZones).toStrictEqual(mockResponsibleZones.data);
      expect(lists.budgetOverrunReasons).toStrictEqual(mockBudgetOverrunReasons.data);
      expect(hashTags.hashTags).toStrictEqual(sortByHashtagName(mockHashTags.data.hashTags));
      expect(hashTags.popularHashTags).toStrictEqual(mockHashTags.data.popularHashTags);
      // Planning classes
      expect(planningClasses.allClasses).toStrictEqual(mockProjectClasses.data);
      expect(planningClasses.masterClasses).toStrictEqual(mockMasterClasses.data);
      expect(planningClasses.classes).toStrictEqual(mockClasses.data);
      expect(planningClasses.subClasses).toStrictEqual(mockSubClasses.data);
      // Coordinator classes
      expect(coordinationClasses.allClasses).toStrictEqual(mockProjectCoordinatorClasses.data);
      expect(coordinationClasses.masterClasses).toStrictEqual(mockCoordinatorMasterClasses.data);
      expect(coordinationClasses.classes).toStrictEqual(mockCoordinatorClasses.data);
      expect(coordinationClasses.subClasses).toStrictEqual(mockCoordinatorSubClasses.data);
      expect(coordinationClasses.collectiveSubLevels).toStrictEqual(
        mockCoordinatorCollectiveSubLevels.data,
      );
      expect(coordinationClasses.otherClassifications).toStrictEqual(
        mockCoordinatorOtherClassifications.data,
      );
      expect(coordinationClasses.otherClassificationSubLevels).toStrictEqual(
        mockCoordinatorOtherClassificationSubLevels.data,
      );
      // Planning locations
      expect(planningLocations.allLocations).toStrictEqual(mockLocations.data);
      expect(planningLocations.districts).toStrictEqual(mockDistricts.data);
      expect(planningLocations.divisions).toStrictEqual(mockDivisions.data);
      expect(planningLocations.subDivisions).toStrictEqual(mockSubDivisions.data);
      // Coordinator locations
      expect(coordinationLocations.districts).toStrictEqual(mockCoordinatorDistricts.data);
    });
  });

  it('renders TopBar', async () => {
    const { findByTestId } = await render();
    expect(await findByTestId('top-bar')).toBeInTheDocument();
  });

  it('renders SideBar', async () => {
    const { findByTestId } = await render();
    expect(await findByTestId('sidebar')).toBeInTheDocument();
  });

  it('renders app-content', async () => {
    const { container } = await render();
    expect(container.getElementsByClassName('app-content').length).toBe(1);
  });

  it('does not render Loader', async () => {
    const { container } = await render();
    expect(container.getElementsByClassName('loader-overlay').length).toBe(0);
  });

  it('does not render Notification', async () => {
    const { container } = await render();
    expect(container.getElementsByClassName('notifications-container').length).toBe(0);
  });

  it('listens to the project-update event stream and updates redux eventSlice', async () => {
    const { store } = await render();

    await sendProjectUpdateEvent(mockProject.data);

    await waitFor(() => {
      expect(store.getState().events.projectUpdate?.project).toStrictEqual(mockProject.data);
    });
  });

  it('listens to the finance-update event stream and updates redux eventSlice', async () => {
    const { store } = await render();

    await sendFinanceUpdateEvent({ planning: { masterClass: mockMasterClasses.data[0] } });

    await waitFor(() => {
      expect(store.getState().events.financeUpdate?.planning.masterClass).toStrictEqual(
        mockMasterClasses.data[0],
      );
    });
  });

  it('landing on a bad page', async () => {
    const { getByText, getByTestId } = await act(async () =>
      renderWithProviders(
        <Route path="*" element={<App />} />,
        {
          preloadedState: {
            auth: { user: mockUser.data, error: {} },
          },
        },
        { route: '/something-that-does-not-match' },
      ),
    );

    await waitFor(() => {
      expect(getByText('error.404')).toBeInTheDocument();
      expect(getByText('error.pageNotFound')).toBeInTheDocument();
      expect(getByTestId('return-to-frontpage-btn')).toBeInTheDocument();
    });
  });

  describe('before the user is loaded', () => {
    const renderWithoutUser = async (route: string) =>
      await act(async () =>
        renderWithProviders(
          <Route path="*" element={<App />} />,
          { preloadedState: { auth: { user: null, error: null } } },
          { route },
        ),
      );

    it('does not fetch app data or render data routes', async () => {
      const { queryByText } = await renderWithoutUser('/something-that-does-not-match');

      expect(mockedAxios).not.toHaveBeenCalled();
      expect(mockedAxios.get).not.toHaveBeenCalled();
      expect(queryByText('error.pageNotFound')).not.toBeInTheDocument();
    });

    it('renders the access denied view', async () => {
      const { findByText } = await renderWithoutUser('/access-denied');

      expect(await findByText('error.accessDenied')).toBeInTheDocument();
    });
  });

  it('catches a failed planning classes fetch', async () => {
    const { store } = await render();

    mockedAxios.mockRejectedValueOnce(mockError);

    await store.dispatch(
      classApi.endpoints.getPlanningClasses.initiate(new Date().getFullYear(), {
        subscribe: false,
        forceRefetch: true,
      }),
    );

    const storeError = store.getState().class.error as IError;
    expect(storeError.message).toBe(mockError.message);
    expect(storeError.status).toBe(mockError.status);
  });

  it('catches a failed locations fetch', async () => {
    const { store } = await render();

    mockedAxios.mockRejectedValueOnce(mockError);

    await store.dispatch(
      locationApi.endpoints.getPlanningLocations.initiate(new Date().getFullYear(), {
        subscribe: false,
        forceRefetch: true,
      }),
    );

    const storeError = store.getState().location.error as IError;
    expect(storeError.message).toBe(mockError.message);
    expect(storeError.status).toBe(mockError.status);
  });

  it('catches a failed hashtags fetch', async () => {
    const { store } = await render();

    mockedAxios.get.mockRejectedValueOnce(mockError);

    await store.dispatch(getHashTagsThunk());

    const storeError = store.getState().hashTags.error as IError;
    expect(storeError.message).toBe(mockError.message);
    expect(storeError.status).toBe(mockError.status);
  });

  it('catches a failed lists fetch', async () => {
    const { store } = await render();
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      // getListsThunk only rejects when every list request fails.
      mockedAxios.mockRejectedValue(mockError);

      await waitFor(() => store.dispatch(getListsThunk()));

      const storeError = store.getState().lists.error as IError;

      expect(storeError.message).toBe(mockError.message);
      expect(storeError.status).toBe(mockError.status);
      expect(consoleErrorSpy).toHaveBeenCalledWith('Error getting priorities: ', {
        status: mockError.status,
        data: mockError.message,
      });
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('catches a failed groups fetch', async () => {
    const { store } = await render();

    mockedAxios.mockRejectedValueOnce(mockError);

    await store.dispatch(
      groupApi.endpoints.getPlanningGroups.initiate(new Date().getFullYear(), {
        subscribe: false,
        forceRefetch: true,
      }),
    );

    const storeError = store.getState().group.error as IError;

    expect(storeError.message).toBe(mockError.message);
    expect(storeError.status).toBe(mockError.status);
  });
});
