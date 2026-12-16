import axios, { AxiosRequestConfig } from 'axios';
import {
  mockClasses,
  mockMasterClasses,
  mockProjectClasses,
  mockSubClasses,
} from '@/mocks/mockClasses';
import { initialSearchForm } from '@/reducers/searchSlice';
import { RootState, setupStore } from '@/store';
import { renderWithProviders } from '@/utils/testUtils';
import SearchResultsView from './SearchResultsView';
import { mockLongSearchResults, mockSearchResults } from '@/mocks/mockSearch';
import { waitFor, act, within } from '@testing-library/react';
import { mockHashTags } from '@/mocks/mockHashTags';
import { ISearchResults, SearchLimit, SearchOrder } from '@/interfaces/searchInterfaces';
import { Route } from 'react-router';
import PlanningView from '../PlanningView';
import { mockGetResponseProvider } from '@/utils/mockGetResponseProvider';
import mockPlanningViewProjects from '@/mocks/mockPlanningViewProjects';
import { ProjectBasics } from '@/components/Project/ProjectBasics';
import ProjectView from '../ProjectView';
import { mockProjectPhases } from '@/mocks/mockLists';
import { mockError } from '@/mocks/mockError';
import { mockUser } from '@/mocks/mockUsers';
import type { Mocked, MockedFunction } from 'vitest';
import { searchApi } from '@/api/searchApi';

vi.mock('axios');
vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

const mockedAxios = axios as Mocked<typeof axios> & MockedFunction<typeof axios>;
const getAxiosRequestCalls = () =>
  mockedAxios.mock.calls as unknown as Array<[string | AxiosRequestConfig]>;
const getLatestRequestUrl = () => {
  const axiosRequestCalls = getAxiosRequestCalls();
  const config = axiosRequestCalls[axiosRequestCalls.length - 1]?.[0];
  return typeof config === 'string' ? config : (config?.url ?? '');
};

const store = setupStore();

const filledSearchForm = {
  ...initialSearchForm,
  freeSearchParams: {
    '#leikkipaikka': {
      label: '#leikkipaikka',
      value: 'hashtag-1',
      type: 'hashtags',
    },
    '#leikkipuisto': {
      label: '#leikkipuisto',
      value: 'hashtag-2',
      type: 'hashtags',
    },
  },
  masterClass: [
    {
      label: '803 Kadut, liikenneväylät',
      value: '7b69a4ae-5950-4175-a142-66dc9c6306a4',
    },
  ],
  class: [{ label: 'Uudisrakentaminen', value: 'c6294258-41b1-4ad6-afdf-0b10849ca000' }],
};

const searchActiveState: RootState = {
  ...store.getState(),
  search: {
    open: false,
    form: filledSearchForm,
    submittedForm: filledSearchForm,
    activeSearchRequest: {
      params:
        'hashtag=ccf89105-ee58-49f1-be0a-2cffca8711ab&hashtag=50fe7a50-fe4d-4fe2-97b2-44d34a4ce8b4&masterClass=41d6bd7b-4a86-4ea4-95b7-4bff4f179095&class=354edbb1-f257-432c-b5bf-4a7e4f02aeba',
      limit: '10',
      order: 'new',
    },
    lastSearchParams:
      'hashtag=ccf89105-ee58-49f1-be0a-2cffca8711ab&hashtag=50fe7a50-fe4d-4fe2-97b2-44d34a4ce8b4&masterClass=41d6bd7b-4a86-4ea4-95b7-4bff4f179095&class=354edbb1-f257-432c-b5bf-4a7e4f02aeba',
    searchLimit: '10' as SearchLimit,
    searchOrder: 'new' as SearchOrder,
  },
  class: {
    ...store.getState().class,
    planning: {
      ...store.getState().class.planning,
      allClasses: mockProjectClasses.data,
      masterClasses: mockMasterClasses.data,
      classes: mockClasses.data,
      subClasses: mockSubClasses.data,
    },
  },
  lists: {
    ...store.getState().lists,
    phases: mockProjectPhases.data,
  },
  auth: { ...store.getState().auth, user: mockUser.data },
};

const render = async (
  customState?: object,
  searchResults: ISearchResults | null = mockSearchResults.data,
) => {
  const preloadedState = {
    ...store.getState(),
    ...(customState ?? {}),
    auth: { ...store.getState().auth, user: mockUser.data },
  };
  const testStore = setupStore(preloadedState);
  const activeSearchRequest = testStore.getState().search.activeSearchRequest;
  if (activeSearchRequest && searchResults) {
    await testStore.dispatch(
      searchApi.util.upsertQueryData('getSearchResults', activeSearchRequest, searchResults),
    );
  }

  return await act(async () =>
    renderWithProviders(
      <>
        <Route path="/project/:projectId?" element={<ProjectView />}>
          <Route path="basics" element={<ProjectBasics />} />
        </Route>
        <Route path="/" element={<SearchResultsView />} />
        <Route path="/planning" element={<PlanningView />}>
          <Route path=":masterClassId" element={<PlanningView />}>
            <Route path=":classId" element={<PlanningView />}>
              <Route path=":subClassId" element={<PlanningView />}>
                <Route path=":districtId" element={<PlanningView />} />
              </Route>
            </Route>
          </Route>
        </Route>
      </>,
      {
        store: testStore,
      },
    ),
  );
};

describe('SearchResultsView', () => {
  beforeEach(() => {
    mockGetResponseProvider();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('SearchResultsHeader', () => {
    it('renders elements', async () => {
      const { findByText, findByTestId, container } = await render();
      expect(container.getElementsByClassName('search-result-header-container').length).toBe(1);
      expect(container.getElementsByClassName('search-result-page-title').length).toBe(1);
      expect(await findByText('searchResults')).toBeInTheDocument();
      expect(
        container.getElementsByClassName('search-result-terms-and-filters-container').length,
      ).toBe(1);
      expect(container.getElementsByClassName('search-filter-container').length).toBe(1);
      expect(await findByTestId('filterSearchBtn')).toBeInTheDocument();
      expect(container.getElementsByClassName('search-terms-container').length).toBe(1);
    });
  });

  describe('SearchTerms', () => {
    it('removes the missing PW identifier filter and refetches with remaining criteria', async () => {
      const { user, store, findByText, queryByText } = await render({
        ...searchActiveState,
        search: {
          ...searchActiveState.search,
          form: { ...filledSearchForm, withoutHkrId: true },
          submittedForm: { ...filledSearchForm, withoutHkrId: true },
        },
      });
      await user.click(await findByText('searchTag.withoutHkrId'));
      await waitFor(() => expect(store.getState().search.submittedForm.withoutHkrId).toBe(false));
      expect(queryByText('searchTag.withoutHkrId')).not.toBeInTheDocument();
      expect(store.getState().search.form.withoutHkrId).toBe(false);
      expect(store.getState().search.lastSearchParams).toContain('hashtag=');
      expect(store.getState().search.lastSearchParams).not.toContain('withoutHkrId');
      expect(mockedAxios).toHaveBeenCalled();
    });

    it('clears the missing PW identifier filter with clear all', async () => {
      const { user, store, findByText, queryByText } = await render({
        ...searchActiveState,
        search: {
          ...searchActiveState.search,
          form: { ...initialSearchForm, withoutHkrId: true },
          submittedForm: { ...initialSearchForm, withoutHkrId: true },
          lastSearchParams: 'withoutHkrId=true',
        },
      });
      expect(await findByText('searchTag.withoutHkrId')).toBeInTheDocument();
      await user.click(await findByText('emptyTerms'));
      expect(store.getState().search.form).toEqual(initialSearchForm);
      expect(store.getState().search.submittedForm).toEqual(initialSearchForm);
      expect(store.getState().search.lastSearchParams).toBe('');
      expect(store.getState().search.activeSearchRequest).toBeNull();
      expect(queryByText('searchTag.withoutHkrId')).not.toBeInTheDocument();
    });

    it('renders elements', async () => {
      const { container } = await render();
      expect(container.getElementsByClassName('search-terms-container').length).toBe(1);
      expect(container.getElementsByClassName('search-terms').length).toBe(1);
    });

    it('doesnt render empty all button without search terms', async () => {
      const { container } = await render();
      expect(container.getElementsByClassName('empty-all-btn').length).toBe(0);
    });

    it('renders empty button if there are search terms and resets the store if clicked', async () => {
      const { user, store, findAllByTestId, queryAllByTestId, queryByTestId, container } =
        await render(searchActiveState);

      expect((await findAllByTestId('search-term')).length).toBe(4);

      const emptyAllBtn = container.querySelector('#empty-all-btn') as Element;

      expect(emptyAllBtn).toBeInTheDocument();

      await user.click(emptyAllBtn);

      expect(store.getState().search.submittedForm).toStrictEqual(initialSearchForm);
      expect(queryAllByTestId('search-term').length).toBe(0);
      expect(container.querySelector('#empty-all-btn')).toBeNull();
      expect(queryByTestId('search-result-list')).toBeNull();
      expect(container.getElementsByClassName('search-result-card').length).toBe(0);
    });

    it('clears the search results when the last search term is removed', async () => {
      const { user, findByText, findByTestId, queryByTestId } = await render({
        ...searchActiveState,
        search: {
          ...searchActiveState.search,
          form: { ...initialSearchForm, withoutHkrId: true },
          submittedForm: { ...initialSearchForm, withoutHkrId: true },
          lastSearchParams: 'withoutHkrId=true',
        },
      });
      expect(await findByTestId('search-result-list')).toBeInTheDocument();

      await user.click(await findByText('searchTag.withoutHkrId'));

      expect(queryByTestId('search-result-list')).toBeNull();
      expect(await findByText('adviceSearchTitle')).toBeInTheDocument();
    });

    it('renders all terms and sends a new GET request if a term is removed', async () => {
      const { findAllByTestId, findByText, findAllByText, user, store, container } =
        await render(searchActiveState);

      expect((await findAllByTestId('search-term')).length).toBe(4);

      Object.keys(filledSearchForm.freeSearchParams).forEach(async (k) =>
        expect((await findAllByText(k))[0]).toBeInTheDocument(),
      );

      expect(
        await findByText(`searchTag.masterClass: ${filledSearchForm.masterClass[0].label}`),
      ).toBeInTheDocument();

      expect(
        await findByText(`searchTag.class: ${filledSearchForm.class[0].label}`),
      ).toBeInTheDocument();

      const removeFirstTermButton = container.querySelector(
        `#search-term-${mockHashTags.data.hashTags[1].id}`,
      ) as Element;

      expect(removeFirstTermButton).toBeInTheDocument();

      expect(mockedAxios.mock.lastCall).toBe(undefined);

      await user.click(removeFirstTermButton);

      expect(getLatestRequestUrl()).toBe(
        'localhost:4000/projects/search-results/?hashtag=hashtag-1&masterClass=7b69a4ae-5950-4175-a142-66dc9c6306a4&class=c6294258-41b1-4ad6-afdf-0b10849ca000&limit=10&order=new',
      );

      await waitFor(async () => {
        const freeSearchParams = store.getState().search.submittedForm.freeSearchParams;
        expect(!('#leikkipuisto' in freeSearchParams)).toBe(true);
        expect((await findAllByTestId('search-term')).length).toBe(3);
      });
    });
  });

  describe('SearchResultsList', () => {
    it('shows a loading state instead of "not found" while a fresh search is in flight', async () => {
      let resolveSearch: (value: unknown) => void = () => {};
      mockedAxios.mockImplementationOnce(() => new Promise((resolve) => (resolveSearch = resolve)));

      const { findByTestId, queryByTestId } = await render(
        {
          ...searchActiveState,
          search: {
            ...searchActiveState.search,
            activeSearchRequest: { params: 'programmed=true', limit: '10', order: 'new' },
          },
        },
        null,
      );

      expect(await findByTestId('search-results-loading')).toBeInTheDocument();
      expect(queryByTestId('result-not-found')).toBeNull();

      await act(async () => resolveSearch(mockSearchResults));

      expect(await findByTestId('search-result-list')).toBeInTheDocument();
      expect(queryByTestId('search-results-loading')).toBeNull();
    });
    it('renders elements', async () => {
      const { findByTestId, container } = await render();
      expect(container.getElementsByClassName('search-result-list-container').length).toBe(1);
      expect(container.getElementsByClassName('result-list-options-container').length).toBe(1);
      expect(await findByTestId('result-not-found')).toBeInTheDocument();
    });

    it('doesnt render elements if there are no results', async () => {
      const { queryByTestId, container } = await render();
      expect(queryByTestId('search-result-list')).toBeNull();
      expect(queryByTestId('search-order-dropdown')).toBeNull();
      expect(container.getElementsByClassName('search-result-card').length).toBe(0);
    });

    it('renders the list and all search results if there are results', async () => {
      const { findByTestId, container } = await render(searchActiveState);
      expect(await findByTestId('search-result-list')).toBeInTheDocument();
      expect(container.getElementsByClassName('search-result-card').length).toBe(3);
      expect(await findByTestId('search-order-dropdown')).toBeInTheDocument();
    });
  });

  describe('SearchLimitDropdown', () => {
    it('renders elements and 0 results if there are no results', async () => {
      const { findByText, container } = await render();
      expect(container.getElementsByClassName('limit-dropdown-container').length).toBe(1);
      expect(await findByText('0')).toBeInTheDocument();
      expect(await findByText('resultsForSearch')).toBeInTheDocument();
    });

    it('renders limit dropdown and can select a new search limit and sends a GET request when changed', async () => {
      const { container, user, findByText, findByRole, findAllByText } =
        await render(searchActiveState);

      const limitDropdown = container.getElementsByClassName('limit-dropdown-container')[0];

      expect(limitDropdown.childNodes[0]).toHaveTextContent('2');
      expect(limitDropdown.childNodes[0]).toHaveTextContent('resultsForSearch');

      const limitOptions = ['10', '20', '30'];

      const limitSelect = await findByRole('combobox', { name: new RegExp(limitOptions[0], 'i') });

      expect(limitSelect).toBeInTheDocument();

      await user.click(limitSelect);

      limitOptions.forEach(async (lo) => {
        if (lo === limitOptions[0]) {
          expect((await findAllByText(lo)).length).toBe(2);
        } else {
          expect(await findByText(lo)).toBeInTheDocument();
        }
      });

      await user.click(await findByText(limitOptions[2]));

      expect(getLatestRequestUrl()).toContain(`&limit=${limitOptions[2]}`);
    });
  });

  describe('SearchOrderDropdown', () => {
    it('renders if there are search results and can choose order options and send a new GET request when changed', async () => {
      const { user, findByRole, findByText, findByTestId, findAllByText } =
        await render(searchActiveState);

      const orderOptions = [
        'searchOrder.new',
        'searchOrder.old',
        'searchOrder.project',
        'searchOrder.group',
        'searchOrder.phase',
        'searchOrder.alphabetical',
        'searchOrder.alphabeticalDesc',
      ];

      expect(await findByTestId('search-order-dropdown')).toBeInTheDocument();

      await user.click(await findByRole('combobox', { name: /order/i }));

      for (const option of orderOptions) {
        expect((await findAllByText(option))[0]).toBeInTheDocument();
      }

      await user.click(await findByText('searchOrder.project'));

      expect(getLatestRequestUrl()).toContain('&order=project');
    });

    it('keeps the previous results visible when an updated request fails', async () => {
      mockedAxios.mockRejectedValueOnce(mockError);

      const { user, findByRole, findByText, findByTestId } = await render(searchActiveState);
      await user.click(await findByRole('combobox', { name: /order/i }));
      await user.click(await findByText('searchOrder.project'));

      await waitFor(() => expect(getLatestRequestUrl()).toContain('&order=project'));
      expect(await findByTestId('search-result-list')).toBeInTheDocument();
      expect(await findByText('Planning Project 1')).toBeInTheDocument();
    });

    it.each([
      ['searchOrder.alphabetical', 'alphabetical'],
      ['searchOrder.alphabeticalDesc', 'alphabetical_desc'],
    ])('requests alphabetical order with API value %s', async (label, order) => {
      const { user, findByRole, findByText } = await render(searchActiveState);
      await user.click(await findByRole('combobox', { name: /order/i }));
      await user.click(await findByText(label));

      expect(getLatestRequestUrl()).toContain(`&order=${order}`);
    });
  });

  describe('SearchResultsCard', () => {
    it('renders all elements if there are results', async () => {
      const { container, findAllByText, findByTestId } = await render(searchActiveState);

      expect(container.getElementsByClassName('search-result-card').length).toBe(3);
      expect(container.getElementsByClassName('search-result-breadcrumbs').length).toBe(3);
      expect(container.getElementsByClassName('search-result-title-container').length).toBe(3);
      expect(container.getElementsByClassName('search-result-title').length).toBe(3);
      expect(container.getElementsByClassName('custom-tag-container').length).toBe(4);

      const projectCard = container.getElementsByClassName('search-result-card')[0];
      const projectChildren = projectCard.childNodes;

      // Title and status tag
      expect(projectChildren[0]).toHaveTextContent('Planning Project 1');
      expect(projectChildren[0]).toHaveTextContent('option.warrantyPeriod');
      expect(projectChildren[1]).toHaveTextContent('801 Esirakentmainen (kiinteä omaisuus)');
      expect(projectChildren[1]).toHaveTextContent('801 Esirakentmainen (kiinteä omaisuus)');
      expect(projectChildren[1]).toHaveTextContent('TestClass');

      // Both hashTags to renders under project card
      expect(await findByTestId('search-result-hashtags')).toBeInTheDocument();
      expect(projectChildren[2]).toHaveTextContent('#leikkipaikka');
      // Title renders as a link leading to the planning view (whole card is stretched over it via CSS)
      expect((await findAllByText('Planning Project 1'))[0].closest('a')).toHaveAttribute(
        'href',
        '/planning/?masterClass=test-master-class-1&class=test-class-1&project=planning-project-1',
      );

      const classCard = container.getElementsByClassName('search-result-card')[2];
      const classChildren = classCard.childNodes;

      // Title and class tag
      expect(classChildren[0]).toHaveTextContent('Koillinen');
      expect(classChildren[1]).toHaveTextContent('803 Kadut, liikenneväylät');
      expect(classChildren[1]).toHaveTextContent('Uudisrakentaminen');
      expect(classChildren[1]).toHaveTextContent('Koillinen');
      // Title renders as a link leading to the planning view
      expect((await findAllByText('Koillinen'))[0].closest('a')).toHaveAttribute(
        'href',
        '/planning/?masterClass=7b69a4ae-5950-4175-a142-66dc9c6306a4&class=c6294258-41b1-4ad6-afdf-0b10849ca000&subClass=507e3e63-0c09-4c19-8d09-43549dcc65c8',
      );
    });

    it('navigates to the planning view with the project query params when clicking the project card title link', async () => {
      const { findAllByText, user } = await render(searchActiveState);

      await user.click((await findAllByText('Planning Project 1'))[0]);

      expect(window.location.pathname).toBe('/planning/');
      expect(window.location.search).toBe(
        '?masterClass=test-master-class-1&class=test-class-1&project=planning-project-1',
      );
    });

    it('navigates to the planning view with the class query params when clicking the class card title link', async () => {
      const { findAllByText, user } = await render(searchActiveState);

      await user.click((await findAllByText('Koillinen'))[0]);

      expect(window.location.pathname).toBe('/planning/');
      expect(window.location.search).toBe(
        '?masterClass=7b69a4ae-5950-4175-a142-66dc9c6306a4&class=c6294258-41b1-4ad6-afdf-0b10849ca000&subClass=507e3e63-0c09-4c19-8d09-43549dcc65c8',
      );
    });

    it('navigates to the matching group in the planning view', async () => {
      const groupResult = {
        ...mockSearchResults.data.results[2],
        name: 'Test Group',
        id: 'test-group-1',
        type: 'groups' as const,
        path: 'masterClass=test-master-class-1&class=test-class-1',
      };
      const { findByText } = await render(
        {
          ...searchActiveState,
          search: { ...searchActiveState.search },
        },
        { ...mockSearchResults.data, results: [groupResult] },
      );

      expect(await findByText('Test Group')).toHaveAttribute(
        'href',
        '/planning?masterClass=test-master-class-1&class=test-class-1&group=test-group-1',
      );
    });

    it.skip('navigates to the planning view when clicking a result project and focuses the project: ', async () => {
      const { container, user, findByTestId } = await render(searchActiveState);

      const scrollIntoViewMock = vi.fn();

      window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

      const projectCard = container.getElementsByClassName('search-result-card')[0];

      await user.click(projectCard);

      expect(container.getElementsByClassName('planning-view-container')[0]).toBeInTheDocument();

      const project = mockPlanningViewProjects.data.results[0];

      await waitFor(async () => {
        expect(scrollIntoViewMock).toBeCalled();
        expect(
          (await findByTestId(`row-${project.id}-parent-test-class-1`)).classList.contains(
            'searched',
          ),
        ).toBeTruthy();
      });
    });

    it('navigates to the project form when clicking a result project that is not programmed: ', async () => {
      const { user, findByTestId, findAllByText } = await render(searchActiveState);

      await user.click((await findAllByText('Non programmed project'))[0]);

      expect(await findByTestId('project-form')).toBeInTheDocument();
    });

    it('navigates to the project form when clicking the project form button', async () => {
      const { user, findAllByRole, container } = await render(searchActiveState);

      const projectFormButtons = await findAllByRole('button', { name: 'goToProjectForm' });

      expect(projectFormButtons).toHaveLength(2);
      expect(projectFormButtons[0].closest('a')).toHaveAttribute(
        'href',
        '/project/planning-project-1/basics',
      );
      expect(projectFormButtons[1].closest('a')).toHaveAttribute(
        'href',
        '/project/planning-project-2/basics',
      );
      const classCard = container.getElementsByClassName('search-result-card')[2] as HTMLElement;
      expect(
        within(classCard).queryByRole('button', {
          name: 'goToProjectForm',
        }),
      ).not.toBeInTheDocument();

      await user.click(projectFormButtons[0]);

      expect(window.location.pathname).toBe('/project/planning-project-1/basics');
    });
  });

  describe('SearchResultsNotFound', () => {
    it('advices the user to search if there are no results and there are searchTerms', async () => {
      const { findByTestId, findByText } = await render();
      expect(await findByTestId('result-not-found')).toBeInTheDocument();
      expect(await findByText('adviceSearchTitle')).toBeInTheDocument();
      expect(await findByText('adviceSearchText')).toBeInTheDocument();
    });

    it('advices the user to edit search filters if there are no search results and there are searchTerms', async () => {
      const { findByText, container } = await render(
        {
          ...searchActiveState,
          search: { ...searchActiveState.search },
        },
        { ...mockSearchResults.data, results: [], count: 0 },
      );

      expect(container.getElementsByClassName('flex flex-col items-center').length).toBe(1);
      expect(await findByText('resultsNotFoundTitle')).toBeInTheDocument();
      expect(await findByText('resultsNotFoundText')).toBeInTheDocument();
    });

    it('doesnt render if there are results', async () => {
      const { container } = await render(searchActiveState);
      expect(container.getElementsByClassName('flex flex-col items-center').length).toBe(0);
    });
  });

  describe('SearchResultsPagination', () => {
    it('renders only the container if theres less than one page of content', async () => {
      const { queryByTestId, findByTestId } = await render();

      expect(await findByTestId('search-results-pagination-container')).toBeInTheDocument();
      expect(queryByTestId('search-results-pagination')).toBeNull();
    });

    // click the pagination buttons does nothing for some reason
    it('renders the pagination correctly with a search limit of 10', async () => {
      const { findByTestId } = await render(
        {
          ...searchActiveState,
          search: { ...searchActiveState.search },
        },
        mockLongSearchResults.data,
      );

      const pageCount = Math.floor(mockLongSearchResults.data.count / 10) + 1;

      expect(await findByTestId('search-results-pagination')).toBeInTheDocument();
      expect(await findByTestId('search-results-pagination-next-button')).toBeInTheDocument();
      expect(await findByTestId('search-results-pagination-previous-button')).toBeInTheDocument();
      expect(await findByTestId(`search-results-pagination-page-${pageCount}`)).toBeInTheDocument();

      for (let i = 1; i < 8; i++) {
        expect(await findByTestId(`search-results-pagination-page-${i}`)).toBeInTheDocument();
      }
    });

    it('renders the pagination correctly with a search limit of 20', async () => {
      const { findByTestId } = await render(
        {
          ...searchActiveState,
          search: {
            ...searchActiveState.search,
            searchLimit: '20',
          },
        },
        mockLongSearchResults.data,
      );

      const pageCount = Math.floor(mockLongSearchResults.data.count / 20) + 1;

      expect(await findByTestId(`search-results-pagination-page-${pageCount}`)).toBeInTheDocument();
    });

    it('renders the pagination correctly with a search limit of 30', async () => {
      const { findByTestId } = await render(
        {
          ...searchActiveState,
          search: {
            ...searchActiveState.search,
            searchLimit: '30',
          },
        },
        mockLongSearchResults.data,
      );

      const pageCount = Math.floor(mockLongSearchResults.data.count / 30) + 1;

      expect(await findByTestId(`search-results-pagination-page-${pageCount}`)).toBeInTheDocument();
    });

    it('can navigate to the next, previous and any number page and sends a GET request for searchResults', async () => {
      const { findByTestId, user } = await render(
        {
          ...searchActiveState,
          search: { ...searchActiveState.search },
        },
        mockLongSearchResults.data,
      );

      // Next page
      mockedAxios.mockResolvedValueOnce(mockLongSearchResults);
      await user.click(await findByTestId('search-results-pagination-next-button'));
      expect(getLatestRequestUrl()).toContain('page=2');

      // Previous page
      mockedAxios.mockResolvedValueOnce(mockLongSearchResults);
      await user.click(await findByTestId('search-results-pagination-previous-button'));
      expect(getLatestRequestUrl()).toContain('page=1');

      // Page 4
      mockedAxios.mockResolvedValueOnce(mockLongSearchResults);
      await user.click(await findByTestId('search-results-pagination-page-4'));
      expect(getLatestRequestUrl()).toContain('page=4');
    });
  });
});
