import axios from 'axios';
import { Route } from 'react-router';
import { act, screen, waitFor } from '@testing-library/react';
import { API_URL } from '@/config/env';
import { setupStore } from '@/store';
import { mockUser } from '@/mocks/mockUsers';
import { renderWithProviders } from '@/utils/testUtils';
import { mockGetResponseProvider } from '@/utils/mockGetResponseProvider';
import { routeAxiosConfigCallsToMethodMocks } from '@/utils/routeAxiosConfigCallsToMethodMocks';
import AdminForcedToFrame from './AdminForcedToFrame';
import type { Mocked } from 'vitest';

const mockIsConfirmed = vi.fn();
const mockLoadCoordinationData = vi.fn();

vi.mock('axios');
vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());
vi.mock('@/hooks/useConfirmDialog', () => ({
  __esModule: true,
  default: () => ({ isConfirmed: mockIsConfirmed }),
}));
vi.mock('@/App', () => ({
  loadCoordinationData: (...args: unknown[]) => mockLoadCoordinationData(...args),
}));

const mockedAxios = axios as Mocked<typeof axios>;

const render = async (withUser = true) => {
  const store = setupStore();
  const preloadedState = {
    ...store.getState(),
    planning: { ...store.getState().planning, startYear: 2026 },
    auth: { ...store.getState().auth, user: withUser ? mockUser.data : null },
  };
  return await act(async () =>
    renderWithProviders(<Route path="/" element={<AdminForcedToFrame />} />, { preloadedState }),
  );
};

const countGetCalls = () =>
  mockedAxios.get.mock.calls.filter(([url]) => url === `${API_URL}/app-state-value/`).length;

// HDS ToggleButton renders an unlabeled button with aria-pressed.
const getToggle = () => screen.getByRole('button', { pressed: false });

describe('AdminForcedToFrame', () => {
  beforeEach(() => {
    mockGetResponseProvider();
    routeAxiosConfigCallsToMethodMocks(mockedAxios);
    mockIsConfirmed.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders the fetched forced to frame status', async () => {
    const { findByText } = await render();

    expect(await findByText('adminFunctions.forcedtoframestate.locked')).toBeInTheDocument();
    await waitFor(() => expect(getToggle()).not.toBeDisabled());
  });

  it('does not fetch the values before the user is loaded', async () => {
    const { store } = await render(false);

    expect(countGetCalls()).toBe(0);
    expect(getToggle()).toBeDisabled();
    expect(store.getState().notifications).toEqual([]);
  });

  it('PATCHes the status when toggled and refetches the values', async () => {
    mockedAxios.patch.mockResolvedValueOnce({ data: {} });
    const { user } = await render();
    await waitFor(() => expect(getToggle()).not.toBeDisabled());
    const getCallsBefore = countGetCalls();

    await user.click(getToggle());

    await waitFor(() =>
      expect(mockedAxios.patch).toHaveBeenCalledWith(
        `${API_URL}/app-state-value/forced-to-frame-state-id/`,
        { name: 'forcedToFrameStatus', value: true, id: 'forced-to-frame-state-id' },
        expect.anything(),
      ),
    );
    await waitFor(() => expect(countGetCalls()).toBeGreaterThan(getCallsBefore));
  });

  it('shows an error notification when toggling fails', async () => {
    mockedAxios.patch.mockRejectedValueOnce(new Error('API error'));
    const { user, store } = await render();
    await waitFor(() => expect(getToggle()).not.toBeDisabled());

    await user.click(getToggle());

    await waitFor(() =>
      expect(store.getState().notifications).toEqual([
        expect.objectContaining({ message: 'forcedToFrameStatusUpdateError' }),
      ]),
    );
  });

  it('moves the data after confirmation and reloads coordination data', async () => {
    mockedAxios.patch.mockResolvedValueOnce({ data: {} });
    const { getByRole, user, store } = await render();
    const button = getByRole('button', { name: 'adminFunctions.forcedtoframestate.updateData' });
    await waitFor(() => expect(button).not.toBeDisabled());

    await user.click(button);

    await waitFor(() =>
      expect(mockedAxios.patch).toHaveBeenCalledWith(
        `${API_URL}/projects/bulk-update/forced-to-frame/`,
        undefined,
        expect.anything(),
      ),
    );
    await waitFor(() =>
      expect(mockLoadCoordinationData).toHaveBeenCalledWith(expect.any(Function), 2026),
    );
    expect(store.getState().notifications).toEqual([
      expect.objectContaining({ message: 'forcedToFrameUpdated' }),
    ]);
  });

  it('does not move the data when the confirmation is cancelled', async () => {
    mockIsConfirmed.mockResolvedValueOnce(false);
    const { getByRole, user } = await render();
    const button = getByRole('button', { name: 'adminFunctions.forcedtoframestate.updateData' });
    await waitFor(() => expect(button).not.toBeDisabled());

    await user.click(button);

    await waitFor(() => expect(mockIsConfirmed).toHaveBeenCalled());
    expect(mockedAxios.patch).not.toHaveBeenCalled();
    expect(mockLoadCoordinationData).not.toHaveBeenCalled();
  });

  it('does not reload coordination data when moving the data fails', async () => {
    mockedAxios.patch.mockRejectedValueOnce(new Error('API error'));
    const { getByRole, user, store } = await render();
    const button = getByRole('button', { name: 'adminFunctions.forcedtoframestate.updateData' });
    await waitFor(() => expect(button).not.toBeDisabled());

    await user.click(button);

    await waitFor(() =>
      expect(store.getState().notifications).toEqual([
        expect.objectContaining({ message: 'forcedToFrameDataUpdateError' }),
      ]),
    );
    expect(mockLoadCoordinationData).not.toHaveBeenCalled();
  });
});
