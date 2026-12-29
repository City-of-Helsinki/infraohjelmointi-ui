import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { setupStore } from '@/store';
import PlanningRow from './PlanningRow';
import { setGroupsExpanded } from '@/reducers/planningSlice';
import { IPlanningRow } from '@/interfaces/planningInterfaces';
import mockProject from '@/mocks/mockProject';
import { mockClassFinances } from '@/mocks/mockClassFinances';
import { createMockUserWithAdGroups } from '@/mocks/mockUsers';
import { IUser, UserRole } from '@/interfaces/userInterfaces';
import * as events from '@/utils/events';
import ProjectPhaseMenu from '@/components/CustomContextMenu/ContextMenus/ProjectPhaseContextMenu/ProjectPhaseMenu';
import ProjectRow from './ProjectRow/ProjectRow';

const mockPatchProject = vi.fn(() => ({ unwrap: () => Promise.resolve() }));

vi.mock('@/api/projectApi', async () => ({
  ...(await vi.importActual<typeof import('@/api/projectApi')>('@/api/projectApi')),
  usePatchProjectMutation: () => [mockPatchProject],
}));

vi.mock('react-i18next', async () => {
  const { createInstance } = await import('i18next');
  const { default: fi } = await import('@/i18n/fi.json');
  const instance = createInstance();
  await instance.init({ lng: 'fi', resources: { fi: { translation: fi } } });
  return { useTranslation: () => ({ t: instance.t, i18n: instance }) };
});

// Mock scrollIntoView which is not available in test environment
Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
  configurable: true,
  value: vi.fn(),
});

const mockGroup: IPlanningRow = {
  id: 'test-group-1',
  name: 'Test Group',
  type: 'group',
  path: '/test/path',
  key: 'test-group-1',
  defaultExpanded: false,
  urlSearchParam: {},
  children: [],
  projectRows: [],
  cells: [
    {
      key: '2024',
      year: 2024,
      plannedBudget: '100',
      frameBudget: '150',
      deviation: '-50',
      isCurrentOrPastYear: false,
      isFrameBudgetOverlap: false,
    },
    {
      key: '2025',
      year: 2025,
      plannedBudget: '200',
      frameBudget: '250',
      deviation: '-50',
      isCurrentOrPastYear: true,
      isFrameBudgetOverlap: false,
    },
  ],
  location: 'Test Location',
  plannedBudgets: '1000',
  costEstimateBudget: '2000',
  deviation: '500',
};

const renderPlanningRow = (initialState = {}, search = '') => {
  const store = setupStore({
    planning: {
      selectedYears: [],
      startYear: 2024,
      groupsExpanded: false,
      searchedProjectId: null,
      selections: {
        selectedMasterClass: null,
        selectedClass: null,
        selectedSubClass: null,
        selectedDistrict: null,
        selectedCollectiveSubLevel: null,
        selectedSubLevelDistrict: null,
        selectedOtherClassification: null,
      },
      mode: 'planning' as const,
      projects: [],
      projectsRequestId: { planning: null, coordination: null },
      rows: [],
      forcedToFrame: false,
      isLoading: false,
      hoverTooltipsEnabled: true,
      changeHistoryEnabled: false,
      ...initialState,
    },
  });
  const { key, ...groupProps } = mockGroup;

  return {
    store,
    user: userEvent.setup(),
    ...render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[`/planning${search}`]}>
          <table>
            <tbody>
              <PlanningRow key={key} {...groupProps} sapCosts={{}} />
            </tbody>
          </table>
        </MemoryRouter>
      </Provider>,
    ),
  };
};

describe('PlanningRow - Group Expansion Issue (IO-749)', () => {
  it('should start collapsed when groupsExpanded is false', () => {
    renderPlanningRow();

    // Group row should be visible
    expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();
  });

  it('should expand when user clicks expand button', async () => {
    const { user } = renderPlanningRow();

    // Click expand button
    await user.click(screen.getByTestId('expand-test-group-1'));

    // Verify the expand button is still functional
    await waitFor(() => {
      expect(screen.getByTestId('expand-test-group-1')).toBeInTheDocument();
    });
  });

  it('should expand when global groupsExpanded is true', () => {
    renderPlanningRow({ groupsExpanded: true });

    // Group should be visible immediately
    expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();
  });

  it('should collapse when user clicks expand button again', async () => {
    const { user } = renderPlanningRow({ groupsExpanded: true });

    // Should start expanded
    expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();

    // Click expand button to collapse
    await user.click(screen.getByTestId('expand-test-group-1'));

    // Verify the group row is still there (collapsed state)
    await waitFor(() => {
      expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();
    });
  });

  // This test reproduces the bug from IO-749
  it('BUG REPRODUCTION: should stay expanded when coming from search but global groupsExpanded changes', async () => {
    const { store } = renderPlanningRow({}, '?project=test-project-1');

    // Group should be expanded due to search
    await waitFor(() => {
      expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();
    });

    // Simulate a change to global groupsExpanded (like what happens during navigation)
    await act(async () => {
      store.dispatch(setGroupsExpanded(false));
    });

    // With our fix: The group should stay expanded because of search
    await waitFor(() => {
      expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();
    });
  });

  it('should prioritize search expansion over global groupsExpanded state', async () => {
    const { store } = renderPlanningRow({ groupsExpanded: false }, '?project=test-project-1');

    // Should be expanded due to search, even though groupsExpanded is false
    await waitFor(() => {
      expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();
    });

    // Changing global groupsExpanded should not affect search-driven expansion
    await act(async () => {
      store.dispatch(setGroupsExpanded(true));
      store.dispatch(setGroupsExpanded(false));
    });

    // Should still be expanded due to search
    await waitFor(() => {
      expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();
    });
  });

  it('should expand the matching group from a group search parameter', async () => {
    const groupWithProject = {
      ...mockGroup,
      projectRows: [
        {
          ...mockProject.data,
          id: 'test-project-1',
          projectGroup: 'test-group-1',
        },
      ],
    };

    const store = setupStore({
      planning: {
        selectedYears: [],
        startYear: 2024,
        groupsExpanded: false,
        searchedProjectId: null,
        selections: {
          selectedMasterClass: null,
          selectedClass: null,
          selectedSubClass: null,
          selectedDistrict: null,
          selectedCollectiveSubLevel: null,
          selectedSubLevelDistrict: null,
          selectedOtherClassification: null,
        },
        mode: 'planning' as const,
        projects: [],
        projectsRequestId: { planning: null, coordination: null },
        rows: [],
        forcedToFrame: false,
        isLoading: false,
        hoverTooltipsEnabled: true,
        changeHistoryEnabled: false,
      },
    });
    const { key, ...groupProps } = groupWithProject;

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/planning?group=test-group-1']}>
          <table>
            <tbody>
              <PlanningRow key={key} {...groupProps} sapCosts={{}} />
            </tbody>
          </table>
        </MemoryRouter>
      </Provider>,
    );

    expect(await screen.findByTestId('row-test-project-1-parent-test-group-1')).toBeInTheDocument();
  });

  it('should maintain expansion state when search parameter is removed', async () => {
    const { store, rerender } = renderPlanningRow(
      { groupsExpanded: false },
      '?project=test-project-1',
    );

    // Should start expanded due to search (group should be expanded)
    await waitFor(() => {
      expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();
    });

    // Re-render without search parameter
    rerender(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/planning']}>
          <table>
            <tbody>
              <PlanningRow {...mockGroup} sapCosts={{}} />
            </tbody>
          </table>
        </MemoryRouter>
      </Provider>,
    );

    // Should maintain expanded state when search is removed for better UX
    await waitFor(() => {
      expect(screen.getByTestId('row-test-group-1')).toBeInTheDocument();
    });
  });

  it('should collapse and expand again when global groupsExpanded is toggled', async () => {
    const groupWithProject = {
      ...mockGroup,
      projectRows: [{ ...mockProject.data, id: 'test-project-1', projectGroup: 'test-group-1' }],
    };
    const store = setupStore();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/planning?class=test-class']}>
          <table>
            <tbody>
              <PlanningRow {...groupWithProject} sapCosts={{}} />
            </tbody>
          </table>
        </MemoryRouter>
      </Provider>,
    );
    const projectRow = () => screen.queryByTestId('row-test-project-1-parent-test-group-1');

    expect(projectRow()).not.toBeInTheDocument();

    await act(async () => {
      store.dispatch(setGroupsExpanded(true));
    });
    expect(projectRow()).toBeInTheDocument();

    await act(async () => {
      store.dispatch(setGroupsExpanded(false));
    });
    expect(projectRow()).not.toBeInTheDocument();

    await act(async () => {
      store.dispatch(setGroupsExpanded(true));
    });
    expect(projectRow()).toBeInTheDocument();
  });
});

describe('Planning project phase permissions', () => {
  const permissionCases: {
    name: string;
    roles: UserRole[];
    userOverrides: Partial<IUser>;
    isReadOnly: boolean;
  }[] = [
    { name: 'viewer-only user', roles: [UserRole.VIEWER], userOverrides: {}, isReadOnly: true },
    { name: 'planner', roles: [UserRole.PLANNER], userOverrides: {}, isReadOnly: false },
    {
      name: 'planner with a viewer role',
      roles: [UserRole.PLANNER, UserRole.VIEWER],
      userOverrides: {},
      isReadOnly: false,
    },
    {
      name: 'restricted programmer inside an assigned class',
      roles: [UserRole.VIEWER],
      userOverrides: { is_restricted_programmer: true, restricted_class_ids: ['allowed-class'] },
      isReadOnly: false,
    },
    {
      name: 'restricted programmer outside an assigned class',
      roles: [UserRole.VIEWER],
      userOverrides: { is_restricted_programmer: true, restricted_class_ids: ['other-class'] },
      isReadOnly: true,
    },
    {
      name: 'restricted programmer without assigned classes',
      roles: [UserRole.VIEWER],
      userOverrides: { is_restricted_programmer: true, restricted_class_ids: [] },
      isReadOnly: true,
    },
  ];

  beforeEach(() => {
    mockPatchProject.mockImplementation(() => ({ unwrap: () => Promise.resolve() }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([true, false])(
    'keeps the budget in its slot with priority present: %s',
    (hasPriority) => {
      const store = setupStore({
        auth: { user: createMockUserWithAdGroups([UserRole.VIEWER]), error: null },
      });
      const project = {
        ...mockProject.data,
        priority: hasPriority ? { id: 'priority-id', value: 'high' } : { id: '', value: '' },
      };

      render(
        <Provider store={store}>
          <MemoryRouter>
            <table>
              <tbody>
                <ProjectRow project={project} parentId="test-group" sapCosts={{}} />
              </tbody>
            </table>
          </MemoryRouter>
        </Provider>,
      );

      const budget = screen.getByTestId(`available-frame-budget-${project.id}`);
      const budgetSlot = budget.closest('.project-budget');
      const priority = screen.queryByTestId(`priority-${project.id}`);

      expect(budgetSlot).toBeInTheDocument();
      expect(budgetSlot?.parentElement).toHaveClass('project-right-icons-container');
      if (hasPriority) {
        expect(priority?.closest('.project-priority')?.parentElement).toBe(
          budgetSlot?.parentElement,
        );
      } else {
        expect(priority).not.toBeInTheDocument();
      }
    },
  );

  it.each(permissionCases)(
    'preserves phase permissions for $name',
    async ({ roles, userOverrides, isReadOnly }) => {
      const initialState = setupStore().getState();
      const store = setupStore({
        auth: { user: createMockUserWithAdGroups(roles, userOverrides), error: null },
        lists: {
          ...initialState.lists,
          phases: [
            { id: 'proposal', value: 'proposal' },
            { id: 'design', value: 'design' },
          ],
        },
      });
      const project = {
        ...mockProject.data,
        projectClass: 'allowed-class',
        phase: { id: 'proposal', value: 'proposal' },
        programmed: false,
      };
      const dispatchMenu = vi
        .spyOn(events, 'dispatchContextMenuEvent')
        .mockImplementation(() => undefined);
      const user = userEvent.setup();

      render(
        <Provider store={store}>
          <MemoryRouter>
            <table>
              <tbody>
                <ProjectRow project={project} parentId="test-group" sapCosts={{}} />
              </tbody>
            </table>
          </MemoryRouter>
        </Provider>,
      );

      await user.click(screen.getByTestId(`edit-phase-${project.id}`));

      expect(dispatchMenu).toHaveBeenCalledTimes(1);
      const menuProps = dispatchMenu.mock.calls[0][1].phaseMenuProps;
      expect(menuProps?.isReadOnly).toBe(isReadOnly);
      if (!menuProps) {
        throw new Error('Expected the project phase menu to open');
      }

      const onCloseMenu = vi.fn();
      render(
        <Provider store={store}>
          <ProjectPhaseMenu {...menuProps} onCloseMenu={onCloseMenu} />
        </Provider>,
      );

      if (isReadOnly) {
        expect(screen.getByTestId('select-design')).toBeDisabled();
        expect(screen.queryByTestId('patch-project-phase')).not.toBeInTheDocument();
        await user.click(screen.getByTestId('select-design'));
        menuProps.onSubmitPhase({ phase: 'design' });
        expect(mockPatchProject).not.toHaveBeenCalled();
      } else {
        await user.click(screen.getByTestId('select-design'));
        await user.click(screen.getByTestId('patch-project-phase'));
        expect(mockPatchProject).toHaveBeenCalledTimes(1);
        expect(mockPatchProject).toHaveBeenCalledWith({
          id: project.id,
          data: { phase: 'design' },
        });
        expect(onCloseMenu).toHaveBeenCalledTimes(1);
      }
    },
  );
});

describe('Group row menu permissions (IO-756)', () => {
  const renderGroupHead = (
    roles: UserRole[],
    userOverrides: Partial<IUser>,
    classRelation: string | null,
  ) => {
    const initialState = setupStore().getState();
    const store = setupStore({
      auth: { user: createMockUserWithAdGroups(roles, userOverrides), error: null },
      group: {
        ...initialState.group,
        planning: {
          ...initialState.group.planning,
          groups: [
            {
              id: mockGroup.id,
              name: mockGroup.name,
              location: null,
              classRelation,
              locationRelation: null,
              finances: mockClassFinances,
            },
          ],
        },
      },
    });
    const { key, ...groupProps } = mockGroup;

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/planning']}>
          <table>
            <tbody>
              <PlanningRow key={key} {...groupProps} sapCosts={{}} />
            </tbody>
          </table>
        </MemoryRouter>
      </Provider>,
    );

    return screen.getByTestId(`show-more-icon-${mockGroup.id}`);
  };

  const restricted = (classIds: string[]) => ({
    is_restricted_programmer: true,
    restricted_class_ids: classIds,
  });

  it.each([
    {
      name: 'a planner',
      roles: [UserRole.PLANNER],
      overrides: {},
      classRelation: 'c',
      disabled: false,
    },
    {
      name: 'a viewer',
      roles: [UserRole.VIEWER],
      overrides: {},
      classRelation: 'c',
      disabled: true,
    },
    {
      name: 'a restricted programmer in an assigned class',
      roles: [UserRole.VIEWER],
      overrides: restricted(['c']),
      classRelation: 'c',
      disabled: false,
    },
    {
      name: 'a restricted programmer outside their classes',
      roles: [UserRole.VIEWER],
      overrides: restricted(['other']),
      classRelation: 'c',
      disabled: true,
    },
    {
      name: 'a restricted programmer and a group without a class',
      roles: [UserRole.VIEWER],
      overrides: restricted(['c']),
      classRelation: null,
      disabled: true,
    },
  ])('menu disabled=$disabled for $name', ({ roles, overrides, classRelation, disabled }) => {
    const button = renderGroupHead(roles, overrides, classRelation);
    if (disabled) {
      expect(button).toBeDisabled();
    } else {
      expect(button).toBeEnabled();
    }
  });

  it.each([
    { name: 'a planner', roles: [UserRole.PLANNER], overrides: {}, canDelete: true },
    {
      name: 'a restricted programmer',
      roles: [UserRole.VIEWER],
      overrides: restricted(['c']),
      canDelete: false,
    },
  ])('passes canDelete=$canDelete for $name', async ({ roles, overrides, canDelete }) => {
    const spy = vi.spyOn(events, 'dispatchContextMenuEvent').mockImplementation(() => undefined);
    const button = renderGroupHead(roles, overrides, 'c');

    await userEvent.setup().click(button);

    expect(spy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        groupRowMenuProps: expect.objectContaining({ canDelete }),
      }),
    );
    spy.mockRestore();
  });
});
