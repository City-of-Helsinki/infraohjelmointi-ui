import axios from 'axios';
import { act } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router';
import { renderWithProviders } from '@/utils/testUtils';
import { ICoordinatorNote } from '@/interfaces/noteInterfaces';
import CoordinatorNotes from './CoordinatorNotes';
import type { Mocked, MockedFunction } from 'vitest';

vi.mock('axios');
vi.mock('i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('i18next')>()),
  t: (key: string) => key,
}));
const mockedAxios = axios as Mocked<typeof axios> & MockedFunction<typeof axios>;

const id = 'class-1';
const year = 2026;

const createNote = (overrides: Partial<ICoordinatorNote>): ICoordinatorNote => ({
  id: 'note-1',
  coordinatorNote: 'Existing note',
  year,
  coordinatorClassName: '8 03 Liikenneväylät',
  coordinatorClass: id,
  updatedByFirstName: 'Matti',
  updatedByLastName: 'Meikäläinen',
  updatedBy: 'user-1',
  createdDate: '2026-12-01T10:00:00+02:00',
  ...overrides,
});

const existingNote = createNote({});
const otherYearNote = createNote({ id: 'note-2', coordinatorNote: 'Other year', year: 2027 });

let serverNotes: ICoordinatorNote[];
let failPost: boolean;

const render = async () =>
  await act(async () =>
    renderWithProviders(
      <Route
        path="/"
        element={
          <>
            <div data-testid="outside">outside</div>
            <CoordinatorNotes id={id} name="8 03 Liikenneväylät" type="masterClass" year={year} />
          </>
        }
      />,
    ),
  );

const noteButton = () => document.getElementById('coordinator-note') as HTMLElement;

const openModal = async (user: Awaited<ReturnType<typeof render>>['user']) => {
  await user.click(noteButton());
  return screen.findByTestId('coordinator-notes-modal');
};

describe('CoordinatorNotes', () => {
  beforeEach(() => {
    serverNotes = [existingNote, otherYearNote];
    failPost = false;
    mockedAxios.mockImplementation((async ({
      method,
      data,
    }: {
      method?: string;
      data?: ICoordinatorNote;
    }) => {
      if (method === 'POST') {
        if (failPost) {
          throw new Error('API error');
        }
        const created = { ...data, id: 'note-new', createdDate: '2026-12-10T10:00:00+02:00' };
        serverNotes = [...serverNotes, created as ICoordinatorNote];
        return { data: created };
      }
      return { data: serverNotes };
    }) as unknown as typeof axios);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('toggles the modal with the note button and shows only the notes of the cell', async () => {
    const { user } = await render();
    expect(screen.queryByTestId('coordinator-notes-modal')).toBeNull();

    const modal = await openModal(user);
    expect(await within(modal).findByText('Existing note')).toBeInTheDocument();
    expect(within(modal).queryByText('Other year')).toBeNull();
    // masterClass names are shown without the 4-character number prefix
    expect(within(modal).getByRole('heading', { level: 1 })).toHaveTextContent('Liikenneväylät');

    await user.click(noteButton());
    expect(screen.queryByTestId('coordinator-notes-modal')).toBeNull();
  });

  it('closes the modal with the close icon', async () => {
    const { user } = await render();
    const modal = await openModal(user);

    await user.click(modal.querySelector('.close-icon') as Element);

    expect(screen.queryByTestId('coordinator-notes-modal')).toBeNull();
  });

  it('closes the modal when clicking outside of it', async () => {
    const { user } = await render();
    await openModal(user);

    await user.click(screen.getByTestId('outside'));

    expect(screen.queryByTestId('coordinator-notes-modal')).toBeNull();
  });

  it('keeps the modal open while using the add-note dialog and closes only the dialog on cancel', async () => {
    const { user } = await render();
    const modal = await openModal(user);

    await user.click(within(modal).getByRole('button', { name: 'addNewNote' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'Draft');
    expect(screen.getByTestId('coordinator-notes-modal')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('coordinator-notes-modal')).toBeInTheDocument();
  });

  it('adds a note, closes the dialog and shows the new note in the open modal', async () => {
    const { user, store } = await render();
    const modal = await openModal(user);

    await user.click(within(modal).getByRole('button', { name: 'addNewNote' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'New note');
    await user.click(within(dialog).getByRole('button', { name: 'addNote' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(mockedAxios).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        data: expect.objectContaining({
          coordinatorNote: 'New note',
          coordinatorClass: id,
          coordinatorClassName: '8 03 Liikenneväylät',
          year,
        }),
      }),
    );
    expect(
      await within(screen.getByTestId('coordinator-notes-modal')).findByText('New note'),
    ).toBeInTheDocument();
    expect(store.getState().notifications.map(({ title }) => title)).toEqual(['noteAddSuccess']);
  });

  it('does not submit a whitespace-only coordinator note', async () => {
    const { user } = await render();
    const modal = await openModal(user);

    await user.click(within(modal).getByRole('button', { name: 'addNewNote' }));
    const dialog = await screen.findByRole('dialog');
    const textarea = within(dialog).getByRole('textbox', { name: /note/ });
    await user.type(textarea, '   ');
    await user.click(within(dialog).getByRole('button', { name: 'addNote' }));

    expect(dialog).toBeInTheDocument();
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(textarea).toHaveAccessibleDescription('validation.required');
    expect(within(dialog).getByText('validation.required')).toBeVisible();
    expect(mockedAxios).not.toHaveBeenCalledWith(expect.objectContaining({ method: 'POST' }));

    await user.clear(textarea);
    await user.type(textarea, 'Valid note');
    await waitFor(() => expect(textarea).toHaveAttribute('aria-invalid', 'false'));
    expect(within(dialog).queryByText('validation.required')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'addNote' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(mockedAxios).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        data: expect.objectContaining({ coordinatorNote: 'Valid note' }),
      }),
    );
  });

  it('keeps the dialog open when adding a note fails', async () => {
    failPost = true;
    const { user, store } = await render();
    const modal = await openModal(user);

    await user.click(within(modal).getByRole('button', { name: 'addNewNote' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'New note');
    await user.click(within(dialog).getByRole('button', { name: 'addNote' }));

    await waitFor(() =>
      expect(store.getState().notifications.map(({ title }) => title)).toEqual(['noteAddError']),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(screen.getByRole('dialog')).getByRole('textbox')).toHaveValue('New note');
    expect(screen.getByTestId('coordinator-notes-modal')).toBeInTheDocument();
  });
});
