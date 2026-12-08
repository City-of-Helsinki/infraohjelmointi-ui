import SideBar from './SideBar';
import { renderWithProviders } from '@/utils/testUtils';
import { matchExact } from '@/utils/common';
import { act } from 'react';
import { Route } from 'react-router';
import { setupStore } from '@/store';
import { mockGetResponseProvider } from '@/utils/mockGetResponseProvider';
import PlanningView from '@/views/PlanningView';
import { mockProjectPhases } from '@/mocks/mockLists';
import { mockUser, createMockUserWithAdGroups } from '@/mocks/mockUsers';
import { UserRole } from '@/interfaces/userInterfaces';

vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

vi.mock('axios');

const store = setupStore();

const render = async () =>
  await act(async () =>
    renderWithProviders(
      <>
        <Route path="*" element={<SideBar />} />
        <Route path="/coordination" element={<PlanningView />} />
        <Route path="/planning" element={<PlanningView />} />
        <Route path="/my-workload" element={<div data-testid="my-workload-view" />} />
      </>,
      {
        preloadedState: {
          auth: { user: mockUser.data, error: {} },
          project: {
            ...store.getState().project,
          },
          lists: {
            ...store.getState().lists,
            phases: mockProjectPhases.data,
          },
        },
      },
    ),
  );

describe('SideBar', () => {
  const navItems = ['coordination', 'planning', 'reports', 'myWorkload', 'admin'];

  const spyScrollTo = vi.fn();
  Object.defineProperty(global.window, 'scrollTo', { value: spyScrollTo });

  beforeEach(() => {
    mockGetResponseProvider();
    spyScrollTo.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders component wrapper', async () => {
    const { getByTestId } = await render();
    expect(getByTestId('sidebar')).toBeInTheDocument();
  });

  it('renders the correct amount of navItems', async () => {
    const { getByTestId, getByRole } = await render();

    expect(getByTestId('sidebar').childElementCount).toBe(navItems.length);

    navItems.forEach((n) => {
      expect(getByRole('button', { name: n })).toBeInTheDocument();
    });
  });

  it('can navigate to coordination view', async () => {
    const { getByRole, user, container } = await render();
    await user.click(getByRole('button', { name: matchExact(navItems[0]) }));
    expect(container.getElementsByClassName('planning-view-container')[0]).toBeInTheDocument();
  });

  it('can navigate to planning view', async () => {
    const { getByRole, user, container } = await render();
    await user.click(getByRole('button', { name: matchExact(navItems[1]) }));
    expect(container.getElementsByClassName('planning-view-container')[0]).toBeInTheDocument();
  });

  it('can navigate to my workload view', async () => {
    const { getByRole, user, getByTestId } = await render();
    await user.click(getByRole('button', { name: matchExact(navItems[3]) }));
    expect(getByTestId('my-workload-view')).toBeInTheDocument();
  });

  it('enables reports but not coordination for a viewer', async () => {
    const { getByRole } = await act(async () =>
      renderWithProviders(<Route path="*" element={<SideBar />} />, {
        preloadedState: {
          auth: { user: createMockUserWithAdGroups([UserRole.VIEWER]), error: {} },
        },
      }),
    );

    expect(getByRole('button', { name: matchExact('reports') })).toBeEnabled();
    expect(getByRole('button', { name: matchExact('coordination') })).toBeDisabled();
  });
});
