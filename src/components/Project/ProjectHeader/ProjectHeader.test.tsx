import { renderWithProviders } from '@/utils/testUtils';
import ProjectHeader from './ProjectHeader';
import axios from 'axios';
import mockProject from '@/mocks/mockProject';
import { IProject } from '@/interfaces/projectInterfaces';
import { matchExact } from '@/utils/common';
import { routeAxiosConfigCallsToMethodMocks } from '@/utils/routeAxiosConfigCallsToMethodMocks';
import { Route } from 'react-router';
import { setupStore } from '@/store';
import { mockGroups } from '@/mocks/mockGroups';
import { waitFor } from '@testing-library/react';
import type { Mocked } from 'vitest';

vi.mock('axios');
vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());
vi.mock('@/utils/yupLocale', () => ({ requiredMessage: () => 'Project name is required' }));

const mockedAxios = axios as Mocked<typeof axios>;

const store = setupStore();

const render = async () =>
  renderWithProviders(<Route path="/" element={<ProjectHeader project={mockProject.data} />} />, {
    preloadedState: {
      project: {
        count: 1,
        error: null,
        page: 1,
        isSaving: false,
        mode: 'edit',
      },
      group: {
        ...store.getState().group,
        planning: { ...store.getState().group.planning, groups: mockGroups.data },
      },
    },
  });

describe('ProjectHeader', () => {
  beforeEach(() => {
    routeAxiosConfigCallsToMethodMocks(mockedAxios);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders all component wrappers', async () => {
    const { getByTestId } = await render();

    expect(getByTestId('project-header')).toBeInTheDocument();
    expect(getByTestId('project-header-center')).toBeInTheDocument();
    expect(getByTestId('project-header-right')).toBeInTheDocument();
  });

  it('renders all left side elements', async () => {
    const { getByRole, getByText, getByTestId } = await render();

    const { name, phase, address } = mockProject.data;

    expect(getByRole('button', { name: /edit-project-name/i })).toBeInTheDocument();
    expect(getByTestId('project-header-name-fields')).toHaveTextContent(matchExact(name));
    expect(getByText(matchExact(phase.value))).toBeInTheDocument();
    expect(getByText(matchExact(address || ''))).toBeInTheDocument();
  });

  it('renders all right side elements', async () => {
    const { getByText } = await render();

    expect(getByText(/inGroup/i)).toBeInTheDocument();
    expect(getByText('Test Group 1')).toBeInTheDocument();
  });

  it('can autosave patch a form value', async () => {
    const { queryByRole, getByRole, user, getByText } = await render();
    const expectedName = 'New name';
    const expectedAddress = 'New address 123';
    const expectedPostalCode = '00100';
    const expectedCity = 'Helsinki';
    const project = mockProject.data;

    const responseProject: IProject = {
      ...project,
      name: expectedName,
      address: expectedAddress,
      postalCode: expectedPostalCode,
      city: expectedCity,
    };

    mockedAxios.patch.mockResolvedValue({ data: responseProject });

    // Open edit mode
    await user.click(getByRole('button', { name: /edit-project-name/i }));

    const nameField = getByRole('textbox', { name: 'project-name' });
    const addressField = getByRole('textbox', { name: 'project-address' });
    const postalCodeField = getByRole('textbox', { name: 'project-postal-code' });
    const cityField = getByRole('textbox', { name: 'project-city' });

    await user.clear(nameField);
    await user.type(nameField, expectedName);
    await user.clear(addressField);
    await user.type(addressField, expectedAddress);
    await user.type(postalCodeField, expectedPostalCode);
    await user.type(cityField, expectedCity);

    // Close edit mode
    await user.click(getByRole('button', { name: /edit-project-name/i }));
    await waitFor(() => expect(queryByRole('textbox')).toBeNull());

    const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
    expect(formPatchRequest.name).toEqual(expectedName);
    expect(getByText(matchExact(expectedName))).toBeInTheDocument();
    expect(formPatchRequest.address).toEqual(expectedAddress);
    expect(getByText(matchExact(expectedAddress))).toBeInTheDocument();
    expect(formPatchRequest.postalCode).toEqual(expectedPostalCode);
    expect(getByText(matchExact(expectedPostalCode))).toBeInTheDocument();
    expect(formPatchRequest.city).toEqual(expectedCity);
    expect(getByText(matchExact(expectedCity))).toBeInTheDocument();
  });

  it.each(['', '   '])(
    'keeps editing open for invalid name %j and closes after correction',
    async (value) => {
      const { user, getByRole, queryByRole, findByText } = await render();
      mockedAxios.patch.mockResolvedValue({ data: mockProject.data });

      await user.click(getByRole('button', { name: /edit-project-name/i }));

      const nameField = getByRole('textbox', { name: 'project-name' });
      await user.clear(nameField);
      if (value) await user.type(nameField, value);
      await user.click(getByRole('button', { name: /edit-project-name/i }));

      expect(getByRole('textbox', { name: 'project-name' })).toBeInTheDocument();
      expect(await findByText('Project name is required')).toBeVisible();
      expect(mockedAxios.patch).not.toHaveBeenCalled();

      await user.clear(nameField);
      await user.type(nameField, 'Valid project name');
      await user.click(getByRole('button', { name: /edit-project-name/i }));

      await waitFor(() => expect(queryByRole('textbox', { name: 'project-name' })).toBeNull());
      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
    },
  );

  it('allows saving an empty project address', async () => {
    const { user, getByRole, queryByRole } = await render();
    mockedAxios.patch.mockResolvedValue({ data: { ...mockProject.data, address: '' } });

    await user.click(getByRole('button', { name: /edit-project-name/i }));

    const addressField = getByRole('textbox', { name: 'project-address' });
    await user.clear(addressField);
    await user.click(getByRole('button', { name: /edit-project-name/i }));

    await waitFor(() => expect(queryByRole('textbox', { name: 'project-address' })).toBeNull());
    await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
    expect(mockedAxios.patch.mock.lastCall?.[1]).toHaveProperty('address');
  });
});
