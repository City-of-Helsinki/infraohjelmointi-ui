import axios from 'axios';
import { RootState, setupStore } from '@/store';
import { CustomRenderResult, renderWithProviders } from '@/utils/testUtils';
import { Route } from 'react-router';
import { mockGetResponseProvider } from '@/utils/mockGetResponseProvider';
import { act, waitFor, within, screen } from '@testing-library/react';
import AdminView from './AdminView';
import { mockHashTags } from '@/mocks/mockHashTags';
import AdminFunctions from '@/components/Admin/AdminFunctions';
import AdminHashtags from '@/components/Admin/AdminHashtags';
import { adminFunctions } from '@/interfaces/adminInterfaces';
import { mockUser } from '@/mocks/mockUsers';
import { hashTagsApi, sortByHashtagName } from '@/api/hashTagsApi';
import { routeAxiosConfigCallsToMethodMocks } from '@/utils/routeAxiosConfigCallsToMethodMocks';
import type { Mocked } from 'vitest';

vi.mock('axios');
vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

const store = setupStore();
const mockedAxios = axios as Mocked<typeof axios>;

const selectCachedHashTags = (state: RootState) =>
  hashTagsApi.endpoints.getHashTags.select()(state).data;

const defaultState: RootState = {
  ...store.getState(),
  auth: {
    ...store.getState().auth,
    user: {
      ...mockUser.data,
    },
  },
};

const render = async (
  customState?: object | null,
  customRoute?: string,
): Promise<CustomRenderResult> =>
  await act(async () =>
    renderWithProviders(
      <>
        <Route path="/admin" element={<AdminView />}>
          <Route path="functions" element={<AdminFunctions />} />
          <Route path="hashtags" element={<AdminHashtags />} />
        </Route>
      </>,
      {
        preloadedState: customState ?? defaultState,
      },
      { route: customRoute ? customRoute : '/admin/functions' },
    ),
  );

// The add button stays disabled until the hashtags have loaded
const openAddHashtagDialog = async ({ findByTestId, user }: CustomRenderResult) => {
  const addButton = await findByTestId('add-hashtag-button');
  await waitFor(() => expect(addButton).toBeEnabled());
  await user.click(addButton);
};

describe('AdminView', () => {
  beforeEach(() => {
    mockGetResponseProvider();
    routeAxiosConfigCallsToMethodMocks(mockedAxios);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders the title and admin functions using the outlet and has the unimplemented functions disabled', async () => {
    const { findByTestId, getByTestId } = await render();

    expect(await findByTestId('admin-view-title')).toHaveTextContent('helloUser');

    const enabledFunctions = ['hashtags', 'menus', 'forcedtoframestate', 'personaldataretention'];
    adminFunctions.forEach((af) => {
      expect(getByTestId(`admin-card-${af}`)).toBeInTheDocument();
      if (enabledFunctions.includes(af)) {
        expect(getByTestId(`admin-card-button-${af}`)).not.toBeDisabled();
      } else {
        expect(getByTestId(`admin-card-button-${af}`)).toBeDisabled();
      }
    });
  });

  it('can navigate to admin hashtags', async () => {
    const { findByTestId, user } = await render();
    const hashtagsButton = await findByTestId('admin-card-button-hashtags');

    await user.click(hashtagsButton);

    const title = await findByTestId('admin-view-title');

    expect(title).not.toHaveTextContent('helloUser');
    expect(title).toHaveTextContent('adminFunctions.hashtags.name');
    expect(await findByTestId('admin-hashtags')).toBeInTheDocument();
  });

  describe('AdminHashtags', () => {
    it('renders 10 hashtag rows at a time to the table and can move with the pagination', async () => {
      const { findByTestId, queryByTestId } = await render(null, '/admin/hashtags');

      const allHashtags = sortByHashtagName(mockHashTags.data.hashTags);
      const firstPageHashtags = allHashtags.slice(0, 10);
      const secondPageHashtags = allHashtags.slice(10, 20);

      expect(await findByTestId('value-0')).toHaveTextContent(allHashtags[0].value);

      // Renders the first 10 hashtags and creates a cell for each key in the hashtags object
      firstPageHashtags.forEach(async (fph, i) => {
        Object.keys(fph).forEach(async (k) => {
          if (k !== 'id') {
            expect(await findByTestId(`${k}-${i}`));
          }
        });
      });

      // Doesn't render an 11th hashtag row
      expect(queryByTestId('value-10')).toBeNull();

      // Renders two pages (1 and 2)
      expect(
        (await findByTestId('hds-pagination')).getElementsByTagName('ul')[0].children.length,
      ).toBe(2);

      const nextButton = screen.getByRole('button', { name: /Seuraava/i });
      expect(nextButton).toBeInTheDocument();
      // Renders the rest of the hashtags and creates a cell for each key in the hashtags object
      secondPageHashtags.forEach(async (fph, i) => {
        Object.keys(fph).forEach(async (k) => {
          if (k !== 'id') {
            expect(await findByTestId(`${k}-${i}`));
          }
        });
      });
    });

    it('can search for hashtags in the table', async () => {
      const { findByTestId, user } = await render(null, '/admin/hashtags');
      const toolbar = await findByTestId('admin-hashtags-toolbar');
      const clearButton = within(toolbar).getByRole('button', { name: 'clearSearchField' });

      expect(clearButton).toBe(
        toolbar.querySelector("button[class*='TextInput-module_clearButton']"),
      );

      await user.type(toolbar.getElementsByTagName('input')[0], 'testhashtag');

      // displays the hashtags that contain the search word
      expect(await findByTestId('value-0')).toHaveTextContent('testhashtag1');

      for (let i = 1; i < 5; i++) {
        expect(await findByTestId(`value-${i - 1}`)).toHaveTextContent(`testhashtag${i}`);
      }

      await user.clear(
        (await findByTestId('admin-hashtags-toolbar')).getElementsByTagName('input')[0],
      );

      // resets the list after clearing the search field
      expect(await findByTestId('value-0')).toHaveTextContent('aukio/tori');
    });

    it('finds hashtags even if the search word casing differs', async () => {
      const { findByTestId, user } = await render(null, '/admin/hashtags');

      const searchInput = (await findByTestId('admin-hashtags-toolbar')).getElementsByTagName(
        'input',
      )[0];

      await user.type(searchInput, 'TESTHASHTAG');

      await waitFor(() => expect(screen.getByTestId('value-0')).toHaveTextContent('testhashtag1'));

      for (let i = 1; i < 5; i++) {
        expect(await findByTestId(`value-${i - 1}`)).toHaveTextContent(`testhashtag${i}`);
      }
      expect(screen.queryByTestId('value-4')).toBeNull();
    });

    it('can archive a hashtag by patching', async () => {
      const hashtagToPatch = sortByHashtagName(mockHashTags.data.hashTags)[0];
      const patchHashtagResponse = { data: { ...hashtagToPatch, archived: true } };

      mockedAxios.patch.mockResolvedValueOnce(patchHashtagResponse);

      const { findByTestId, user, store } = await render(null, '/admin/hashtags');

      const hashtagIdToPatch = hashtagToPatch.id;

      expect(await findByTestId(`archive-hashtag-${hashtagIdToPatch}`)).toHaveTextContent(
        'archive',
      );
      expect(await findByTestId(`archived-0`)).toHaveTextContent('inUse');
      await user.click(await findByTestId(`archive-hashtag-${hashtagIdToPatch}`));

      expect(mockedAxios.patch).toHaveBeenCalledWith(
        `localhost:4000/project-hashtags/${hashtagIdToPatch}/`,
        {
          archived: true,
        },
        expect.anything(),
      );

      const response = await mockedAxios.patch.mock.results[0].value;

      expect(response).toStrictEqual(patchHashtagResponse);

      await waitFor(() =>
        expect(selectCachedHashTags(store.getState())?.hashTags[0].archived).toBeTruthy(),
      );
      expect(store.getState().notifications).toEqual([
        expect.objectContaining({ message: 'hashtagPatchSuccess' }),
      ]);

      await waitFor(async () => {
        expect(await findByTestId(`archive-hashtag-${hashtagIdToPatch}`)).toHaveTextContent(
          'restore',
        );
        expect(await findByTestId(`archived-0`)).toHaveTextContent('archived');
      });
    });

    it('can add a new hashtag', async () => {
      const newHashtagResponse = {
        data: {
          value: 'aakkonen',
          id: 'hashtag-12',
          usageCount: 0,
          archived: false,
          createdDate: '2023-08-04T15:51:02.348709+03:00',
        },
      };

      mockedAxios.post.mockResolvedValueOnce(newHashtagResponse);

      const renderResult = await render(null, '/admin/hashtags');
      const { findByTestId, user, findByRole, store } = renderResult;

      await openAddHashtagDialog(renderResult);

      const dialog = within(await findByRole('dialog'));

      expect(await dialog.findByText(`addHashTag`)).toBeInTheDocument();
      expect(await dialog.findByText(`hashtagName`)).toBeInTheDocument();
      expect(await dialog.findByText(`save`)).toBeInTheDocument();
      expect(await dialog.findByText(`cancel`)).toBeInTheDocument();

      await user.type(await dialog.findByTestId('hashtag-name-input'), 'aakkonen');
      await user.click(await dialog.findByTestId('submit-hashtag-button'));

      const response = await mockedAxios.post.mock.results[0].value;

      expect(response).toStrictEqual(newHashtagResponse);

      expect(mockedAxios.post).toHaveBeenCalledWith('localhost:4000/project-hashtags/', {
        value: 'aakkonen',
      });

      // Adds it alphabetically to the top of the hashtags list
      await waitFor(() =>
        expect(selectCachedHashTags(store.getState())?.hashTags[0]).toStrictEqual(
          newHashtagResponse.data,
        ),
      );

      // Renders the new hashtag at the top of the table
      await waitFor(async () => {
        expect(await findByTestId('value-0')).toHaveTextContent(newHashtagResponse.data.value);
      });
    });

    it('does not submit a whitespace-only hashtag name', async () => {
      const renderResult = await render(null, '/admin/hashtags');
      const { user, findByRole } = renderResult;

      await openAddHashtagDialog(renderResult);
      const dialog = within(await findByRole('dialog'));
      await user.type(await dialog.findByTestId('hashtag-name-input'), '   ');
      await user.click(await dialog.findByTestId('submit-hashtag-button'));

      expect(mockedAxios.post).not.toHaveBeenCalled();
      expect(await dialog.findByText('validation.required')).toBeInTheDocument();
    });

    it('rejects hashtags over 100 characters and accepts exactly 100', async () => {
      const hashtag = 'a'.repeat(100);
      mockedAxios.post.mockResolvedValueOnce({ data: { id: 'hashtag-100', value: hashtag } });
      const renderResult = await render(null, '/admin/hashtags');
      const { user, findByRole } = renderResult;

      await openAddHashtagDialog(renderResult);
      const dialog = within(await findByRole('dialog'));
      const input = await dialog.findByTestId('hashtag-name-input');
      await user.type(input, `${hashtag}a`);
      await user.click(await dialog.findByTestId('submit-hashtag-button'));

      expect(mockedAxios.post).not.toHaveBeenCalled();
      expect(await dialog.findByText('validation.maxLength')).toBeVisible();

      await user.click(input);
      await user.keyboard('{Backspace}');
      await user.click(await dialog.findByTestId('submit-hashtag-button'));

      await waitFor(() =>
        expect(mockedAxios.post).toHaveBeenCalledWith('localhost:4000/project-hashtags/', {
          value: hashtag,
        }),
      );
    });

    it('shows an error toast and keeps the hashtag state when archiving fails', async () => {
      mockedAxios.patch.mockRejectedValueOnce({ status: 500, message: 'Server error' });

      const { findByTestId, user, store } = await render(null, '/admin/hashtags');
      const hashtagIdToPatch = mockHashTags.data.hashTags[0].id;

      await user.click(await findByTestId(`archive-hashtag-${hashtagIdToPatch}`));

      await waitFor(() =>
        expect(store.getState().notifications).toEqual([
          expect.objectContaining({ message: 'hashtagPatchError' }),
        ]),
      );
      expect(await findByTestId(`archive-hashtag-${hashtagIdToPatch}`)).toHaveTextContent(
        'archive',
      );
    });

    it('shows a field error without a toast and clears it when the dialog is closed', async () => {
      // Shape produced by the axios interceptor for the API's default DRF validation error
      mockedAxios.post.mockRejectedValueOnce({
        status: 400,
        message: 'Request failed with status code 400',
        value: ['Hashtag already exists with the same name'],
      });

      const renderResult = await render(null, '/admin/hashtags');
      const { findByTestId, user, findByRole, store } = renderResult;

      await openAddHashtagDialog(renderResult);
      const dialog = within(await findByRole('dialog'));

      await user.type(await dialog.findByTestId('hashtag-name-input'), 'leikkipaikka');
      await user.click(await dialog.findByTestId('submit-hashtag-button'));

      expect(await dialog.findByText('error.hashtagUnique')).toBeInTheDocument();
      expect(store.getState().notifications).toEqual([]);

      await user.click(await dialog.findByText('cancel'));
      await user.click(await findByTestId('add-hashtag-button'));

      const reopenedDialog = within(await findByRole('dialog'));
      expect(reopenedDialog.queryByText('error.hashtagUnique')).not.toBeInTheDocument();
    });

    it('shows an error toast when adding a hashtag fails without field errors', async () => {
      mockedAxios.post.mockRejectedValueOnce({ status: 500, message: 'Server error' });

      const renderResult = await render(null, '/admin/hashtags');
      const { user, findByRole, store } = renderResult;

      await openAddHashtagDialog(renderResult);
      const dialog = within(await findByRole('dialog'));

      await user.type(await dialog.findByTestId('hashtag-name-input'), 'aakkonen');
      await user.click(await dialog.findByTestId('submit-hashtag-button'));

      await waitFor(() =>
        expect(store.getState().notifications).toEqual([
          expect.objectContaining({ message: 'hashtagPostError' }),
        ]),
      );
    });

    it('does not allow adding a hashtag when loading the hashtags fails', async () => {
      const defaultGet = mockedAxios.get.getMockImplementation();
      mockedAxios.get.mockImplementation((url: string, config?: unknown) =>
        url.endsWith('/project-hashtags/')
          ? (Promise.reject(new Error('Hashtags failed')) as ReturnType<typeof mockedAxios.get>)
          : (defaultGet?.(url, config as never) as ReturnType<typeof mockedAxios.get>),
      );

      const { findByTestId, store } = await render(null, '/admin/hashtags');

      await waitFor(() =>
        expect(store.getState().notifications).toEqual([
          expect.objectContaining({ message: 'hashtagGetError' }),
        ]),
      );
      expect(await findByTestId('add-hashtag-button')).toBeDisabled();
    });
  });
});
