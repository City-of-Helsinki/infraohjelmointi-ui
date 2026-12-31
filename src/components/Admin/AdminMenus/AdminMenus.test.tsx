import { renderWithProviders } from '@/utils/testUtils';
import AdminMenus from './AdminMenus';
import AdminMenusCard from './AdminMenusCard';
import TooltipEditor from './TooltipEditor';
import { setupStore, RootState } from '@/store';
import { act } from 'react';
import { Route } from 'react-router';
import { fireEvent, render as renderComponent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { useOptions } from '@/hooks/useOptions';
import axios from 'axios';
import type { MockedFunction } from 'vitest';

const translations = vi.hoisted(() => ({
  categoryTooltip: 'projectForm.categoryTooltip',
  language: 'fi',
}));

vi.mock('react-i18next', async () => {
  const mock = (await import('@/mocks/mockI18next')).default();
  return {
    ...mock,
    useTranslation: () => ({
      t: (key: string) =>
        key === 'projectForm.categoryTooltip' ? translations.categoryTooltip : key,
      i18n: { language: translations.language, resolvedLanguage: translations.language },
    }),
  };
});
vi.mock('axios');

const mockedAxios = axios as MockedFunction<typeof axios>;

const ResponsiblePersonOptionsConsumer = () => {
  const options = useOptions('responsiblePersons');

  return (
    <ul data-testid="responsible-person-options">
      {options.map((option) => (
        <li key={option.value}>{option.label}</li>
      ))}
    </ul>
  );
};

describe('AdminMenus', () => {
  const baseStore = setupStore();

  const mockListsState: Partial<RootState['lists']> = {
    categories: [
      { id: '1', value: 'K1', order: 1 },
      { id: '2', value: 'K2', order: 2 },
    ],
  };

  const render = async (listsState: Partial<RootState['lists']> = mockListsState) =>
    await act(async () =>
      renderWithProviders(<Route path="/" element={<AdminMenus />} />, {
        preloadedState: {
          lists: {
            ...baseStore.getState().lists,
            ...listsState,
          },
        },
      }),
    );

  beforeAll(() => {
    class MockIntersectionObserver implements Partial<IntersectionObserver> {
      observe = vi.fn();
      disconnect = vi.fn();
    }

    Object.defineProperty(window, 'IntersectionObserver', {
      writable: true,
      configurable: true,
      value: MockIntersectionObserver as unknown as typeof IntersectionObserver,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    translations.categoryTooltip = 'projectForm.categoryTooltip';
    translations.language = 'fi';
  });

  it('renders side navigation and cards', async () => {
    await render();

    expect(screen.getByTestId('admin-menus-card-categories')).toBeInTheDocument();
    expect(screen.getByTestId('admin-menus-category-tooltip')).toBeInTheDocument();
    expect(screen.getByTestId('admin-menus-side-navigation')).toBeInTheDocument();
    expect(screen.getByTestId('value-0')).toBeInTheDocument();
    expect(screen.getByTestId('value-0')).toHaveTextContent('K1');
    expect(screen.getByTestId('value-1')).toBeInTheDocument();
    expect(screen.getByTestId('value-1')).toHaveTextContent('K2');
  });

  it('opens add dialog when clicking add button', async () => {
    const { user } = await render();

    const addRowButton = screen.getByTestId('admin-menus-card-add-row-button-categories');
    expect(addRowButton).toBeInTheDocument();
    await user.click(addRowButton);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('adminFunctions.menus.addItemDialogHeader')).toBeInTheDocument();
    expect(screen.getByTestId('add-menu-item-input-value')).toBeInTheDocument();
  });

  it('opens edit dialog when clicking edit icon', async () => {
    const { user } = await render();

    const editButton = screen.getByTestId('admin-menus-edit-button-id-1');
    expect(editButton).toBeInTheDocument();
    await user.click(editButton);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('adminFunctions.menus.editItemDialogHeader')).toBeInTheDocument();
    expect(screen.getByTestId('edit-menu-item-input-value')).toBeInTheDocument();
    expect(screen.getByTestId('edit-menu-item-input-value')).toHaveValue('option.K1');
  });

  it('saves menu item overrides in the active language', async () => {
    translations.language = 'sv';
    const { user } = await render();

    await user.click(screen.getByTestId('admin-menus-edit-button-id-1'));
    const input = screen.getByTestId('edit-menu-item-input-value');
    await user.clear(input);
    await user.type(input, 'Svensk etikett');

    mockedAxios.mockResolvedValue({ data: [] });
    await user.click(screen.getByTestId('submit-menu-item-button'));
    await waitFor(() =>
      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          url: expect.stringMatching(/\/translation-overrides\/$/),
          data: {
            overrides: [
              {
                language: 'sv',
                target: { targetType: 'label', listType: 'categories', itemId: '1' },
                content: 'Svensk etikett',
              },
              {
                language: 'sv',
                target: { targetType: 'description', listType: 'categories', itemId: '1' },
                content: 'projectData.category.K1',
              },
            ],
          },
        }),
      ),
    );
  });

  it('preserves tooltip edits on rerender and reloads them when the translation changes', async () => {
    translations.categoryTooltip = '<p>Original <strong>tooltip</strong></p>';
    const user = userEvent.setup();
    const store = setupStore();
    const card = () => (
      <Provider store={store}>
        <AdminMenusCard
          path="/categories/"
          listType="categories"
          onEditMenuItem={vi.fn()}
          onAddMenuItem={vi.fn()}
          onDeleteMenuItem={vi.fn()}
        />
      </Provider>
    );
    const { rerender } = renderComponent(card());
    const input = screen.getByLabelText('adminFunctions.translations.categoryTooltip');
    expect(input).toHaveValue('Original **tooltip**');

    await user.clear(input);
    await user.type(input, 'Draft');
    rerender(card());
    expect(input).toHaveValue('Draft');

    mockedAxios.mockResolvedValueOnce({ data: {} }).mockResolvedValueOnce({ data: {} });
    await user.click(screen.getByTestId('save-category-tooltip'));
    await waitFor(() =>
      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          url: expect.stringMatching(/\/translation-overrides\/$/),
          data: {
            language: 'fi',
            target: { targetType: 'tooltip', name: 'category' },
            content: [{ type: 'paragraph', children: [{ type: 'text', text: 'Draft' }] }],
          },
        }),
      ),
    );
    await waitFor(() => expect(screen.getByTestId('reset-category-tooltip')).toBeEnabled());
    await user.click(screen.getByTestId('reset-category-tooltip'));
    await waitFor(() =>
      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          data: {
            language: 'fi',
            target: { targetType: 'tooltip', name: 'category' },
            reset: true,
          },
        }),
      ),
    );

    translations.categoryTooltip = '<p>Updated <strong>tooltip</strong></p>';
    rerender(card());
    expect(screen.getByLabelText('adminFunctions.translations.categoryTooltip')).toHaveValue(
      'Updated **tooltip**',
    );
  });

  it('saves and resets the specified tooltip and clears the draft when the target changes', async () => {
    translations.language = 'sv';
    const user = userEvent.setup();
    const store = setupStore();
    const editor = (name: 'category' | 'priority') => (
      <Provider store={store}>
        <TooltipEditor name={name} label={`${name} label`} tooltipHtml="<p>Original</p>" />
      </Provider>
    );
    const { rerender } = renderComponent(editor('priority'));
    const input = screen.getByLabelText('priority label');
    await user.clear(input);
    await user.type(input, 'Priority draft');

    mockedAxios.mockResolvedValueOnce({ data: {} }).mockResolvedValueOnce({ data: {} });
    await user.click(screen.getByTestId('save-priority-tooltip'));
    await waitFor(() =>
      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            language: 'sv',
            target: { targetType: 'tooltip', name: 'priority' },
            content: [{ type: 'paragraph', children: [{ type: 'text', text: 'Priority draft' }] }],
          },
        }),
      ),
    );
    await waitFor(() =>
      expect(store.getState().notifications).toEqual([
        expect.objectContaining({
          color: 'success',
          title: 'tooltipSaveSuccess',
          message: 'tooltipSaveSuccess',
          type: 'toast',
        }),
      ]),
    );
    await waitFor(() => expect(screen.getByTestId('reset-priority-tooltip')).toBeEnabled());
    await user.click(screen.getByTestId('reset-priority-tooltip'));
    await waitFor(() =>
      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            language: 'sv',
            target: { targetType: 'tooltip', name: 'priority' },
            reset: true,
          },
        }),
      ),
    );

    rerender(editor('category'));
    expect(screen.getByLabelText('category label')).toHaveValue('Original');
  });

  it('shows validation errors and retains the draft without sending an invalid tooltip', async () => {
    const user = userEvent.setup();
    renderComponent(
      <Provider store={setupStore()}>
        <TooltipEditor name="category" label="Tooltip" tooltipHtml="<p>Original</p>" />
      </Provider>,
    );
    const input = screen.getByLabelText('Tooltip');
    fireEvent.change(input, { target: { value: 'Text <tag>' } });
    await user.click(screen.getByTestId('save-category-tooltip'));

    expect(
      screen.getByText('adminFunctions.translations.tooltipHtmlNotAllowed'),
    ).toBeInTheDocument();
    expect(input).toHaveValue('Text <tag>');
    expect(mockedAxios).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'Valid text' } });
    expect(
      screen.queryByText('adminFunctions.translations.tooltipHtmlNotAllowed'),
    ).not.toBeInTheDocument();
    mockedAxios.mockResolvedValueOnce({ data: {} });
    await user.click(screen.getByTestId('save-category-tooltip'));
    await waitFor(() => expect(mockedAxios).toHaveBeenCalledTimes(1));
  });

  it('shows save and reset failures and clears the error on a successful retry', async () => {
    const user = userEvent.setup();
    const store = setupStore();
    renderComponent(
      <Provider store={store}>
        <TooltipEditor name="category" label="Tooltip" tooltipHtml="<p>Original</p>" />
      </Provider>,
    );
    mockedAxios.mockRejectedValueOnce({ status: 400, message: 'Bad request' });
    await user.click(screen.getByTestId('save-category-tooltip'));
    expect(
      await screen.findByText('adminFunctions.translations.tooltipSaveError'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Tooltip')).toHaveValue('Original');
    expect(store.getState().notifications).toEqual([]);

    mockedAxios.mockRejectedValueOnce({ status: 500, message: 'Server error' });
    await user.click(screen.getByTestId('reset-category-tooltip'));
    expect(
      await screen.findByText('adminFunctions.translations.tooltipResetError'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('adminFunctions.translations.tooltipSaveError'),
    ).not.toBeInTheDocument();

    mockedAxios.mockResolvedValueOnce({ data: {} });
    await user.click(screen.getByTestId('reset-category-tooltip'));
    await waitFor(() =>
      expect(
        screen.queryByText('adminFunctions.translations.tooltipResetError'),
      ).not.toBeInTheDocument(),
    );
    expect(store.getState().notifications).toEqual([]);
  });

  it('updates responsible person options immediately after adding a responsible person via admin menu', async () => {
    mockedAxios.mockResolvedValueOnce({
      data: {
        id: '11',
        firstName: 'Matti',
        lastName: 'Metsanen',
        email: 'matti.metsanen@example.com',
        title: 'Engineer',
        phone: '0501234567',
      },
    });

    const { user } = await act(async () =>
      renderWithProviders(
        <Route
          path="/"
          element={
            <>
              <AdminMenus />
              <ResponsiblePersonOptionsConsumer />
            </>
          }
        />,
        {
          preloadedState: {
            lists: {
              ...baseStore.getState().lists,
              ...mockListsState,
              responsiblePersonsRaw: [
                {
                  id: '10',
                  firstName: 'Aino',
                  lastName: 'Aalto',
                  email: 'aino.aalto@example.com',
                  title: 'Planner',
                  phone: '0401234567',
                },
              ],
              responsiblePersons: [{ id: '10', value: 'Aalto Aino' }],
            },
          },
        },
      ),
    );

    expect(screen.getByTestId('responsible-person-options')).toHaveTextContent('Aalto Aino');
    expect(screen.getByTestId('responsible-person-options')).not.toHaveTextContent(
      'Metsanen Matti',
    );

    await user.click(screen.getByTestId('admin-menus-card-add-row-button-responsiblePersonsRaw'));

    await user.type(screen.getByTestId('add-menu-item-input-first-name'), 'Matti');
    await user.type(screen.getByTestId('add-menu-item-input-last-name'), 'Metsanen');
    await user.type(screen.getByTestId('add-menu-item-input-title'), 'Engineer');
    await user.type(screen.getByTestId('add-menu-item-input-email'), 'matti.metsanen@example.com');
    await user.type(screen.getByTestId('add-menu-item-input-phone-number'), '0501234567');

    await user.click(screen.getByTestId('submit-person-type-menu-item-button'));

    await waitFor(() => {
      expect(screen.getByTestId('responsible-person-options')).toHaveTextContent('Metsanen Matti');
    });
    expect(mockedAxios).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringMatching(/\/persons\/$/),
        method: 'POST',
        data: {
          firstName: 'Matti',
          lastName: 'Metsanen',
          email: 'matti.metsanen@example.com',
          phone: '0501234567',
          title: 'Engineer',
        },
      }),
    );
  });
});
