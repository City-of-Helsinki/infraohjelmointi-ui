import axios from 'axios';
import { optionWithLabel, renderWithProviders } from '@/utils/testUtils';
import { matchExact } from '@/utils/common';
import { IGroupRequest } from '@/interfaces/groupInterfaces';
import { mockProjectPhases } from '@/mocks/mockLists';
import { act } from 'react';
import { waitFor, within } from '@testing-library/react';
import { setupStore } from '@/store';
import {
  mockClasses,
  mockMasterClasses,
  mockProjectClasses,
  mockSubClasses,
} from '@/mocks/mockClasses';
import {
  mockDistrictOptions,
  mockDistricts,
  mockDivisionOptions,
  mockDivisions,
  mockLocations,
  mockSubDivisionOptions,
} from '@/mocks/mockLocations';
import { CustomContextMenu } from '@/components/CustomContextMenu';
import { GroupDialog } from '@/components/Planning/GroupDialog';
import { mockGroups } from '@/mocks/mockGroups';
import PlanningView from '@/views/PlanningView';
import { Route } from 'react-router';
import mockProject from '@/mocks/mockProject';
import { mockClassFinances } from '@/mocks/mockClassFinances';
import { mockGetResponseProvider } from '@/utils/mockGetResponseProvider';
import { routeAxiosConfigCallsToMethodMocks } from '@/utils/routeAxiosConfigCallsToMethodMocks';
import { mockUser } from '@/mocks/mockUsers';
import type { Mocked } from 'vitest';
import i18n from 'i18next';

vi.mock('axios');
vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

beforeAll(() => i18n.init({ lng: 'cimode' }));

const store = setupStore();

const render = async ({
  subClasses = mockSubClasses.data,
  koillinenSubClassName,
  editGroupId,
}: {
  subClasses?: typeof mockSubClasses.data;
  koillinenSubClassName?: string;
  editGroupId?: string;
} = {}) => {
  const projectClasses = mockProjectClasses.data.map((projectClass) =>
    projectClass.id === '507e3e63-0c09-4c19-8d09-43549dcc65c8' && koillinenSubClassName
      ? { ...projectClass, name: koillinenSubClassName }
      : projectClass,
  );
  const visibleSubClasses = subClasses.map((subClass) =>
    subClass.id === '507e3e63-0c09-4c19-8d09-43549dcc65c8' && koillinenSubClassName
      ? { ...subClass, name: koillinenSubClassName }
      : subClass,
  );

  return await act(async () =>
    renderWithProviders(
      <Route
        path="/"
        element={
          editGroupId ? (
            <GroupDialog isOpen handleClose={vi.fn()} editMode id={editGroupId} projects={[]} />
          ) : (
            <>
              <PlanningView />
              <CustomContextMenu />
            </>
          )
        }
      >
        <Route path="/planning" element={<PlanningView />} />
      </Route>,
      {
        preloadedState: {
          class: {
            ...store.getState().class,
            planning: {
              ...store.getState().class.planning,
              allClasses: projectClasses,
              masterClasses: mockMasterClasses.data,
              classes: mockClasses.data,
              subClasses: visibleSubClasses,
            },
          },
          location: {
            ...store.getState().location,
            planning: {
              ...store.getState().location.planning,
              allLocations: mockLocations.data,
              districts: mockDistricts.data,
              divisions: mockDivisions.data,
            },
          },
          group: {
            ...store.getState().group,
            planning: { ...store.getState().group.planning, groups: mockGroups.data },
          },
          lists: {
            ...store.getState().lists,
            phases: mockProjectPhases.data,
            projectDistricts: mockDistrictOptions.data,
            projectDivisions: mockDivisionOptions.data,
            projectSubDivisions: mockSubDivisionOptions.data,
          },
          auth: {
            ...store.getState().auth,
            user: mockUser.data,
          },
        },
      },
    ),
  );
};
const mockedAxios = axios as Mocked<typeof axios>;

describe('GroupDialog', () => {
  beforeEach(() => {
    mockGetResponseProvider();
    routeAxiosConfigCallsToMethodMocks(mockedAxios);
  });

  afterEach(async () => {
    vi.clearAllMocks();
  });

  it('renders the component wrappers', async () => {
    const renderResult = await render();
    const { findByTestId, user } = renderResult;
    await user.click(await findByTestId('new-item-button'));
    expect(await findByTestId('open-summing-group-dialog')).toBeInTheDocument();
  });

  it('renders group creation modal', async () => {
    const renderResult = await render();
    const { findByRole, user, findByTestId } = renderResult;

    await user.click(await findByTestId('new-item-button'));
    expect(await findByTestId('open-summing-group-dialog')).toBeInTheDocument();
    // Open modal
    await user.click(await findByTestId('open-summing-group-dialog'));
    const dialog = within(await findByRole('dialog'));

    // Expect all elements
    expect(await dialog.findByText(`groupForm.name`)).toBeInTheDocument();
    expect(await dialog.findByText(`groupForm.groupCreationDescription1`)).toBeInTheDocument();
    expect(await dialog.findByText(`groupForm.groupCreationDescription2`)).toBeInTheDocument();
    expect(await dialog.findByText('groupForm.name')).toBeInTheDocument();
    expect(await dialog.findByText('groupForm.masterClass')).toBeInTheDocument();
    expect(await dialog.findByText('groupForm.class')).toBeInTheDocument();
    expect(await dialog.findByText('groupForm.subClass')).toBeInTheDocument();
    expect(await dialog.findByText('groupForm.searchForProjects')).toBeInTheDocument();

    // Show advance fields in modal
    await user.click(
      await dialog.findByRole('button', { name: matchExact('groupForm.openAdvanceFilters') }),
    );
    expect(await dialog.findByText('groupForm.district')).toBeInTheDocument();
    expect(await dialog.findByText('groupForm.division')).toBeInTheDocument();
    expect(await dialog.findByText('groupForm.subDivision')).toBeInTheDocument();
    expect(
      await dialog.findByRole('button', { name: 'groupForm.createGroup' }),
    ).toBeInTheDocument();
    expect(await dialog.findByRole('button', { name: 'cancel' })).toBeInTheDocument();
  });

  it('can create new group with the groups form', async () => {
    vi.setConfig({ testTimeout: 10000 });
    const renderResult = await render();

    const mockPostResponse = {
      data: {
        id: 'e39a5f66-8be5-4cd8-9a8a-16f69cc02c18',
        name: 'test-group-1',
        projects: ['mock-project-id'],
        location: 'test-mock-district-option-1',
        locationRelation: 'koilinen-district-test',
        classRelation: '507e3e63-0c09-4c19-8d09-43549dcc65c8',
        finances: mockClassFinances,
      },
    };

    const mockSuggestionsResponse = {
      data: {
        results: [
          {
            ...mockProject.data,
            name: 'Vanha yrttimaantie',
            projectClass: '507e3e63-0c09-4c19-8d09-43549dcc65c8',
            projectLocation: 'koilinen-district-test',
            projectDistrict: 'test-mock-district-option-1',
          },
        ],
        count: 1,
      },
    };

    mockedAxios.get.mockResolvedValue(mockSuggestionsResponse);
    mockedAxios.post.mockResolvedValueOnce(mockPostResponse);

    const { user, findAllByTestId, findByTestId, findByRole, findByText, findAllByText } =
      renderResult;
    await user.click(await findByTestId('new-item-button'));

    expect(await findByTestId('open-summing-group-dialog')).toBeInTheDocument();

    // Open modal
    await user.click(await findByTestId('open-summing-group-dialog'));

    const modal = await findByRole('dialog');
    const dialog = within(modal);

    const submitButton = await dialog.findByTestId('create-group-button');
    expect(submitButton).toBeDisabled();

    await user.type(await dialog.findByText('groupForm.name'), 'test-group-1');
    expect(submitButton).toBeDisabled();

    await user.click(
      document.getElementById('select-field-masterClass-toggle-button') as HTMLElement,
    );

    const masterClassMenu = await findByRole('combobox', { name: /groupForm.masterClass/i });
    await user.click(masterClassMenu);
    await user.click((await findAllByText(matchExact('803 Kadut, liikenneväylät')))[1]);
    expect(submitButton).toBeDisabled();

    const classMenu = await findByRole('combobox', { name: /groupForm.class/i });
    await user.click(classMenu);
    await user.click(await findByText(matchExact('Uudisrakentaminen')));
    expect(submitButton).toBeDisabled();
    expect(
      within(dialog.getByTestId('subClass')).queryByText('validation.required'),
    ).not.toBeInTheDocument();

    const subClassMenu = await findByRole('combobox', { name: /groupForm.subClass/i });
    await user.click(subClassMenu);
    await user.click(await findByText(matchExact('Koillinen')));
    expect(submitButton).toBeEnabled();

    await user.click(await dialog.findByText(matchExact(`groupForm.openAdvanceFilters`)));

    const districtMenu = await findByRole('combobox', { name: /groupForm.district/i });
    await user.click(districtMenu);
    await user.click((await findAllByText(matchExact('Koillinen')))[1]);

    expect(await findByRole('combobox', { name: /groupForm.division/i })).toBeInTheDocument();
    expect(await findByRole('combobox', { name: /groupForm.subDivision/i })).toBeInTheDocument();

    await user.click(await dialog.findByText(matchExact('groupForm.closeAdvanceFilters')));
    expect(dialog.queryByRole('combobox', { name: /groupForm.district/i })).toBeNull();
    expect(submitButton).toBeEnabled();
    await user.type(
      await findByRole('combobox', { name: /groupForm.searchForProjects/i }),
      'Vanha',
    );

    const project = await dialog.findByRole('option', optionWithLabel('Vanha yrttimaantie'));
    await user.click(project);
    expect(await findAllByTestId('project-selections')).toHaveLength(1);

    const getRequest = mockedAxios.get.mock;

    const year = new Date().getFullYear();

    // Check that the correct url was called
    expect(getRequest.lastCall![0]).toBe(
      `localhost:4000/projects/?class=c6294258-41b1-4ad6-afdf-0b10849ca000&inGroup=false&year=${year}&forcedToFrame=false&direct=false&programmed=true`,
    );

    expect(submitButton).toBeEnabled();

    // mock get request made by usePLanningRows to rebuild the row under selected district/location
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        results: [
          {
            ...mockSuggestionsResponse.data.results[0],
            projectGroup: mockPostResponse.data.id,
          },
        ],
        count: 1,
      },
    });

    // waiting for user to be navigated to correct class/district in planning view
    await waitFor(async () => {
      await user.click(submitButton);
    });

    await act(async () => {
      const formPostRequest = mockedAxios.post.mock.lastCall![1] as IGroupRequest;

      expect(formPostRequest.classRelation).toEqual(mockPostResponse.data.classRelation);
      expect(formPostRequest.locationRelation).toEqual(mockPostResponse.data.locationRelation);
      expect(formPostRequest.location).toEqual(mockPostResponse.data.location);
      expect(formPostRequest.projects).toEqual(mockPostResponse.data.projects);
    });

    // Check if the planning view has navigated to correct subclass/district
    // Checking if district header exists, meaning we are in the correct district balk
    expect(
      await findByTestId(`head-${mockPostResponse.data.locationRelation}`),
    ).toBeInTheDocument();
    // Check if new created group header exists
    expect(await findByTestId(`head-${mockPostResponse.data.id}`)).toBeInTheDocument();
    await user.click(await findByTestId(`expand-${mockPostResponse.data.id}`));
    expect(await findByText('Vanha yrttimaantie')).toBeInTheDocument();
  });

  it('does not require a subclass when the selected class has no subclass options', async () => {
    const { user, findByTestId, findByRole, findAllByText, findByText } = await render({
      subClasses: [],
    });

    await user.click(await findByTestId('new-item-button'));
    await user.click(await findByTestId('open-summing-group-dialog'));

    const dialog = within(await findByRole('dialog'));
    const submitButton = await dialog.findByTestId('create-group-button');

    await user.type(await dialog.findByText('groupForm.name'), 'group-without-subclass');
    await user.click(
      document.getElementById('select-field-masterClass-toggle-button') as HTMLElement,
    );
    await user.click(await findByRole('combobox', { name: /groupForm.masterClass/i }));
    await user.click((await findAllByText(matchExact('803 Kadut, liikenneväylät')))[1]);
    await user.click(await findByRole('combobox', { name: /groupForm.class/i }));
    await user.click(await findByText(matchExact('Uudisrakentaminen')));

    expect(await findByRole('combobox', { name: /groupForm.subClass/i })).toBeInTheDocument();
    expect(submitButton).toBeEnabled();
  });

  it('requires a matching district for a special subclass', async () => {
    const { user, findByTestId, findByRole, findAllByText, findByText } = await render({
      koillinenSubClassName: 'Koillinen suurpiiri',
    });

    await user.click(await findByTestId('new-item-button'));
    await user.click(await findByTestId('open-summing-group-dialog'));

    const dialog = within(await findByRole('dialog'));
    const submitButton = await dialog.findByTestId('create-group-button');

    await user.type(await dialog.findByText('groupForm.name'), 'special-district-group');
    await user.click(
      document.getElementById('select-field-masterClass-toggle-button') as HTMLElement,
    );
    await user.click(await findByRole('combobox', { name: /groupForm.masterClass/i }));
    await user.click((await findAllByText(matchExact('803 Kadut, liikenneväylät')))[1]);
    await user.click(await findByRole('combobox', { name: /groupForm.class/i }));
    await user.click(await findByText(matchExact('Uudisrakentaminen')));
    const subClassMenu = await findByRole('combobox', { name: /groupForm.subClass/i });
    await user.click(subClassMenu);
    await user.click(await findByText(matchExact('Koillinen suurpiiri')));
    expect(subClassMenu).toHaveAccessibleName(/Koillinen suurpiiri/);

    mockedAxios.post.mockResolvedValueOnce({
      data: {
        id: 'unexpected-group',
        name: 'special-district-group',
        projects: [],
        location: '',
        locationRelation: null,
        classRelation: '507e3e63-0c09-4c19-8d09-43549dcc65c8',
        finances: mockClassFinances,
      },
    });
    await user.click(submitButton);
    expect(mockedAxios.post).not.toHaveBeenCalled();
    let districtMenu = await findByRole('combobox', { name: /groupForm.district/i });
    expect(districtMenu).toHaveAttribute('aria-label', expect.stringContaining('Pakollinen'));
    expect(await dialog.findByText('validation.required')).toBeInTheDocument();

    await user.click(districtMenu);
    await user.click(await findByText(matchExact('Eteläinen')));
    expect(submitButton).toBeDisabled();

    districtMenu = await findByRole('combobox', { name: /groupForm.district/i });
    if (districtMenu.getAttribute('aria-expanded') !== 'true') {
      await user.click(districtMenu);
    }
    const districtList = await dialog.findByRole('listbox');
    await user.click(within(districtList).getByText('Koillinen', { exact: true }));
    expect(districtMenu).toHaveAccessibleName(/Koillinen/);
    await waitFor(() => expect(submitButton).toBeEnabled());
  });

  it('edits an existing group and submits its mapped form values', async () => {
    const { user, findByRole } = await render({ editGroupId: 'test-group-1' });

    const dialog = within(await findByRole('dialog'));
    const masterClass = await dialog.findByRole('combobox', { name: /groupForm.masterClass/i });
    expect(masterClass).toHaveAttribute('aria-disabled', 'true');
    expect(await dialog.findByDisplayValue('Test Group 1')).toBeInTheDocument();

    const nameInput = await dialog.findByDisplayValue('Test Group 1');
    await user.clear(nameInput);
    await user.type(nameInput, 'Updated group name');

    mockedAxios.patch.mockResolvedValueOnce({
      data: { ...mockGroups.data[0], name: 'Updated group name' },
    });
    await user.click(await dialog.findByTestId('save-group-button'));

    await waitFor(() => {
      expect(mockedAxios.patch).toHaveBeenCalled();
    });
    const patchRequest = mockedAxios.patch.mock.calls.find(([url]) =>
      String(url).includes('/project-groups/test-group-1/'),
    );
    expect(patchRequest?.[1]).toMatchObject({
      name: 'Updated group name',
      location: 'test-mock-district-option-1',
      classRelation: '507e3e63-0c09-4c19-8d09-43549dcc65c8',
    });
  });
});
