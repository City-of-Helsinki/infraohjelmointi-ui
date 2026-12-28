import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders, withMockAuthUserAdGroups } from '@/utils/testUtils';
import { Route } from 'react-router';
import { act } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import ConstructionHandoverForm from './ConstructionHandoverForm';
import { createConstructionHandover, createProject } from '@/mocks/createMocks';
import { ConstructionHandoverStatus } from '@/interfaces/constructionHandoverInterfaces';
import { UserRole } from '@/interfaces/userInterfaces';
import { RootState, setupStore } from '@/store';
import i18n from 'i18next';

const mockPatchConstructionHandover = vi.fn();
const mockTransitionConstructionHandoverStatus = vi.fn();
const mockPostHandoverAttachment = vi.fn();
const mockDeleteHandoverAttachment = vi.fn();
const mockIsConfirmed = vi.fn();

vi.mock('@/api/constructionHandoverApi', () => ({
  usePatchConstructionHandoverMutation: () => [mockPatchConstructionHandover],
  useTransitionConstructionHandoverStatusMutation: () => [mockTransitionConstructionHandoverStatus],
  usePostConstructionHandoverFinancingMutation: () => [vi.fn()],
  usePatchConstructionHandoverFinancingMutation: () => [vi.fn()],
  useDeleteConstructionHandoverFinancingMutation: () => [vi.fn()],
  usePostHandoverAttachmentMutation: () => [mockPostHandoverAttachment, { isLoading: false }],
  useDeleteHandoverAttachmentMutation: () => [mockDeleteHandoverAttachment],
}));

vi.mock('@/hooks/useConfirmDialog', () => ({
  __esModule: true,
  default: () => ({
    isConfirmed: mockIsConfirmed,
  }),
}));

vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

beforeAll(() => i18n.init({ lng: 'cimode' }));

vi.mock('hds-react', async () => {
  const actual = await vi.importActual<typeof import('hds-react')>('hds-react');

  return {
    ...actual,
    Button: ({
      children,
      onClick,
      type = 'button',
    }: {
      children?: ReactNode;
      onClick?: ButtonHTMLAttributes<HTMLButtonElement>['onClick'];
      type?: ButtonHTMLAttributes<HTMLButtonElement>['type'];
    }) => (
      <button type={type} onClick={onClick}>
        {children}
      </button>
    ),
    IconLink: () => <span aria-hidden="true" />,
  };
});

function setupConstructionHandoverForm(
  constructionHandoverOverrides = {},
  projectOverrides = {},
  preloadedState: Partial<RootState> = withMockAuthUserAdGroups([UserRole.PLANNER]),
) {
  const constructionHandover = createConstructionHandover({
    linkDesignDrawings: 'https://example.com/design-drawings',
    linkCostAllocation: 'https://example.com/cost-allocation',
    linkContractBoundaries: 'https://example.com/contract-boundaries',
    ...constructionHandoverOverrides,
  });
  const project = createProject(projectOverrides);

  return renderWithProviders(
    <Route
      path="/"
      element={
        <ConstructionHandoverForm constructionHandover={constructionHandover} project={project} />
      }
    />,
    {
      preloadedState,
    },
  );
}

describe('ConstructionHandoverForm copy link', () => {
  it('copies to clipboard and dispatches success notification when copy button is clicked', async () => {
    const { store } = await act(async () => setupConstructionHandoverForm());

    const writeTextSpy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    const copyButton = screen.getByRole('button', { name: 'copyLink' });

    await act(async () => {
      fireEvent.click(copyButton);
    });

    await waitFor(() => {
      expect(writeTextSpy).toHaveBeenCalledWith(window.location.href);
      expect(store.getState().notifications).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            title: 'linkCopied',
            message: 'linkCopiedToClipboard',
            type: 'toast',
            color: 'success',
            duration: 3500,
          }),
        ]),
      );
    });

    writeTextSpy.mockRestore();
  });

  it('dispatches error notification when clipboard write fails', async () => {
    const { store } = await act(async () => setupConstructionHandoverForm());

    const writeTextSpy = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValueOnce(new Error('Clipboard unavailable'));

    const copyButton = screen.getByRole('button', { name: 'copyLink' });

    await act(async () => {
      fireEvent.click(copyButton);
    });

    await waitFor(() => {
      expect(store.getState().notifications).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            title: 'undefined',
            message: 'linkCopyFailed',
            type: 'toast',
            color: 'error',
            duration: 3500,
          }),
        ]),
      );
    });

    writeTextSpy.mockRestore();
  });
});

describe('ConstructionHandoverForm submit', () => {
  beforeEach(() => {
    mockPatchConstructionHandover.mockClear();
  });

  it('does not show required errors when a field is cleared and blurred before submission', async () => {
    await act(async () => setupConstructionHandoverForm());
    const name = screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i });
    const description = screen.getByRole('textbox', {
      name: /constructionHandoverForm\.description/i,
    });

    expect(name).toBeRequired();
    expect(description).toBeRequired();
    expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required');

    await act(async () => {
      fireEvent.change(name, { target: { value: '' } });
      fireEvent.blur(name);
    });
    expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required');
    expect(screen.getByTestId('description')).not.toHaveTextContent('validation.required');
  });

  it('saves an incomplete draft without enforcing transition requirements', async () => {
    mockPatchConstructionHandover.mockReturnValue({ unwrap: () => Promise.resolve() });
    await act(async () =>
      setupConstructionHandoverForm({
        name: '',
        description: '',
        constructionStart: null,
        constructionEnd: null,
        personPlanning: null,
        personFinancing: null,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'constructionHandoverForm.saveDraft' }));

    await waitFor(() => {
      expect(mockPatchConstructionHandover).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: '',
            description: '',
            constructionStart: null,
            constructionEnd: null,
            personPlanning: '',
            personFinancing: '',
          }),
        }),
      );
    });
  });

  it('submits form and calls patch mutation with mapped payload', async () => {
    await act(async () =>
      setupConstructionHandoverForm({
        constructionStart: '2026-01-01',
        constructionEnd: '2026-02-01',
      }),
    );

    const submitButton = screen.getByRole('button', {
      name: 'constructionHandoverForm.saveDraft',
    });

    await act(async () => {
      fireEvent.click(submitButton);
    });

    await waitFor(() => {
      expect(mockPatchConstructionHandover).toHaveBeenCalledWith({
        id: 'handover-1',
        data: {
          name: 'Test Handover',
          description: 'This is a test construction handover.',
          constructionProcurementMethod: '',
          staraProcurementReason: '',
          constructionStart: '01.01.2026',
          constructionEnd: '01.02.2026',
          otherTimelineNotes: '',
          personPlanning: 'person-1',
          personFinancing: 'person-2',
          totalCost: null,
          linkDesignDrawings: 'https://example.com/design-drawings',
          linkCostAllocation: 'https://example.com/cost-allocation',
          linkContractBoundaries: 'https://example.com/contract-boundaries',
        },
      });
    });
  });

  it('maps totalCost as number when untouched form has initial value', async () => {
    await act(async () =>
      setupConstructionHandoverForm({
        constructionStart: '2026-01-01',
        constructionEnd: '2026-02-01',
        totalCost: 75000,
      }),
    );

    const submitButton = screen.getByRole('button', {
      name: 'constructionHandoverForm.saveDraft',
    });

    await act(async () => {
      fireEvent.click(submitButton);
    });

    await waitFor(() => {
      expect(mockPatchConstructionHandover).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totalCost: 75000,
          }),
        }),
      );
    });
  });

  it('maps totalCost as null when form field is empty', async () => {
    await act(async () =>
      setupConstructionHandoverForm({
        constructionStart: '2026-01-01',
        constructionEnd: '2026-02-01',
        totalCost: null,
      }),
    );

    const submitButton = screen.getByRole('button', {
      name: 'constructionHandoverForm.saveDraft',
    });

    await act(async () => {
      fireEvent.click(submitButton);
    });

    await waitFor(() => {
      expect(mockPatchConstructionHandover).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totalCost: null,
          }),
        }),
      );
    });
  });

  it('maps totalCost as null when value is not a valid number', async () => {
    await act(async () =>
      setupConstructionHandoverForm({
        constructionStart: '2026-01-01',
        constructionEnd: '2026-02-01',
        totalCost: Number.NaN,
      }),
    );

    const submitButton = screen.getByRole('button', {
      name: 'constructionHandoverForm.saveDraft',
    });

    await act(async () => {
      fireEvent.click(submitButton);
    });

    await waitFor(() => {
      expect(mockPatchConstructionHandover).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totalCost: null,
          }),
        }),
      );
    });
  });

  it('maps localized formatted totalCost value as number on submit', async () => {
    await act(async () =>
      setupConstructionHandoverForm({
        constructionStart: '2026-01-01',
        constructionEnd: '2026-02-01',
        totalCost: null,
      }),
    );

    await act(async () => {
      fireEvent.change(screen.getByLabelText('constructionHandoverForm.totalCost'), {
        target: { value: '1000,5' },
      });
    });

    const submitButton = screen.getByRole('button', {
      name: 'constructionHandoverForm.saveDraft',
    });

    await act(async () => {
      fireEvent.click(submitButton);
    });

    await waitFor(() => {
      expect(mockPatchConstructionHandover).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totalCost: 1000.5,
          }),
        }),
      );
    });
  });

  it('blocks draft saving if total cost value is invalid, until corrected', async () => {
    mockPatchConstructionHandover.mockReturnValue({ unwrap: () => Promise.resolve() });
    await act(async () => setupConstructionHandoverForm({ name: '', totalCost: 75000 }));

    const totalCost = screen.getByRole('textbox', { name: /constructionHandoverForm\.totalCost/i });
    fireEvent.change(totalCost, { target: { value: '12abc' } });
    fireEvent.blur(totalCost);
    expect(totalCost).toHaveValue('12abc');
    expect(screen.getByTestId('totalCost')).not.toHaveTextContent('validation.invalidValue');

    fireEvent.click(screen.getByRole('button', { name: 'constructionHandoverForm.saveDraft' }));
    await waitFor(() =>
      expect(screen.getByTestId('totalCost')).toHaveTextContent('validation.invalidValue'),
    );
    expect(mockPatchConstructionHandover).not.toHaveBeenCalled();
    expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required');
    expect(totalCost).toHaveValue('12abc');

    fireEvent.change(totalCost, { target: { value: '1000,5' } });
    await waitFor(() =>
      expect(screen.getByTestId('totalCost')).not.toHaveTextContent('validation.invalidValue'),
    );
    fireEvent.blur(totalCost);
    expect(totalCost).toHaveValue('1 000,50€');

    fireEvent.click(screen.getByRole('button', { name: 'constructionHandoverForm.saveDraft' }));
    await waitFor(() => {
      expect(mockPatchConstructionHandover).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ totalCost: 1000.5, name: '' }) }),
      );
    });
  });
});

describe('ConstructionHandoverForm financing rows', () => {
  it('displays financing rows returned from API in table', async () => {
    await act(async () =>
      setupConstructionHandoverForm({
        constructionHandoverFinancing: [
          {
            id: 'financing-1',
            financingParty: 'KYMP',
            description: '',
            budgetItem: { id: 'budget-1', value: 'K1' },
            projectNumber: 'HEL-2024-001',
            budget: '150000',
          },
        ],
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /^KYMP/ }));

    await waitFor(() => {
      expect(screen.getByText('HEL-2024-001')).toBeInTheDocument();
    });
  });
});

describe('ConstructionHandoverForm save draft button', () => {
  const responsibleProjectOverrides = {
    personPlanning: {
      id: 'person-1',
      firstName: 'Planner',
      lastName: 'User',
      email: 'planner@example.com',
      title: '',
      phone: '123456789',
    },
  };

  it.each([ConstructionHandoverStatus.DRAFT, ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER])(
    'shows save draft button for planner in %s status',
    async (status) => {
      await act(async () =>
        setupConstructionHandoverForm(
          { status },
          responsibleProjectOverrides,
          withMockAuthUserAdGroups([UserRole.PLANNER], { email: 'otheruser@example.com' }),
        ),
      );

      expect(
        screen.getByRole('button', { name: 'constructionHandoverForm.saveDraft' }),
      ).toBeInTheDocument();
    },
  );

  it.each([ConstructionHandoverStatus.DRAFT, ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER])(
    'hides save draft button for project manager who is not the responsible person in %s status',
    async (status) => {
      await act(async () =>
        setupConstructionHandoverForm(
          { status },
          responsibleProjectOverrides,
          withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
            email: 'otheruser@example.com',
          }),
        ),
      );

      expect(
        screen.queryByRole('button', { name: 'constructionHandoverForm.saveDraft' }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i }),
      ).toBeDisabled();
    },
  );

  it('shows save draft button for responsible person when status is draft', async () => {
    await act(async () =>
      setupConstructionHandoverForm(
        { status: ConstructionHandoverStatus.DRAFT },
        responsibleProjectOverrides,
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
          email: 'planner@example.com',
        }),
      ),
    );

    expect(
      screen.getByRole('button', { name: 'constructionHandoverForm.saveDraft' }),
    ).toBeInTheDocument();
  });

  it('hides save draft button for responsible person when status is submitted to programmer', async () => {
    await act(async () =>
      setupConstructionHandoverForm(
        { status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER },
        responsibleProjectOverrides,
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
          email: 'planner@example.com',
        }),
      ),
    );

    expect(
      screen.queryByRole('button', { name: 'constructionHandoverForm.saveDraft' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i })).toBeDisabled();
  });

  it('enables form fields for responsible person when status is draft', async () => {
    await act(async () =>
      setupConstructionHandoverForm(
        { status: ConstructionHandoverStatus.DRAFT },
        responsibleProjectOverrides,
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
          email: 'planner@example.com',
        }),
      ),
    );

    expect(screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i })).toBeEnabled();
  });

  it.each([
    ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
    ConstructionHandoverStatus.PROJECT_MANAGER_NAMED,
    ConstructionHandoverStatus.MOVED_TO_CONSTRUCTION_PREPARATION,
  ])('hides save draft button for locked %s status', async (status) => {
    await act(async () => setupConstructionHandoverForm({ status }));

    expect(
      screen.queryByRole('button', { name: 'constructionHandoverForm.saveDraft' }),
    ).not.toBeInTheDocument();
  });
});

describe('ConstructionHandoverForm status transitions', () => {
  beforeEach(() => {
    mockTransitionConstructionHandoverStatus.mockClear();
    mockPatchConstructionHandover.mockClear();
  });

  it('blocks forward submission when total cost is invalid', async () => {
    await act(async () =>
      setupConstructionHandoverForm({ status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER }),
    );
    const totalCost = screen.getByRole('textbox', { name: /constructionHandoverForm\.totalCost/i });
    fireEvent.change(totalCost, { target: { value: '12abc' } });
    fireEvent.blur(totalCost);
    fireEvent.click(
      screen.getByRole('button', { name: 'constructionHandoverForm.submitToConstruction' }),
    );

    await waitFor(() =>
      expect(screen.getByTestId('totalCost')).toHaveTextContent('validation.invalidValue'),
    );
    expect(totalCost).toHaveValue('12abc');
    expect(mockPatchConstructionHandover).not.toHaveBeenCalled();
    expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();
  });

  it('validates on forward submission, clears corrected errors, and dismisses errors for drafts', async () => {
    mockPatchConstructionHandover.mockReturnValue({ unwrap: () => Promise.resolve() });
    await act(async () =>
      setupConstructionHandoverForm({ status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER }),
    );
    const name = screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i });
    const submit = screen.getByRole('button', {
      name: 'constructionHandoverForm.submitToConstruction',
    });
    const draft = screen.getByRole('button', { name: 'constructionHandoverForm.saveDraft' });

    await act(async () => {
      fireEvent.change(name, { target: { value: '' } });
      fireEvent.blur(name);
    });
    expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required');

    fireEvent.click(submit);
    await waitFor(() =>
      expect(screen.getByTestId('name')).toHaveTextContent('validation.required'),
    );
    expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();

    fireEvent.change(name, { target: { value: 'Corrected name' } });
    await waitFor(() =>
      expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required'),
    );

    fireEvent.change(name, { target: { value: '' } });
    await waitFor(() =>
      expect(screen.getByTestId('name')).toHaveTextContent('validation.required'),
    );
    fireEvent.click(draft);
    await waitFor(() => expect(mockPatchConstructionHandover).toHaveBeenCalled());
    expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required');

    await act(async () => {
      fireEvent.change(name, { target: { value: 'Draft name' } });
      fireEvent.change(name, { target: { value: '' } });
      fireEvent.blur(name);
    });
    expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required');

    fireEvent.click(submit);
    await waitFor(() =>
      expect(screen.getByTestId('name')).toHaveTextContent('validation.required'),
    );
    expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();
  });

  it('retries saving dirty values before transitioning after a draft save fails', async () => {
    mockPatchConstructionHandover.mockReturnValue({
      unwrap: () => Promise.reject(new Error('Patch failed')),
    });
    await act(async () =>
      setupConstructionHandoverForm({ status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER }),
    );

    fireEvent.change(screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i }), {
      target: { value: 'Unsaved name' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'constructionHandoverForm.saveDraft' }));
    });
    expect(mockPatchConstructionHandover).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'constructionHandoverForm.submitToConstruction' }),
      );
    });
    expect(mockPatchConstructionHandover).toHaveBeenCalledTimes(2);
    expect(mockPatchConstructionHandover).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ name: 'Unsaved name' }) }),
    );
    expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();
  });

  it('shows required errors and blocks a forward transition for an incomplete handover', async () => {
    await act(async () =>
      setupConstructionHandoverForm(
        {
          status: ConstructionHandoverStatus.DRAFT,
          name: '',
          description: '',
          constructionStart: null,
          constructionEnd: null,
          personPlanning: null,
          personFinancing: null,
        },
        {
          personPlanning: {
            id: 'person-1',
            firstName: 'Planner',
            lastName: 'User',
            email: 'planner@example.com',
            title: '',
            phone: '123456789',
          },
        },
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], { email: 'planner@example.com' }),
      ),
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'constructionHandoverForm.submitToProgrammer' }),
    );

    await waitFor(() => {
      for (const field of [
        'name',
        'description',
        'constructionStart',
        'constructionEnd',
        'personPlanning',
        'personFinancing',
      ]) {
        expect(screen.getByTestId(field)).toHaveTextContent('validation.required');
      }
    });
    expect(
      screen.getByRole('textbox', { name: /constructionHandoverForm\.constructionStart/i }),
    ).toHaveAttribute('aria-describedby', 'constructionHandoverForm.constructionStart-error');
    expect(mockPatchConstructionHandover).not.toHaveBeenCalled();
    expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i }), {
      target: { value: 'Corrected name' },
    });
    await waitFor(() => {
      expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required');
    });
    expect(screen.getByTestId('description')).toHaveTextContent('validation.required');
  });

  it('clears date and select errors as their values are corrected after submission', async () => {
    const lists = setupStore().getState().lists;
    const { user } = await act(async () =>
      setupConstructionHandoverForm(
        {
          status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
          constructionStart: null,
          personPlanning: null,
        },
        {},
        withMockAuthUserAdGroups(
          [UserRole.PLANNER],
          {},
          {
            lists: {
              ...lists,
              responsiblePersons: [{ id: 'planner-1', value: 'Planner Example' }],
            },
          },
        ),
      ),
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'constructionHandoverForm.submitToConstruction' }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('constructionStart')).toHaveTextContent('validation.required');
      expect(screen.getByTestId('personPlanning')).toHaveTextContent('validation.required');
    });

    const startDate = screen.getByRole('textbox', {
      name: /constructionHandoverForm\.constructionStart/i,
    });
    fireEvent.input(startDate, { target: { value: '01.03.2026' } });
    fireEvent.blur(startDate);
    await waitFor(() => {
      expect(screen.getByTestId('constructionStart')).not.toHaveTextContent('validation.required');
    });

    await user.click(
      screen.getByRole('combobox', { name: /constructionHandoverForm\.personPlanning/i }),
    );
    await user.click(await screen.findByText('option.Planner Example'));
    await waitFor(() => {
      expect(screen.getByTestId('personPlanning')).not.toHaveTextContent('validation.required');
    });
    expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();
  });

  it('disables form fields when handover status is not draft or submitted to programmer', async () => {
    await act(async () =>
      setupConstructionHandoverForm({
        status: ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
      }),
    );

    expect(screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i })).toBeDisabled();
    expect(
      screen.getByRole('textbox', { name: /constructionHandoverForm\.description/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole('textbox', { name: /constructionHandoverForm\.constructionStart/i }),
    ).toBeDisabled();
  });

  it('submits handover to programmer when submit to programmer button is clicked', async () => {
    const projectOverrides = {
      personPlanning: {
        id: 'person-1',
        firstName: 'Planner',
        lastName: 'User',
        email: 'planner@example.com',
        title: '',
        phone: '123456789',
      },
    };

    await act(async () =>
      setupConstructionHandoverForm(
        {
          status: ConstructionHandoverStatus.DRAFT,
        },
        projectOverrides,
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
          email: 'planner@example.com',
        }),
      ),
    );

    const submitToProgrammerButton = screen.getByRole('button', {
      name: 'constructionHandoverForm.submitToProgrammer',
    });

    await act(async () => {
      fireEvent.click(submitToProgrammerButton);
    });

    await waitFor(() => {
      expect(mockTransitionConstructionHandoverStatus).toHaveBeenCalledWith({
        id: 'handover-1',
        to: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
      });
    });
  });

  it('does not submit handover to programmer when patching draft changes fails', async () => {
    const unwrap = vi.fn().mockRejectedValue(new Error('Patch failed'));
    mockPatchConstructionHandover.mockReturnValue({ unwrap });

    const projectOverrides = {
      personPlanning: {
        id: 'person-1',
        firstName: 'Planner',
        lastName: 'User',
        email: 'planner@example.com',
        title: '',
        phone: '123456789',
      },
    };

    await act(async () =>
      setupConstructionHandoverForm(
        {
          status: ConstructionHandoverStatus.DRAFT,
        },
        projectOverrides,
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
          email: 'planner@example.com',
        }),
      ),
    );

    await act(async () => {
      fireEvent.change(screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i }), {
        target: { value: 'Updated handover name' },
      });
    });

    const submitToProgrammerButton = screen.getByRole('button', {
      name: 'constructionHandoverForm.submitToProgrammer',
    });

    await act(async () => {
      fireEvent.click(submitToProgrammerButton);
    });

    await waitFor(() => {
      expect(mockPatchConstructionHandover).toHaveBeenCalled();
      expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();
    });
  });

  it('hides submit to programmer button when user is not the planning responsible person of related project', async () => {
    const projectOverrides = {
      personPlanning: {
        id: 'person-1',
        firstName: 'Planner',
        lastName: 'User',
        email: 'planner@example.com',
        title: '',
        phone: '123456789',
      },
    };

    setupConstructionHandoverForm(
      {},
      projectOverrides,
      withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
        email: 'otheruser@example.com',
      }),
    );

    expect(
      screen.queryByRole('button', { name: 'constructionHandoverForm.submitToProgrammer' }),
    ).not.toBeInTheDocument();
  });

  it('hides submit to programmer button when user is not in PROJECT_MANAGER role', async () => {
    const projectOverrides = {
      personPlanning: {
        id: 'person-1',
        firstName: 'Planner',
        lastName: 'User',
        email: 'planner@example.com',
        title: '',
        phone: '123456789',
      },
    };

    setupConstructionHandoverForm(
      {},
      projectOverrides,
      withMockAuthUserAdGroups([UserRole.CONSTRUCTION_MANAGEMENT_LEAD], {
        email: 'planner@example.com',
      }),
    );

    expect(
      screen.queryByRole('button', { name: 'constructionHandoverForm.submitToProgrammer' }),
    ).not.toBeInTheDocument();
  });

  it('submits handover to construction when submit to construction button is clicked', async () => {
    await act(async () =>
      setupConstructionHandoverForm(
        {
          status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        },
        {},
        withMockAuthUserAdGroups([UserRole.PLANNER]),
      ),
    );

    const submitToConstructionButton = screen.getByRole('button', {
      name: 'constructionHandoverForm.submitToConstruction',
    });

    await act(async () => {
      fireEvent.click(submitToConstructionButton);
    });

    await waitFor(() => {
      expect(mockTransitionConstructionHandoverStatus).toHaveBeenCalledWith({
        id: 'handover-1',
        to: ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
      });
    });
  });

  it('hides submit to construction button when user is not in PLANNER role', async () => {
    setupConstructionHandoverForm(
      {
        status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
      },
      {},
      withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER]),
    );

    expect(
      screen.queryByRole('button', { name: 'constructionHandoverForm.submitToConstruction' }),
    ).not.toBeInTheDocument();
  });

  describe('return to previous status', () => {
    const returnButtonName = 'constructionHandoverForm.returnToPreviousStatus';
    const constructionPersonProjectOverrides = {
      personPlanning: {
        id: 'person-1',
        firstName: 'Planning',
        lastName: 'Person',
        email: 'planning@example.com',
        title: '',
        phone: '123456789',
      },
      personConstruction: {
        id: 'person-3',
        firstName: 'Construction',
        lastName: 'Manager',
        email: 'construction@example.com',
        title: '',
        phone: '123456789',
      },
    };
    const plannerState = withMockAuthUserAdGroups([UserRole.PLANNER]);
    const constructionManagementLeadState = withMockAuthUserAdGroups([
      UserRole.CONSTRUCTION_MANAGEMENT_LEAD,
    ]);
    const constructionPersonState = withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
      email: 'construction@example.com',
    });
    const planningPersonState = withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
      email: 'planning@example.com',
    });

    beforeEach(() => {
      mockIsConfirmed.mockReset();
      mockIsConfirmed.mockResolvedValue(true);
      mockPatchConstructionHandover.mockReset();
      mockPatchConstructionHandover.mockReturnValue({ unwrap: () => Promise.resolve() });
    });

    it('does not save invalid total cost when returning with pending changes', async () => {
      await act(async () =>
        setupConstructionHandoverForm(
          { status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER },
          constructionPersonProjectOverrides,
          plannerState,
        ),
      );
      const totalCost = screen.getByRole('textbox', {
        name: /constructionHandoverForm\.totalCost/i,
      });
      fireEvent.change(totalCost, { target: { value: '12abc' } });
      fireEvent.blur(totalCost);
      fireEvent.click(screen.getByRole('button', { name: returnButtonName }));

      await waitFor(() =>
        expect(screen.getByTestId('totalCost')).toHaveTextContent('validation.invalidValue'),
      );
      expect(totalCost).toHaveValue('12abc');
      expect(mockPatchConstructionHandover).not.toHaveBeenCalled();
      expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();
    });

    it.each([
      [
        ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        ConstructionHandoverStatus.DRAFT,
        plannerState,
      ],
      [
        ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        ConstructionHandoverStatus.DRAFT,
        planningPersonState,
      ],
      [
        ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
        ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        plannerState,
      ],
      [
        ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
        ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        constructionManagementLeadState,
      ],
      [
        ConstructionHandoverStatus.PROJECT_MANAGER_NAMED,
        ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
        constructionManagementLeadState,
      ],
      [
        ConstructionHandoverStatus.PROJECT_MANAGER_NAMED,
        ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
        constructionPersonState,
      ],
      [
        ConstructionHandoverStatus.MOVED_TO_CONSTRUCTION_PREPARATION,
        ConstructionHandoverStatus.PROJECT_MANAGER_NAMED,
        constructionPersonState,
      ],
    ])(
      'returns handover from %s to %s after confirmation',
      async (status, previousStatus, state) => {
        await act(async () =>
          setupConstructionHandoverForm({ status }, constructionPersonProjectOverrides, state),
        );

        await act(async () => {
          fireEvent.click(screen.getByRole('button', { name: returnButtonName }));
        });

        await waitFor(() => {
          expect(mockTransitionConstructionHandoverStatus).toHaveBeenCalledWith({
            id: 'handover-1',
            to: previousStatus,
            from: status,
          });
        });
        expect(mockIsConfirmed).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'constructionHandoverForm.returnToPreviousStatusDialogTitle',
            confirmButtonText: 'constructionHandoverForm.returnToPreviousStatusDialogConfirm',
          }),
        );
        expect(mockPatchConstructionHandover).not.toHaveBeenCalled();
      },
    );

    it('hides return button in draft status', async () => {
      await act(async () =>
        setupConstructionHandoverForm({ status: ConstructionHandoverStatus.DRAFT }),
      );

      expect(screen.queryByRole('button', { name: returnButtonName })).toBeNull();
    });

    it.each([
      [
        ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        'construction management lead',
        constructionManagementLeadState,
      ],
      [
        ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        'project manager who is not the planning person',
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], { email: 'other@example.com' }),
      ],
      [
        ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
        'project manager',
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER]),
      ],
      [ConstructionHandoverStatus.PROJECT_MANAGER_NAMED, 'planner', plannerState],
      [ConstructionHandoverStatus.MOVED_TO_CONSTRUCTION_PREPARATION, 'planner', plannerState],
      [
        ConstructionHandoverStatus.MOVED_TO_CONSTRUCTION_PREPARATION,
        'construction management lead',
        constructionManagementLeadState,
      ],
      [
        ConstructionHandoverStatus.MOVED_TO_CONSTRUCTION_PREPARATION,
        'project manager who is not the construction person',
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], { email: 'other@example.com' }),
      ],
    ])('hides return button in %s status from %s', async (status, _role, state) => {
      await act(async () =>
        setupConstructionHandoverForm({ status }, constructionPersonProjectOverrides, state),
      );

      expect(screen.queryByRole('button', { name: returnButtonName })).toBeNull();
    });

    it('does not return handover when confirmation is cancelled', async () => {
      mockIsConfirmed.mockResolvedValue(false);
      await act(async () =>
        setupConstructionHandoverForm({
          status: ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
        }),
      );

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: returnButtonName }));
      });

      await waitFor(() => expect(mockIsConfirmed).toHaveBeenCalled());
      expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();
    });

    it('keeps transition errors when return is cancelled and clears them when confirmed', async () => {
      await act(async () =>
        setupConstructionHandoverForm({
          status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        }),
      );

      const name = screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i });
      fireEvent.change(name, { target: { value: '' } });
      fireEvent.click(
        screen.getByRole('button', { name: 'constructionHandoverForm.submitToConstruction' }),
      );
      await waitFor(() => {
        expect(screen.getByTestId('name')).toHaveTextContent('validation.required');
      });

      mockIsConfirmed.mockResolvedValueOnce(false);
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: returnButtonName }));
      });
      expect(screen.getByTestId('name')).toHaveTextContent('validation.required');
      expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: returnButtonName }));
      });
      expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required');
      expect(name).toHaveValue('');
      expect(mockPatchConstructionHandover).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ name: '' }) }),
      );
      expect(mockTransitionConstructionHandoverStatus).toHaveBeenCalledWith({
        id: 'handover-1',
        to: ConstructionHandoverStatus.DRAFT,
        from: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
      });
    });

    it('saves unsaved changes before returning handover', async () => {
      await act(async () =>
        setupConstructionHandoverForm({
          status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        }),
      );

      await act(async () => {
        fireEvent.change(screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i }), {
          target: { value: 'Updated handover name' },
        });
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: returnButtonName }));
      });

      await waitFor(() =>
        expect(mockTransitionConstructionHandoverStatus).toHaveBeenCalledWith({
          id: 'handover-1',
          to: ConstructionHandoverStatus.DRAFT,
          from: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        }),
      );
      expect(mockPatchConstructionHandover).toHaveBeenCalledTimes(1);
      expect(mockPatchConstructionHandover.mock.invocationCallOrder[0]).toBeLessThan(
        mockTransitionConstructionHandoverStatus.mock.invocationCallOrder[0],
      );
    });

    it('does not return handover when saving unsaved changes fails', async () => {
      mockPatchConstructionHandover.mockReturnValue({
        unwrap: () => Promise.reject(new Error('Patch failed')),
      });
      await act(async () =>
        setupConstructionHandoverForm({
          status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
        }),
      );

      await act(async () => {
        fireEvent.change(screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i }), {
          target: { value: 'Updated handover name' },
        });
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: returnButtonName }));
      });

      await waitFor(() => expect(mockPatchConstructionHandover).toHaveBeenCalled());
      expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();
    });
  });

  describe('return to draft', () => {
    const returnToDraftButtonName = 'constructionHandoverForm.returnToDraft';
    const lockedStatuses = [
      ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
      ConstructionHandoverStatus.PROJECT_MANAGER_NAMED,
      ConstructionHandoverStatus.MOVED_TO_CONSTRUCTION_PREPARATION,
    ];

    beforeEach(() => {
      mockIsConfirmed.mockReset();
      mockIsConfirmed.mockResolvedValue(true);
    });

    it.each(lockedStatuses)(
      'shows return to draft button for planner in %s status',
      async (status) => {
        await act(async () => setupConstructionHandoverForm({ status }));

        expect(screen.getByRole('button', { name: returnToDraftButtonName })).toBeInTheDocument();
      },
    );

    it.each([ConstructionHandoverStatus.DRAFT, ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER])(
      'hides return to draft button in %s status',
      async (status) => {
        await act(async () => setupConstructionHandoverForm({ status }));

        expect(screen.queryByRole('button', { name: returnToDraftButtonName })).toBeNull();
      },
    );

    it('hides return to draft button from non-planners', async () => {
      await act(async () =>
        setupConstructionHandoverForm(
          { status: ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION },
          {},
          withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER]),
        ),
      );

      expect(screen.queryByRole('button', { name: returnToDraftButtonName })).toBeNull();
    });

    it.each(lockedStatuses)(
      'returns handover from %s to draft after confirmation',
      async (status) => {
        await act(async () => setupConstructionHandoverForm({ status }));

        await act(async () => {
          fireEvent.click(screen.getByRole('button', { name: returnToDraftButtonName }));
        });

        await waitFor(() =>
          expect(mockTransitionConstructionHandoverStatus).toHaveBeenCalledWith({
            id: 'handover-1',
            to: ConstructionHandoverStatus.DRAFT,
            from: status,
          }),
        );
        expect(mockIsConfirmed).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'constructionHandoverForm.returnToDraftDialogTitle',
            confirmButtonText: 'constructionHandoverForm.returnToDraftDialogConfirm',
          }),
        );
      },
    );

    it('does not return handover to draft when confirmation is cancelled', async () => {
      mockIsConfirmed.mockResolvedValue(false);
      await act(async () =>
        setupConstructionHandoverForm({
          status: ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
        }),
      );

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: returnToDraftButtonName }));
      });

      await waitFor(() => expect(mockIsConfirmed).toHaveBeenCalled());
      expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();
    });
  });
});

describe('ConstructionHandoverForm attachments and links', () => {
  const attachment = {
    id: 'attachment-1',
    handover: 'handover-1',
    downloadUrl: '/construction-handovers/handover-1/attachments/attachment-1/download/',
    objectUrl: 'blob:first',
    originalName: 'first-image.jpg',
    contentType: 'image/jpeg' as const,
    size: 2048,
    uploadedDate: '2026-01-01T12:00:00Z',
    order: 0,
  };

  beforeEach(() => {
    mockPatchConstructionHandover.mockReset();
    mockPatchConstructionHandover.mockReturnValue({ unwrap: () => Promise.resolve() });
    mockPostHandoverAttachment.mockReset();
    mockPostHandoverAttachment.mockResolvedValue({ data: [] });
    mockDeleteHandoverAttachment.mockReset();
    mockIsConfirmed.mockReset();
  });

  async function clickSaveDraft() {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'constructionHandoverForm.saveDraft' }));
    });
  }

  it('uploads all selected files in a single request after saving', async () => {
    await act(async () => setupConstructionHandoverForm());

    const files = [
      new File(['first'], 'new-first.jpg', { type: 'image/jpeg' }),
      new File(['second'], 'new-second.png', { type: 'image/png' }),
    ];

    await act(async () => {
      fireEvent.change(screen.getByLabelText('attachments.dragAndDrop'), {
        target: { files },
      });
    });

    await clickSaveDraft();

    await waitFor(() => expect(mockPostHandoverAttachment).toHaveBeenCalledTimes(1));
    const { handoverId, formData } = mockPostHandoverAttachment.mock.calls[0][0] as {
      handoverId: string;
      formData: FormData;
    };
    expect(handoverId).toBe('handover-1');
    expect((formData.getAll('file') as File[]).map((file) => file.name)).toEqual([
      'new-first.jpg',
      'new-second.png',
    ]);
  });

  it('keeps selected attachments when a failed transition is followed by a draft save', async () => {
    mockTransitionConstructionHandoverStatus.mockClear();
    await act(async () =>
      setupConstructionHandoverForm({ status: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER }),
    );
    const file = new File(['attachment'], 'handover.jpg', { type: 'image/jpeg' });

    fireEvent.change(screen.getByLabelText('attachments.dragAndDrop'), {
      target: { files: [file] },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /constructionHandoverForm\.name/i }), {
      target: { value: '' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'constructionHandoverForm.submitToConstruction' }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('name')).toHaveTextContent('validation.required');
    });
    expect(mockPostHandoverAttachment).not.toHaveBeenCalled();
    expect(mockTransitionConstructionHandoverStatus).not.toHaveBeenCalled();

    await clickSaveDraft();
    await waitFor(() => expect(mockPostHandoverAttachment).toHaveBeenCalledTimes(1));
    const { formData } = mockPostHandoverAttachment.mock.calls[0][0] as { formData: FormData };
    expect(formData.getAll('file')).toEqual([file]);
    expect(screen.getByTestId('name')).not.toHaveTextContent('validation.required');
  });

  it('does not upload attachments when no files are selected', async () => {
    await act(async () => setupConstructionHandoverForm());

    await clickSaveDraft();

    await waitFor(() => expect(mockPatchConstructionHandover).toHaveBeenCalled());
    expect(mockPostHandoverAttachment).not.toHaveBeenCalled();
  });

  it('uploads selected files before transitioning status when only files have changed', async () => {
    mockTransitionConstructionHandoverStatus.mockClear();
    await act(async () =>
      setupConstructionHandoverForm(
        { status: ConstructionHandoverStatus.DRAFT },
        {
          personPlanning: {
            id: 'person-1',
            firstName: 'Planner',
            lastName: 'User',
            email: 'planner@example.com',
            title: '',
            phone: '123456789',
          },
        },
        withMockAuthUserAdGroups([UserRole.PROJECT_MANAGER], {
          email: 'planner@example.com',
        }),
      ),
    );

    await act(async () => {
      fireEvent.change(screen.getByLabelText('attachments.dragAndDrop'), {
        target: { files: [new File(['first'], 'new-first.jpg', { type: 'image/jpeg' })] },
      });
    });

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'constructionHandoverForm.submitToProgrammer' }),
      );
    });

    await waitFor(() =>
      expect(mockTransitionConstructionHandoverStatus).toHaveBeenCalledWith({
        id: 'handover-1',
        to: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
      }),
    );
    expect(mockPatchConstructionHandover).toHaveBeenCalledTimes(1);
    expect(mockPostHandoverAttachment).toHaveBeenCalledTimes(1);
    const { formData } = mockPostHandoverAttachment.mock.calls[0][0] as { formData: FormData };
    expect((formData.getAll('file') as File[]).map((file) => file.name)).toEqual(['new-first.jpg']);
    expect(mockPostHandoverAttachment.mock.invocationCallOrder[0]).toBeLessThan(
      mockTransitionConstructionHandoverStatus.mock.invocationCallOrder[0],
    );
  });

  it('does not upload attachments when saving the handover fails', async () => {
    mockPatchConstructionHandover.mockReturnValue({
      unwrap: () => Promise.reject(new Error('Patch failed')),
    });
    await act(async () => setupConstructionHandoverForm());

    await act(async () => {
      fireEvent.change(screen.getByLabelText('attachments.dragAndDrop'), {
        target: { files: [new File(['first'], 'new-first.jpg', { type: 'image/jpeg' })] },
      });
    });

    await clickSaveDraft();

    await waitFor(() => expect(mockPatchConstructionHandover).toHaveBeenCalled());
    expect(mockPostHandoverAttachment).not.toHaveBeenCalled();
  });

  it('renders every attachment of the handover', async () => {
    await act(async () =>
      setupConstructionHandoverForm({
        attachments: [
          attachment,
          { ...attachment, id: 'attachment-2', originalName: 'second-image.png' },
        ],
      }),
    );

    expect(screen.getByText(/first-image\.jpg/)).toBeInTheDocument();
    expect(screen.getByText(/second-image\.png/)).toBeInTheDocument();
  });

  it('deletes an attachment after confirmation', async () => {
    mockIsConfirmed.mockResolvedValue(true);
    await act(async () => setupConstructionHandoverForm({ attachments: [attachment] }));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'attachments.delete' }));
    });

    await waitFor(() =>
      expect(mockDeleteHandoverAttachment).toHaveBeenCalledWith({
        handoverId: 'handover-1',
        attachmentId: 'attachment-1',
      }),
    );
  });
});
