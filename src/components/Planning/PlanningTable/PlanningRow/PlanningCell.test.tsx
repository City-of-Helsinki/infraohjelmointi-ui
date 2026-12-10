import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { setupStore } from '@/store';
import PlanningCell from './PlanningCell';
import { formatNumber } from '@/utils/calculations';
import { mockUser } from '@/mocks/mockUsers';
import { updateMasterClass } from '@/reducers/classSlice';
import axios from 'axios';
import type { Mocked, MockedFunction } from 'vitest';

vi.mock('axios');
const mockedAxios = axios as Mocked<typeof axios> & MockedFunction<typeof axios>;

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (str: string) => str,
  }),
}));

vi.mock('@/hooks/useOnClickOutsideRef', () => ({ default: vi.fn() }));

vi.mock('./PlanningForecastSums', () => ({ default: () => null }));

vi.mock('@/components/CoordinatorNotesModal', () => ({
  CoordinatorNotesModal: () => null,
}));

vi.mock('./HoverTooltip/TooltipWrapper', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('hds-react', () => ({
  IconAlertCircle: () => null,
  IconSpeechbubble: () => null,
  IconSpeechbubbleText: () => null,
}));

describe('PlanningCell', () => {
  it('dispatches immediate forcedToFrame class update after successful patch', async () => {
    const year = new Date().getFullYear();
    const id = 'test-coordinator-master-class-1';
    const updatedFrameBudget = 13000;

    const store = setupStore({
      auth: {
        user: mockUser.data,
        error: null,
      },
      planning: {
        ...setupStore().getState().planning,
        mode: 'coordination',
        forcedToFrame: true,
        startYear: year,
        selectedYears: [],
      },
      sapCosts: {
        ...setupStore().getState().sapCosts,
        currentYearSapGroups: {},
      },
    });

    const dispatchSpy = vi.spyOn(store, 'dispatch');

    const updatedClass = {
      id,
      name: 'TestCoordinatorMasterClass1',
      path: 'TestCoordinatorMasterClass1',
      forCoordinatorOnly: true,
      parent: null,
      relatedTo: null,
      finances: {
        year,
        budgetOverrunAmount: 0,
        year0: {
          plannedBudget: 20000,
          frameBudget: updatedFrameBudget,
          isFrameBudgetOverlap: false,
        },
        year1: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
        year2: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
        year3: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
        year4: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
        year5: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
        year6: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
        year7: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
        year8: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
        year9: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
        year10: { plannedBudget: 0, frameBudget: 0, isFrameBudgetOverlap: false },
      },
    };

    // Coordinator notes are fetched on mount in the coordination view
    mockedAxios.mockResolvedValueOnce({ data: [] });
    mockedAxios.mockResolvedValueOnce({ data: updatedClass });

    const planningCellProps: React.ComponentProps<typeof PlanningCell> = {
      type: 'masterClass',
      id,
      name: 'TestCoordinatorMasterClass1',
      path: 'TestCoordinatorMasterClass1',
      children: [],
      projectRows: [],
      key: id,
      defaultExpanded: false,
      urlSearchParam: null,
      cells: [],
      cell: {
        key: 'year0',
        year,
        isCurrentOrPastYear: true,
        isFrameBudgetOverlap: false,
        plannedBudget: formatNumber(20000),
        frameBudget: formatNumber(12000),
        displayFrameBudget: formatNumber(12000),
        budgetChange: formatNumber(0),
        deviation: formatNumber(-8000),
      },
    };

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/coordination']}>
          <table>
            <tbody>
              <tr>
                <PlanningCell {...planningCellProps} />
              </tr>
            </tbody>
          </table>
        </MemoryRouter>
      </Provider>,
    );

    const editButton = screen.getByTestId(`edit-framed-budget-${id}-${year}`);
    await userEvent.click(editButton);

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    await userEvent.clear(input);
    await userEvent.type(input, `-${updatedFrameBudget}abc`);
    expect(input).toHaveValue(String(updatedFrameBudget));
    fireEvent.blur(input);

    await waitFor(() => {
      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining(`/project-classes/coordinator/${id}/`),
          method: 'PATCH',
        }),
      );
      expect(dispatchSpy).toHaveBeenCalledWith(
        updateMasterClass({ data: updatedClass, type: 'forcedToFrame' }),
      );
    });
  });
});
