import axios from 'axios';
import mockProject from '@/mocks/mockProject';
import { renderWithProviders, sendProjectUpdateEvent } from '@/utils/testUtils';
import { arrayHasValue, formatNumberToContainSpaces, matchExact } from '@/utils/common';
import * as commonUtils from '@/utils/common';
import { routeAxiosConfigCallsToMethodMocks } from '@/utils/routeAxiosConfigCallsToMethodMocks';
import { IProject, IProjectRequest } from '@/interfaces/projectInterfaces';
import {
  mockBudgetOverrunReasons,
  mockProjectPhaseDetails,
  mockConstructionProcurementMethods,
  mockConstructionPhases,
  mockPlanningPhases,
  mockProjectCategories,
  mockProjectPhases,
  mockProjectQualityLevels,
  mockProjectTypes,
  mockResponsiblePersons,
  mockResponsibleZones,
  mockProgrammers,
  mockProjectTypeQualifiers,
  mockStaraProcurementReasons,
  mockFinancingParties,
} from '@/mocks/mockLists';
import { mockHashTags } from '@/mocks/mockHashTags';
import { IHashTagsResponse } from '@/interfaces/hashTagsInterfaces';
import { mockProjectClasses } from '@/mocks/mockClasses';
import { addProjectUpdateEventListener, removeProjectUpdateEventListener } from '@/utils/events';
import { waitFor, act, within, screen } from '@testing-library/react';
import { Route } from 'react-router';
import { setProjectMode } from '@/reducers/projectSlice';
import ProjectForm from './ProjectForm';
import { mockGetResponseProvider } from '@/utils/mockGetResponseProvider';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import ConfirmDialogContextProvider from '@/components/context/ConfirmDialogContext';
import * as projectApiHooks from '@/api/projectApi';
import { mockUser } from '@/mocks/mockUsers';
import { AppStore } from '@/store';
import { IPerson } from '@/interfaces/personsInterfaces';
import { IUser } from '@/interfaces/userInterfaces';
import { mockAllSapCostsProject } from '@/mocks/mockSapCosts';
import { moveBudgetBackwards, moveBudgetForwards } from './financesUtils';
import * as userRoleHelpers from '@/utils/userRoleHelpers';
import { sapCostsApi } from '@/api/sapCostsApi';
import type { Mocked } from 'vitest';

vi.mock('axios');
vi.mock('react-i18next', async () => {
  const mock = (await import('@/mocks/mockI18next')).default();
  return {
    ...mock,
    useTranslation: () => ({
      ...mock.useTranslation(),
      t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
    }),
  };
});
vi.setConfig({ testTimeout: 15000 });

const mockedAxios = axios as Mocked<typeof axios>;

const getFormField = (name: string) => {
  const normalizedName = name.replace(/\s\*$/, '');
  return new RegExp(`^projectForm\\.${normalizedName}( ?\\*)?$`);
};

const render = async (
  {
    project = mockProject.data,
    mode = 'edit',
    hashTags = mockHashTags.data,
    user = mockUser.data,
  }: {
    project?: IProject;
    mode?: 'edit' | 'new';
    hashTags?: IHashTagsResponse | null;
    user?: IUser;
  } = {
    project: mockProject.data,
    mode: 'edit',
    hashTags: mockHashTags.data,
  },
) => {
  const projectForRender = project
    ? { ...project, projectClass: project.projectClass ?? 'test-sub-class-1' }
    : project;

  const defaultGet = mockedAxios.get.getMockImplementation();
  mockedAxios.get.mockImplementation((url: string, config?: unknown) =>
    url.endsWith('/project-hashtags/')
      ? ((hashTags
          ? Promise.resolve({ data: hashTags })
          : Promise.reject(new Error('Hashtags failed'))) as ReturnType<typeof mockedAxios.get>)
      : (defaultGet?.(url, config as never) as ReturnType<typeof mockedAxios.get>),
  );

  return await act(async () => {
    const rendered = renderWithProviders(
      <Route>
        <Route
          path="/"
          element={
            <ConfirmDialogContextProvider>
              <ProjectForm project={projectForRender} />
              <ConfirmDialog />
            </ConfirmDialogContextProvider>
          }
        />
      </Route>,

      {
        preloadedState: {
          project: {
            count: 1,
            error: null,
            page: 1,
            isSaving: false,
            mode,
          },
          auth: { user, error: null },
          lists: {
            phases: mockProjectPhases.data,
            types: mockProjectTypes.data,
            typeQualifiers: mockProjectTypeQualifiers.data,
            projectPhaseDetails: mockProjectPhaseDetails.data,
            constructionProcurementMethods: mockConstructionProcurementMethods.data,
            staraProcurementReasons: mockStaraProcurementReasons.data,
            categories: mockProjectCategories.data,
            projectQualityLevels: mockProjectQualityLevels.data,
            planningPhases: mockPlanningPhases.data,
            constructionPhases: mockConstructionPhases.data,
            responsibleZones: mockResponsibleZones.data,
            responsiblePersons: mockResponsiblePersons.data,
            responsiblePersonsRaw: [],
            programmedYears: [],
            projectDistricts: [],
            projectDivisions: [],
            projectSubDivisions: [],
            budgetOverrunReasons: mockBudgetOverrunReasons.data,
            financingParties: mockFinancingParties.data,
            programmers: mockProgrammers.data,
            programmersRaw: [],
            projectClasses: mockProjectClasses.data,
            priorities: [],
            error: {},
          },
        },
      },
    );
    await rendered.store.dispatch(
      sapCostsApi.util.upsertQueryData('getSapCosts', new Date().getFullYear(), {
        projects: mockAllSapCostsProject.data,
        groups: {},
      }),
    );
    return rendered;
  });
};

const sendProjectUpdateEventForProject = async (project: IProject) => {
  try {
    await sendProjectUpdateEvent(project);
  } catch (e) {
    console.log('Error setting project update event listener: ', e);
  }
};

const setPhaseToProposalForSubmit = async (
  user: { click: (element: Element) => Promise<void> },
  findByTestId: (id: string) => Promise<HTMLElement>,
) => {
  const phaseSelect = screen.getAllByRole('combobox', { name: /phase/i })[0];
  await user.click(phaseSelect);

  const proposalOptions = await screen.findAllByText('proposal');
  await user.click(proposalOptions[0]);

  const programmedNo = (await findByTestId('programmed-1')) as HTMLInputElement;
  if (!programmedNo.checked) {
    await user.click(programmedNo);
  }
};

const getProjectWithShiftableFinances = ({
  planningStartYear = 2020,
  estPlanningStart = '01.01.2020',
  estPlanningEnd = '01.04.2028',
  estConstructionStart = '10.04.2029',
  estConstructionEnd = '10.04.2030',
  constructionEndYear = 2030,
}: Partial<IProject> = {}): IProject => {
  const proposalPhase = mockProjectPhases.data.find((phase) => phase.value === 'proposal');

  return {
    ...mockProject.data,
    phase: {
      id: proposalPhase?.id ?? mockProject.data.phase.id,
      value: proposalPhase?.value ?? 'proposal',
    },
    programmed: false,
    planningStartYear,
    estPlanningStart,
    estPlanningEnd,
    estConstructionStart,
    estConstructionEnd,
    constructionEndYear,
    finances: {
      year: planningStartYear ?? 2020,
      budgetProposalCurrentYearPlus0: '100.00',
      budgetProposalCurrentYearPlus1: '200.00',
      budgetProposalCurrentYearPlus2: '300.00',
      preliminaryCurrentYearPlus3: '400.00',
      preliminaryCurrentYearPlus4: '500.00',
      preliminaryCurrentYearPlus5: '600.00',
      preliminaryCurrentYearPlus6: '700.00',
      preliminaryCurrentYearPlus7: '800.00',
      preliminaryCurrentYearPlus8: '900.00',
      preliminaryCurrentYearPlus9: '1000.00',
      preliminaryCurrentYearPlus10: '1100.00',
    },
  };
};

const PW_PROJECT_NAME_URL = '/projects/pw-project-name/';

// IO-935: answer the PW project name lookup, leave every other GET to the default mocks
const mockPwProjectNameLookup = (respond: () => Promise<unknown>) => {
  const defaultGet = mockedAxios.get.getMockImplementation();
  mockedAxios.get.mockImplementation((url: string, config?: unknown) =>
    url.endsWith(PW_PROJECT_NAME_URL)
      ? (respond() as ReturnType<typeof mockedAxios.get>)
      : (defaultGet?.(url, config as never) as ReturnType<typeof mockedAxios.get>),
  );
};

// `render()` loses its return type under @testing-library/react 15's `act`
const notificationMessages = (store: AppStore) =>
  store.getState().notifications.map(({ message }) => message);

const notificationTitles = (store: AppStore) =>
  store.getState().notifications.map(({ title }) => title);

const getPwLookupCalls = () =>
  mockedAxios.get.mock.calls.filter(([url]) => String(url).endsWith(PW_PROJECT_NAME_URL));

// The button stays disabled until the hashtags have loaded
const openHashTagDialog = async (
  user: { click: (element: Element) => Promise<void> },
  findByTestId: (id: string) => Promise<HTMLElement>,
) => {
  const openButton = await findByTestId('open-hash-tag-dialog-button');
  await waitFor(() => expect(openButton).toBeEnabled());
  await user.click(openButton);
};

describe('projectForm', () => {
  beforeEach(() => {
    vi.spyOn(userRoleHelpers, 'isUserOnlyViewer').mockReturnValue(false);
    mockGetResponseProvider();
    routeAxiosConfigCallsToMethodMocks(mockedAxios);
  });
  afterEach(async () => {
    vi.clearAllMocks();
  });

  it('renders the component wrappers', async () => {
    const { findByTestId } = await render();

    expect(await findByTestId('project-form')).toBeInTheDocument();
  });

  it('disables viewer-only fields while preserving their read-only values', async () => {
    vi.spyOn(userRoleHelpers, 'isUserOnlyViewer').mockReturnValue(true);
    const { findByTestId } = await render();

    expect(await findByTestId('project-form')).toHaveClass('viewer-only-project-form');
    expect(within(await findByTestId('phase')).getByRole('textbox')).toBeDisabled();
    expect(within(await findByTestId('sapProject')).getByRole('textbox')).toBeDisabled();
    expect(within(await findByTestId('sapProject')).getByRole('textbox').tagName).toBe('INPUT');
    expect(within(await findByTestId('hkrId')).getByRole('textbox')).toBeDisabled();
    expect(within(await findByTestId('estPlanningStart')).getByRole('button')).toBeDisabled();
    expect(within(await findByTestId('programmed')).getByRole('textbox')).toBeDisabled();
    expect(screen.queryByTestId('programmed-0')).not.toBeInTheDocument();
    expect(within(await findByTestId('realizedCostLabel')).queryByRole('textbox')).toBeNull();
  });

  it('preserves normal controls when the user is not viewer-only', async () => {
    const { findByTestId } = await render();

    expect(await findByTestId('project-form')).not.toHaveClass('viewer-only-project-form');
    expect(within(await findByTestId('phase')).queryByRole('textbox')).toBeNull();
    expect(within(await findByTestId('sapProject')).getByRole('textbox').tagName).toBe('INPUT');
    expect(await findByTestId('programmed-0')).toBeEnabled();
  });

  it.each([
    { classIds: ['test-sub-class-1'], canEdit: true },
    { classIds: ['another-class'], canEdit: false },
    { classIds: [], canEdit: false },
  ])(
    'uses the restricted programmer class assignments for edit access: $classIds',
    async ({ classIds, canEdit }) => {
      const user = {
        ...mockUser.data,
        is_restricted_programmer: true,
        restricted_class_ids: classIds,
      };
      const { findByTestId, queryByTestId } = await render({ user });

      const form = await findByTestId('project-form');
      if (canEdit) {
        expect(form).not.toHaveClass('viewer-only-project-form');
        expect(await findByTestId('submit-project-button')).toBeInTheDocument();
        expect(within(await findByTestId('masterClass')).getByRole('combobox')).toBeEnabled();
      } else {
        expect(form).toHaveClass('viewer-only-project-form');
        expect(queryByTestId('submit-project-button')).not.toBeInTheDocument();
        expect(within(await findByTestId('masterClass')).getByRole('textbox')).toBeDisabled();
      }
    },
  );

  it('fills the fields with existing project data', async () => {
    const { findByDisplayValue, findByText, findAllByText, findByTestId } = await render();

    const project = mockProject.data;
    const sapCostAll = mockAllSapCostsProject.data;
    const sapCostCurrentYear = project.currentYearsSapValues
      ? project.currentYearsSapValues[0]
      : null;
    const expectDisplayValue = async (value: string | undefined | null) =>
      expect(await findByDisplayValue(value || '')).toBeInTheDocument();
    const expectOption = async (option: string | undefined) =>
      expect((await findAllByText(new RegExp(option || '', 'i')))[0]).toBeInTheDocument();
    const expectRadioBoolean = async (testId: string, value: boolean) =>
      expect(((await findByTestId(testId)) as HTMLInputElement).checked).toBe(value);
    const expectPersonOption = async (person: IPerson) =>
      expect(
        (await findAllByText(`${person.firstName} ${person.lastName}`))[0],
      ).toBeInTheDocument();
    const expectedPersonOptions = async (persons: IPerson[]) =>
      await Promise.all(persons.map(expectPersonOption));

    await Promise.all([
      expectOption(project?.type?.value),
      expectOption(project?.typeQualifier?.value),
      expectOption(project?.projectQualityLevel?.value),
      expectOption(project?.planningPhase?.value),
      expectOption(project?.constructionPhase?.value),
      expectOption(project?.phaseDetail?.value),
      expectOption(project?.category?.value),
      expectOption(project?.priority?.value),
      expectPersonOption(project?.personPlanning as IPerson),
      expectPersonOption(project?.personConstruction as IPerson),
      expectPersonOption(project?.personProgramming as IPerson),
      expectedPersonOptions(project?.otherPersons as IPerson[]),
      expectRadioBoolean('programmed-0', true),
      expectRadioBoolean('louhi-0', false),
      expectRadioBoolean('gravel-0', false),
      expectRadioBoolean('effectHousing-0', false),
    ]);

    const costForecastValue = Number(project?.costForecast).toFixed(0);
    expect(
      await findByText(`${formatNumberToContainSpaces(Number(costForecastValue))}`),
    ).toBeInTheDocument();

    const sapCurrentYearprojectTaskCosts = Number(sapCostCurrentYear?.project_task_costs).toFixed(
      0,
    );
    const sapCurrentYearProductionTaskCosts = Number(
      sapCostCurrentYear?.production_task_costs,
    ).toFixed(0);
    const sapCostsCurrentYearValue =
      Number(sapCurrentYearprojectTaskCosts) + Number(sapCurrentYearProductionTaskCosts);
    expect(
      await findByText(`${formatNumberToContainSpaces(sapCostsCurrentYearValue)}`),
    ).toBeInTheDocument();

    const sapAllProjectTaskCosts = Number(sapCostAll[project.id]?.project_task_costs).toFixed(0);
    const sapAllProductionTaskCosts = Number(sapCostAll[project.id]?.production_task_costs).toFixed(
      0,
    );
    const sapCostsAllValue = Number(sapAllProjectTaskCosts) + Number(sapAllProductionTaskCosts);
    expect(
      await findByText(`${formatNumberToContainSpaces(sapCostsAllValue)}`),
    ).toBeInTheDocument();

    const sapAllProjectTaskCommitments = Number(
      sapCostAll[project.id]?.project_task_commitments,
    ).toFixed(0);
    const sapAllProductionTaskCommitments = Number(
      sapCostAll[project.id]?.production_task_commitments,
    ).toFixed(0);
    const sapCommitmentsAllValue =
      Number(sapAllProjectTaskCommitments) + Number(sapAllProductionTaskCommitments);
    expect(
      await findByText(`${formatNumberToContainSpaces(sapCommitmentsAllValue)}`),
    ).toBeInTheDocument();

    const SapAllSpentValue = sapCostsAllValue + sapCommitmentsAllValue;
    expect(
      await findByText(`${formatNumberToContainSpaces(SapAllSpentValue)}`),
    ).toBeInTheDocument();

    await Promise.all([
      expectDisplayValue(project?.description),
      expectDisplayValue(project?.hkrId),
      expectDisplayValue(project?.planningStartYear?.toString()),
      expectDisplayValue(project?.constructionEndYear?.toString()),
      expectDisplayValue(project?.estPlanningStart || ''),
      expectDisplayValue(project?.estPlanningEnd || ''),
      expectDisplayValue(project?.presenceStart),
      expectDisplayValue(project?.presenceEnd),
      expectDisplayValue(project?.visibilityStart),
      expectDisplayValue(project?.visibilityEnd),
      expectDisplayValue(project?.estConstructionStart || ''),
      expectDisplayValue(project?.estConstructionEnd || ''),
      expectDisplayValue(project?.projectWorkQuantity),
      expectDisplayValue(project?.projectCostForecast),
      expectDisplayValue(project?.planningCostForecast),
      expectDisplayValue(project?.planningWorkQuantity),
      expectDisplayValue(project?.constructionCostForecast),
      expectDisplayValue(project?.constructionWorkQuantity),
    ]);

    expect(project?.hashTags?.length).toBe(2);

    const projectHashTags = mockHashTags.data.hashTags.filter((h) =>
      arrayHasValue(project?.hashTags, h.id),
    );

    for (const h of projectHashTags) {
      expect(await findByText(matchExact(h.value))).toBeInTheDocument();
    }
  });

  it('renders hashTags modal and can search and patch hashTags', async () => {
    const { findByText, findByRole, user, store, findByTestId } = await render();

    addProjectUpdateEventListener(store.dispatch);

    const expectedValues = [...(mockProject.data.hashTags as Array<string>), 'hashtag-3'];

    const responseProject: { data: IProject } = {
      data: { ...mockProject.data, hashTags: expectedValues },
    };

    // Open modal
    await openHashTagDialog(user, findByTestId);
    const dialog = within(await findByRole('dialog'));

    mockedAxios.patch.mockResolvedValueOnce(responseProject);

    // Expect all elements
    expect(
      await dialog.findByText(`${mockProject.data.name} - manageHashTags`),
    ).toBeInTheDocument();
    expect(await dialog.findByText('projectHashTags')).toBeInTheDocument();
    expect(await dialog.findByText('popularHashTags')).toBeInTheDocument();
    expect(await dialog.findByText('addHashTagsToProject')).toBeInTheDocument();

    expect((await dialog.findAllByTestId('project-hashtags')).length).toBe(2);

    // Search for a hashTag and click on the search result
    await user.click(await dialog.findByText('addHashTag'));

    await user.type(await dialog.findByPlaceholderText('projectForm.searchForHashTags'), 'hul');
    const hulevesiOption = await dialog.findByText('hulevesi', undefined, { timeout: 10000 });
    await user.click(hulevesiOption);

    await user.click(await dialog.findByRole('button', { name: matchExact('save') }));

    await act(async () => {
      sendProjectUpdateEventForProject(responseProject.data);
    });

    await waitFor(() => expect(dialog).not.toBeInTheDocument);

    const hashTagsAfterSubmit = mockHashTags.data.hashTags.filter((h) =>
      arrayHasValue(expectedValues, h.id),
    );

    expect(hashTagsAfterSubmit.length).toBe(3);
    expect(await findByText('leikkipaikka')).toBeInTheDocument();
    expect(await findByText('leikkipuisto')).toBeInTheDocument();
    expect(await findByText('hulevesi')).toBeInTheDocument();

    removeProjectUpdateEventListener(store.dispatch);
  });

  it('can use popular hashtags from the hashtags form', async () => {
    const expectedValues = [
      ...(mockProject.data.hashTags as Array<string>),
      mockHashTags.data.popularHashTags[0].id,
    ];
    const mockPatchProjectResponse: { data: IProject } = {
      data: { ...mockProject.data, hashTags: expectedValues },
    };

    // Mock all needed requests, to be able to
    // PATCH the project with the popular hashtag
    mockedAxios.patch.mockResolvedValueOnce(mockPatchProjectResponse);
    const {
      findByText,
      findByRole,
      findByTestId,
      user,
      store: { dispatch },
    } = await render();

    addProjectUpdateEventListener(dispatch);

    // Open modal
    await openHashTagDialog(user, findByTestId);
    const dialog = within(await findByRole('dialog'));

    // popular hashtag exists in the container
    const raidejokeriHashTag = await dialog.findByText('raidejokeri');
    expect(raidejokeriHashTag).toBeInTheDocument();

    // Click the popular hashtag
    await user.click(raidejokeriHashTag);
    expect(dialog.queryByTestId('popular-hashtags')).not.toHaveTextContent('raidejokeri');

    await waitFor(
      async () =>
        await user.click((await dialog.findByTestId('save-hash-tags-to-project')).children[0]),
    );

    // simulate event and setting selected project since it happens in projectview
    await act(() => sendProjectUpdateEventForProject(mockPatchProjectResponse.data));

    const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
    const hashTagsAfterSubmit = mockHashTags.data.hashTags.filter((h) =>
      arrayHasValue(expectedValues, h.id),
    );
    expect(formPatchRequest.hashTags?.length).toBe(3);
    expect(hashTagsAfterSubmit.length).toBe(3);
    expect(await findByText('leikkipaikka')).toBeInTheDocument();
    expect(await findByText('leikkipuisto')).toBeInTheDocument();
    expect(await findByText('raidejokeri')).toBeInTheDocument();

    removeProjectUpdateEventListener(dispatch);
  });

  it('does not allow editing hashtags when loading them fails', async () => {
    const { findByTestId, store } = await render({ hashTags: null });

    await waitFor(() => expect(notificationMessages(store)).toContain('hashtagGetError'));
    expect(await findByTestId('open-hash-tag-dialog-button')).toBeDisabled();
    expect(mockedAxios.patch).not.toHaveBeenCalled();
  });

  it('doesnt render archived hashtags as selectable, but keeps them on the project', async () => {
    const archivedHashTags: IHashTagsResponse = {
      // 'hulevesi' is selectable and 'leikkipuisto' is already added to the mockProject
      hashTags: mockHashTags.data.hashTags.map((h) =>
        h.value === 'hulevesi' || h.value === 'leikkipuisto' ? { ...h, archived: true } : h,
      ),
      popularHashTags: mockHashTags.data.popularHashTags.map((h) =>
        h.value === 'raidejokeri' ? { ...h, archived: true } : h,
      ),
    };

    const { findByRole, findByTestId, user } = await render({ hashTags: archivedHashTags });

    // Open modal
    await openHashTagDialog(user, findByTestId);
    const dialog = within(await findByRole('dialog'));

    // The archived hashtag that's already added to the project is still displayed
    const projectHashTags = await dialog.findAllByTestId('project-hashtags');
    expect(projectHashTags.map((tag) => tag.id)).toContain('leikkipuisto');

    // The archived popular hashtag isn't displayed
    expect(dialog.queryByTestId('popular-hashtags')).not.toHaveTextContent('raidejokeri');

    // The archived hashtag isn't found from the search options
    await user.click(await dialog.findByText('addHashTag'));
    await user.type(await dialog.findByPlaceholderText('projectForm.searchForHashTags'), 'hul');

    await waitFor(() => expect(dialog.queryByRole('option', { name: 'hulevesi' })).toBeNull());
  });

  it('can patch a numeric TextField', async () => {
    const project = mockProject.data;
    const expectedValue = '1234';
    const responseProject: { data: IProject } = {
      data: { ...project, hkrId: expectedValue },
    };

    mockedAxios.patch.mockResolvedValueOnce(responseProject);
    mockPwProjectNameLookup(() =>
      Promise.resolve({ data: { hkrId: expectedValue, name: 'PW Kohde', syncEnabled: true } }),
    );

    const { user, findByDisplayValue, findByTestId, findByRole } = await render();

    const formSubmitButton = await findByTestId('submit-project-button');

    const hkrIdField = await findByRole('textbox', { name: getFormField('hkrId') });

    await user.clear(hkrIdField);
    await user.type(hkrIdField, expectedValue);
    await setPhaseToProposalForSubmit(user, findByTestId);
    await user.click(formSubmitButton);
    await user.click(await findByTestId('confirm-dialog-button'));

    await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
    const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProjectRequest;
    expect(formPatchRequest.hkrId).toEqual(expectedValue);
    expect(formPatchRequest.confirmedHkrId).toEqual(expectedValue);
    expect(await findByDisplayValue(matchExact(expectedValue))).toBeInTheDocument();
  });

  it.each([
    'hkrId',
    'planningStartYear',
    'constructionEndYear',
    'projectCostForecast',
    'projectWorkQuantity',
    'planningCostForecast',
    'planningWorkQuantity',
    'constructionCostForecast',
    'constructionWorkQuantity',
  ])(
    'shows a translated validation error and does not patch when %s has non-numeric characters',
    async (fieldName) => {
      const { user, findByRole, findByTestId } = await render();

      const field = await findByRole('textbox', { name: getFormField(fieldName) });
      await user.clear(field);
      await user.type(field, '20a5');
      await user.click(await findByTestId('submit-project-button'));

      const message =
        fieldName === 'planningStartYear' || fieldName === 'constructionEndYear'
          ? 'validation.year'
          : 'validation.wholeNumber';
      expect(await within(await findByTestId(fieldName)).findByText(message)).toBeInTheDocument();
      expect(mockedAxios.patch).not.toHaveBeenCalled();
    },
  );

  it('preserves saved financial numbers on submit and validates them after editing', async () => {
    const project = {
      ...mockProject.data,
      planningCostForecast: 8000,
      planningWorkQuantity: 10,
      constructionCostForecast: 200,
      constructionWorkQuantity: 909,
      costForecast: 500,
    } as unknown as IProject;
    const expectedDescription = 'Updated description';
    mockedAxios.patch.mockResolvedValueOnce({
      data: { ...project, description: expectedDescription },
    });

    const { user, findByRole, findByTestId } = await render({ project });
    const descriptionField = await findByRole('textbox', {
      name: getFormField('description'),
    });
    await user.clear(descriptionField);
    await user.type(descriptionField, expectedDescription);
    await setPhaseToProposalForSubmit(user, findByTestId);
    await user.click(await findByTestId('submit-project-button'));

    await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalledTimes(1));
    const request = mockedAxios.patch.mock.lastCall![1] as IProjectRequest;
    expect(request.description).toBe(expectedDescription);
    for (const field of [
      'planningCostForecast',
      'planningWorkQuantity',
      'constructionCostForecast',
      'constructionWorkQuantity',
      'costForecast',
    ]) {
      expect(request[field]).toBeUndefined();
    }

    mockedAxios.patch.mockClear();
    const planningCostField = await findByRole('textbox', {
      name: getFormField('planningCostForecast'),
    });
    await user.clear(planningCostField);
    await user.type(planningCostField, '20a5');
    await user.click(await findByTestId('submit-project-button'));

    expect(
      await within(await findByTestId('planningCostForecast')).findByText('validation.wholeNumber'),
    ).toBeInTheDocument();
    expect(mockedAxios.patch).not.toHaveBeenCalled();
  });

  it('can patch a SelectField', async () => {
    const expectedValue = {
      id: '706c71fd-0039-4a72-a408-adea06842194',
      value: 'newConstruction',
    };
    const project = mockProject.data;
    const responseProject: { data: IProject } = {
      data: { ...project, type: expectedValue },
    };

    mockedAxios.patch.mockResolvedValueOnce(responseProject);

    const { user, findByText, findByTestId, findByRole } = await render();

    const formSubmitButton = await findByTestId('submit-project-button');

    await user.click(screen.getAllByRole('combobox', { name: /type/i })[0]);
    await user.click(await findByRole('option', { name: /newConstruction/i }));
    await setPhaseToProposalForSubmit(user, findByTestId);
    await user.click(formSubmitButton);

    const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
    expect(formPatchRequest.type).toEqual(expectedValue.id);
    expect(await findByText(matchExact(expectedValue.value))).toBeInTheDocument();
  });

  it('can patch a DateField when year doesnt differ from planningStartYear', async () => {
    const { user, findByRole, findByDisplayValue, findByTestId } = await render();
    const expectedValue = '13.12.2020';
    const project = mockProject.data;
    const responseProject: { data: IProject } = {
      data: { ...project, estPlanningStart: expectedValue },
    };

    mockedAxios.patch.mockResolvedValueOnce(responseProject);

    const formSubmitButton = await findByTestId('submit-project-button');
    const estPlanningStart = await findByRole('textbox', {
      name: getFormField('estPlanningStart'),
    });

    await user.clear(estPlanningStart);
    await user.type(estPlanningStart, expectedValue);
    await setPhaseToProposalForSubmit(user, findByTestId);
    await user.click(formSubmitButton);

    const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
    expect(formPatchRequest.estPlanningStart).toEqual(expectedValue);
    expect(await findByDisplayValue(matchExact(expectedValue))).toBeInTheDocument();
  });

  it('can not patch a DateField when year of date differs from planningStartYear', async () => {
    const { user, findByRole, findByTestId } = await render();
    const expectedValue = '13.12.2021';
    const project = mockProject.data;
    const responseProject: { data: IProject } = {
      data: { ...project, estPlanningStart: expectedValue },
    };

    mockedAxios.patch.mockResolvedValueOnce(responseProject);

    const formSubmitButton = await findByTestId('submit-project-button');
    const estPlanningStart = await findByRole('textbox', {
      name: getFormField('estPlanningStart'),
    });
    const planningStartYear = await findByRole('textbox', {
      name: getFormField('planningStartYear'),
    });

    await user.clear(estPlanningStart);
    await user.type(estPlanningStart, expectedValue);
    await user.click(formSubmitButton);

    const yearToBeSet = expectedValue.split('.')[2];

    expect(planningStartYear).not.toEqual(yearToBeSet);
    expect(mockedAxios.patch.mock.lastCall).toBeUndefined();
  });

  it('can patch a TextField', async () => {
    const expectedValue = 'New description';
    const project = mockProject.data;
    const responseProject: { data: IProject } = {
      data: { ...project, description: expectedValue },
    };

    mockedAxios.patch.mockResolvedValueOnce(responseProject);

    const { user, findByDisplayValue, findByTestId, findByRole } = await render();

    const descriptionField = await findByRole('textbox', { name: getFormField('description *') });
    const formSubmitButton = await findByTestId('submit-project-button');

    await user.clear(descriptionField);
    await user.type(descriptionField, expectedValue);
    await setPhaseToProposalForSubmit(user, findByTestId);
    await user.click(formSubmitButton);

    const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
    expect(formPatchRequest.description).toEqual(expectedValue);
    expect(await findByDisplayValue(matchExact(expectedValue))).toBeInTheDocument();
  });

  it('can patch a RadioCheckboxField', async () => {
    const expectedValue = true;
    const project = mockProject.data;
    const responseProject: { data: IProject } = {
      data: { ...project, louhi: expectedValue },
    };

    mockedAxios.patch.mockResolvedValueOnce(responseProject);

    const { user, findByTestId } = await render();

    const louhiField = (await findByTestId('louhi-0')) as HTMLInputElement;
    const formSubmitButton = await findByTestId('submit-project-button');

    await user.click(louhiField);
    await setPhaseToProposalForSubmit(user, findByTestId);
    await user.click(formSubmitButton);

    const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;

    expect(formPatchRequest.louhi).toEqual(expectedValue);
    expect(louhiField.checked).toBe(expectedValue);
  });

  it('scrolls to the first errored field on invalid submit', async () => {
    const { user, findByRole, findByTestId } = await render({
      project: undefined,
      mode: 'new',
    });

    const descriptionField = await findByRole('textbox', {
      name: getFormField('description *'),
    });
    const addressField = await findByRole('textbox', {
      name: getFormField('address *'),
    });
    const submitProjectButton = await findByTestId('submit-project-button');

    await user.type(descriptionField, 'Invalid submit test');
    await user.click(submitProjectButton);

    await waitFor(() => {
      expect(addressField).toHaveFocus();
    });
  });

  it('prevents submit when phase requires year bounds and years are missing', async () => {
    const projectWithoutYearBounds: IProject = {
      ...mockProject.data,
      phase: { ...mockProject.data.phase, value: 'proposal' },
      planningStartYear: null,
      constructionEndYear: null,
    };

    const { user, findByRole, findByTestId } = await render({
      project: projectWithoutYearBounds,
      mode: 'edit',
    });

    const phaseSelect = screen.getAllByRole('combobox', { name: /phase/i })[0];
    await user.click(phaseSelect);
    const programmingOptions = await screen.findAllByText('programming');
    await user.click(programmingOptions[0]);

    const planningStartYearField = await findByRole('textbox', {
      name: getFormField('planningStartYear'),
    });
    const constructionEndYearField = await findByRole('textbox', {
      name: getFormField('constructionEndYear'),
    });
    const programmedField = await findByTestId('programmed-0');
    const submitProjectButton = await findByTestId('submit-project-button');

    expect((planningStartYearField as HTMLInputElement).value).toBe('');
    expect((constructionEndYearField as HTMLInputElement).value).toBe('');

    await user.click(programmedField);
    await user.click(submitProjectButton);

    await waitFor(() => {
      expect(mockedAxios.patch).not.toHaveBeenCalled();
    });
  });

  it('can post a new project', async () => {
    const { user, findByDisplayValue, findByTestId, findByRole, store } = await render({
      project: undefined,
      mode: 'new',
    });

    const expectedName = 'Post project';
    const expectedDescription = 'Post project description';
    const expectedProgrammed = false;
    const expectedPhase = {
      id: '7bc0829e-ffb4-4e4c-8653-1e1709e9f17a',
      value: 'proposal',
    };

    const project = mockProject.data;
    const createdProject: IProject = {
      ...project,
      id: 'post-project-id',
      description: expectedDescription,
      programmed: expectedProgrammed,
      phase: expectedPhase,
      name: expectedName,
    };

    const mockPostResponse: { data: IProject; status: number } = {
      data: createdProject,
      status: 201,
    };

    // reset the form and set project mode to new
    expect(store.getState().project.mode).toBe('new');

    mockedAxios.post.mockResolvedValueOnce(mockPostResponse);

    const parentContainer = await findByTestId('project-form');
    const nameField = await findByRole('textbox', { name: getFormField('name *') });
    const descriptionField = await findByRole('textbox', { name: getFormField('description *') });

    // write name and description
    await user.type(nameField, expectedName);
    await user.type(descriptionField, expectedDescription);
    expect((nameField as HTMLInputElement).value.length).toBeGreaterThan(0);
    expect((descriptionField as HTMLInputElement).value.length).toBeGreaterThan(0);

    // select phase
    await user.click(screen.getAllByRole('combobox', { name: /phase/i })[0]);
    await user.click(await within(parentContainer).findByText('proposal'));

    // save project
    const submitProjectButton = await findByTestId('submit-project-button');
    await waitFor(async () => {
      await user.click(submitProjectButton);
      store.dispatch(setProjectMode('edit'));
    });

    // Ensure that mode is edit and store contains the saved project
    expect(store.getState().project.mode).toBe('edit');
    // expect(store.getState().project.selectedProject).toBe(mockPostResponse.data);
    expect(await findByTestId('open-delete-project-dialog-button')).toBeInTheDocument();

    // Ensure that correct values are present on the form
    expect(await findByDisplayValue(matchExact(expectedName))).toBeInTheDocument();
    expect(await findByTestId('project-form-description')).toHaveTextContent(
      matchExact(expectedDescription),
    );
    expect(await findByTestId('phase')).toHaveTextContent(matchExact(expectedPhase.value));
  }, 15000);

  it('can patch a project', async () => {
    const expectedDescription = 'Patched project description';
    const expectedHkrId = null;
    const project = mockProject.data;
    const responseProject: { data: IProject } = {
      data: { ...project, description: expectedDescription, hkrId: expectedHkrId },
    };

    mockedAxios.patch.mockResolvedValueOnce(responseProject);

    const { user, findByDisplayValue, findByTestId, findByRole } = await render();

    const descriptionField = await findByRole('textbox', { name: getFormField('description *') });
    const hkrIdField = await findByRole('textbox', { name: getFormField('hkrId') });
    const formSubmitButton = await findByTestId('submit-project-button');

    await user.clear(descriptionField);
    await user.type(descriptionField, expectedDescription);
    await user.clear(hkrIdField);

    await setPhaseToProposalForSubmit(user, findByTestId);
    await user.click(formSubmitButton);

    const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
    expect(formPatchRequest.description).toEqual(expectedDescription);
    expect(formPatchRequest.hkrId).toEqual(expectedHkrId);
    expect(await findByDisplayValue(matchExact(expectedDescription))).toBeInTheDocument();
  });

  describe('PW link confirmation (IO-935)', () => {
    const changeHkrIdAndSubmit = async (
      { user, findByTestId, findByRole }: Awaited<ReturnType<typeof render>>,
      value: string,
    ) => {
      const hkrIdField = await findByRole('textbox', { name: getFormField('hkrId') });
      await user.clear(hkrIdField);
      await user.type(hkrIdField, value);
      await setPhaseToProposalForSubmit(user, findByTestId);
      await user.click(await findByTestId('submit-project-button'));
    };

    it('saves the other changes but not the hkrId when the user cancels the dialog', async () => {
      mockedAxios.patch.mockResolvedValueOnce({ data: mockProject.data });
      mockPwProjectNameLookup(() =>
        Promise.resolve({ data: { hkrId: '1234', name: 'Wrong project', syncEnabled: true } }),
      );
      const rendered = await render();

      await changeHkrIdAndSubmit(rendered, '1234');
      expect(await rendered.findByText('projectForm.pwLinkDialog.title')).toBeInTheDocument();
      // HDS Dialog's buttons are not exposed by role in jsdom
      await rendered.user.click(rendered.getByText('cancel'));

      await waitFor(() =>
        expect(
          (rendered.getByRole('textbox', { name: getFormField('hkrId') }) as HTMLInputElement)
            .value,
        ).toBe(String(mockProject.data.hkrId)),
      );
      // setPhaseToProposalForSubmit also changed the phase, which is still saved
      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalledTimes(1));
      const patchRequest = mockedAxios.patch.mock.lastCall![1] as IProjectRequest;
      expect(patchRequest.phase).toBeDefined();
      expect(patchRequest).not.toHaveProperty('hkrId');
      expect(patchRequest).not.toHaveProperty('confirmedHkrId');
      expect(notificationMessages(rendered.store)).toContain('pwLinkNotConfirmed');
      expect(notificationTitles(rendered.store)).toContain('pwLinkNotSaved');
    });

    it('keeps the typed hkrId when the user cancels and it is the only change', async () => {
      mockPwProjectNameLookup(() =>
        Promise.resolve({ data: { hkrId: '1234', name: 'Wrong project', syncEnabled: true } }),
      );
      // See the "only change" test below for why these fields are null
      const rendered = await render({
        project: {
          ...getProjectWithShiftableFinances(),
          phaseDetail: null,
          onSchedule: null,
        } as unknown as IProject,
      });

      const hkrIdField = (await rendered.findByRole('textbox', {
        name: getFormField('hkrId'),
      })) as HTMLInputElement;
      await rendered.user.clear(hkrIdField);
      await rendered.user.type(hkrIdField, '1234');
      await rendered.user.click(await rendered.findByTestId('submit-project-button'));
      expect(await rendered.findByText('projectForm.pwLinkDialog.title')).toBeInTheDocument();
      await rendered.user.click(rendered.getByText('cancel'));

      // The typed value stays so a typo can be fixed; nothing is saved
      await waitFor(() =>
        expect(screen.queryByText('projectForm.pwLinkDialog.title')).not.toBeInTheDocument(),
      );
      expect(hkrIdField.value).toBe('1234');
      expect(mockedAxios.patch).not.toHaveBeenCalled();
      expect(notificationTitles(rendered.store)).not.toContain('pwLinkNotSaved');
    });

    it('keeps the loader up during the lookup and takes it down for the dialog', async () => {
      let resolveLookup: (value: unknown) => void = () => undefined;
      mockPwProjectNameLookup(
        () =>
          new Promise((resolve) => {
            resolveLookup = resolve;
          }),
      );
      const rendered = await render();

      await changeHkrIdAndSubmit(rendered, '1234');

      // The overlay is what stops a second Save while PW is being asked
      await waitFor(() => expect(getPwLookupCalls()).toHaveLength(1));
      expect(rendered.store.getState().loader.isLoading).toBe(true);
      expect(screen.queryByText('projectForm.pwLinkDialog.title')).not.toBeInTheDocument();

      await act(async () =>
        resolveLookup({ data: { hkrId: '1234', name: 'PW Kohde', syncEnabled: true } }),
      );

      expect(await rendered.findByText('projectForm.pwLinkDialog.title')).toBeInTheDocument();
      expect(rendered.store.getState().loader.isLoading).toBe(false);
    });

    it('treats the current hkrId with a leading zero as unchanged', async () => {
      const project = { ...mockProject.data, hkrId: '7895' };
      mockedAxios.patch.mockResolvedValueOnce({ data: project });
      const rendered = await render({ project });

      await changeHkrIdAndSubmit(rendered, `0${project.hkrId}`);

      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
      expect(getPwLookupCalls()).toHaveLength(0);
      expect(screen.queryByText('projectForm.pwLinkDialog.title')).not.toBeInTheDocument();
    });

    it('does not look the PW project up when the hkrId is unchanged', async () => {
      mockedAxios.patch.mockResolvedValueOnce({ data: mockProject.data });
      const rendered = await render();

      const descriptionField = await rendered.findByRole('textbox', {
        name: getFormField('description *'),
      });
      await rendered.user.clear(descriptionField);
      await rendered.user.type(descriptionField, 'Only the description');
      await setPhaseToProposalForSubmit(rendered.user, rendered.findByTestId);
      await rendered.user.click(await rendered.findByTestId('submit-project-button'));

      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
      expect(getPwLookupCalls()).toHaveLength(0);
      expect(
        (mockedAxios.patch.mock.lastCall![1] as IProjectRequest).confirmedHkrId,
      ).toBeUndefined();
    });

    it('saves only the other changes and says why when PW has no such project', async () => {
      mockedAxios.patch.mockResolvedValueOnce({ data: mockProject.data });
      mockPwProjectNameLookup(() =>
        Promise.reject({ response: { status: 404, data: { hkrId: ['PW_PROJECT_NOT_FOUND'] } } }),
      );
      const rendered = await render();

      await changeHkrIdAndSubmit(rendered, '9999');

      await waitFor(() =>
        expect(notificationMessages(rendered.store)).toContain('pwProjectNotFound'),
      );
      expect(screen.queryByText('projectForm.pwLinkDialog.title')).not.toBeInTheDocument();

      expect(notificationTitles(rendered.store)).toContain('pwLinkNotSaved');

      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalledTimes(1));
      expect(mockedAxios.patch.mock.lastCall![1]).not.toHaveProperty('hkrId');

      // The field shows the saved hkrId again; the toast explains the rest
      await waitFor(() =>
        expect(
          (rendered.getByRole('textbox', { name: getFormField('hkrId') }) as HTMLInputElement)
            .value,
        ).toBe(String(mockProject.data.hkrId)),
      );
    });

    it('keeps the typed hkrId flagged when it is the only change and PW has no such project', async () => {
      mockPwProjectNameLookup(() =>
        Promise.reject({ response: { status: 404, data: { hkrId: ['PW_PROJECT_NOT_FOUND'] } } }),
      );
      // Already in a phase that submits without further changes, and with the
      // fields the form would otherwise normalise (and mark dirty) on load
      const rendered = await render({
        // IProject types these as non-null, but the API sends null for them
        project: {
          ...getProjectWithShiftableFinances(),
          phaseDetail: null,
          onSchedule: null,
        } as unknown as IProject,
      });

      const hkrIdField = (await rendered.findByRole('textbox', {
        name: getFormField('hkrId'),
      })) as HTMLInputElement;
      await rendered.user.clear(hkrIdField);
      await rendered.user.type(hkrIdField, '9999');
      await rendered.user.click(await rendered.findByTestId('submit-project-button'));

      await waitFor(() =>
        expect(notificationMessages(rendered.store)).toContain('pwProjectNotFound'),
      );
      await waitFor(() =>
        expect(rendered.getByTestId('hkrId').querySelector('[class*="invalid"]')).not.toBeNull(),
      );
      expect(hkrIdField.value).toBe('9999');
      expect(mockedAxios.patch).not.toHaveBeenCalled();
    });

    it('says the PW project could not be checked when the lookup fails outside PW', async () => {
      mockedAxios.patch.mockResolvedValueOnce({ data: mockProject.data });
      mockPwProjectNameLookup(() =>
        Promise.reject({ response: { status: 500, data: '<html>Server Error</html>' } }),
      );
      const rendered = await render();

      await changeHkrIdAndSubmit(rendered, '1234');

      await waitFor(() =>
        expect(notificationMessages(rendered.store)).toContain('pwLinkCheckFailed'),
      );
      expect(notificationMessages(rendered.store)).not.toContain('formSaveError');
      expect(notificationTitles(rendered.store)).toContain('pwLinkNotSaved');
    });

    describe('new project', () => {
      // Pasting instead of typing key by key keeps these long form flows fast
      const fillNewProjectAndSubmit = async (
        { user, findByTestId, findByRole }: Awaited<ReturnType<typeof render>>,
        hkrId: string,
      ) => {
        const paste = async (field: HTMLElement, text: string) => {
          await user.click(field);
          await user.paste(text);
        };
        await paste(await findByRole('textbox', { name: getFormField('name *') }), 'New');
        await paste(
          await findByRole('textbox', { name: getFormField('description *') }),
          'New project',
        );
        await paste(
          await findByRole('textbox', { name: getFormField('address *') }),
          'Testikatu 1',
        );
        await setPhaseToProposalForSubmit(user, findByTestId);
        const hkrIdField = await findByRole('textbox', { name: getFormField('hkrId') });
        await user.clear(hkrIdField);
        await paste(hkrIdField, hkrId);
        await user.click(await findByTestId('submit-project-button'));
      };

      const renderNewProject = () => render({ project: undefined, mode: 'new' });

      it('sends the confirmed hkrId with the new project', async () => {
        mockedAxios.post.mockResolvedValueOnce({
          data: { ...mockProject.data, id: 'new-project-id', hkrId: '1234' },
          status: 201,
        });
        mockPwProjectNameLookup(() =>
          Promise.resolve({ data: { hkrId: '1234', name: 'PW Kohde', syncEnabled: true } }),
        );
        const rendered = await renderNewProject();

        await fillNewProjectAndSubmit(rendered, '1234');
        await rendered.user.click(await rendered.findByTestId('confirm-dialog-button'));

        await waitFor(() => expect(mockedAxios.post).toHaveBeenCalled());
        const postRequest = mockedAxios.post.mock.lastCall![1] as IProjectRequest;
        expect(postRequest.hkrId).toBe('1234');
        expect(postRequest.confirmedHkrId).toBe('1234');
      }, 30000);

      it('does not create the project when the user cancels, and keeps the typed hkrId', async () => {
        mockPwProjectNameLookup(() =>
          Promise.resolve({ data: { hkrId: '1234', name: 'Wrong project', syncEnabled: true } }),
        );
        const rendered = await renderNewProject();

        await fillNewProjectAndSubmit(rendered, '1234');
        expect(await rendered.findByText('projectForm.pwLinkDialog.title')).toBeInTheDocument();
        await rendered.user.click(rendered.getByText('cancel'));

        await waitFor(() =>
          expect(screen.queryByText('projectForm.pwLinkDialog.title')).not.toBeInTheDocument(),
        );
        expect(mockedAxios.post).not.toHaveBeenCalled();
        expect(
          (rendered.getByRole('textbox', { name: getFormField('hkrId') }) as HTMLInputElement)
            .value,
        ).toBe('1234');
      }, 30000);

      it('does not create the project when PW has no such project', async () => {
        mockPwProjectNameLookup(() =>
          Promise.reject({ response: { status: 404, data: { hkrId: ['PW_PROJECT_NOT_FOUND'] } } }),
        );
        const rendered = await renderNewProject();

        await fillNewProjectAndSubmit(rendered, '9999');

        await waitFor(() =>
          expect(notificationMessages(rendered.store)).toContain('pwProjectNotFound'),
        );
        expect(notificationTitles(rendered.store)).toContain('createError');
        expect(mockedAxios.post).not.toHaveBeenCalled();
        await waitFor(() =>
          expect(rendered.getByTestId('hkrId').querySelector('[class*="invalid"]')).not.toBeNull(),
        );
      }, 30000);
    });

    it('saves without a dialog when PW sync is disabled', async () => {
      mockedAxios.patch.mockResolvedValueOnce({ data: { ...mockProject.data, hkrId: '1234' } });
      mockPwProjectNameLookup(() =>
        Promise.resolve({ data: { hkrId: '1234', name: null, syncEnabled: false } }),
      );
      const rendered = await render();

      await changeHkrIdAndSubmit(rendered, '1234');

      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
      expect(screen.queryByText('projectForm.pwLinkDialog.title')).not.toBeInTheDocument();
      expect((mockedAxios.patch.mock.lastCall![1] as IProjectRequest).hkrId).toBe('1234');
    });

    it('shows a PW error code from the API as text, not as the raw code', async () => {
      mockedAxios.patch.mockRejectedValueOnce({
        response: { status: 400, data: { hkrId: ['PW_PROJECT_NOT_FOUND'] } },
      });
      const rendered = await render();

      const descriptionField = await rendered.findByRole('textbox', {
        name: getFormField('description *'),
      });
      await rendered.user.clear(descriptionField);
      await rendered.user.type(descriptionField, 'Triggers the orphan hkrId error');
      await setPhaseToProposalForSubmit(rendered.user, rendered.findByTestId);
      await rendered.user.click(await rendered.findByTestId('submit-project-button'));

      await waitFor(() =>
        expect(notificationMessages(rendered.store)).toContain('pwProjectNotFound'),
      );
      // The field is marked invalid in the same render that sets its error text.
      // Before IO-935 that text was the raw code.
      await waitFor(() =>
        expect(rendered.getByTestId('hkrId').querySelector('[class*="invalid"]')).not.toBeNull(),
      );
      expect(rendered.queryByText('PW_PROJECT_NOT_FOUND')).not.toBeInTheDocument();
    });
  });

  describe('finance updates from schedule changes', () => {
    it('moves finances forwards when planningStartYear is increased', async () => {
      const project = getProjectWithShiftableFinances();
      const expectedPlanningStartYear = 2022;
      const expectedFinances = moveBudgetForwards(
        project.finances,
        2020,
        expectedPlanningStartYear,
      );
      const responseProject: { data: IProject } = {
        data: {
          ...project,
          planningStartYear: expectedPlanningStartYear,
          finances: expectedFinances,
        },
      };

      mockedAxios.patch.mockResolvedValueOnce(responseProject);

      const { user, findByRole, findByTestId } = await render({ project });

      const planningStartYearField = await findByRole('textbox', {
        name: getFormField('planningStartYear'),
      });
      const formSubmitButton = await findByTestId('submit-project-button');

      await user.clear(planningStartYearField);
      await user.type(planningStartYearField, expectedPlanningStartYear.toString());
      await user.click(formSubmitButton);

      const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
      expect(formPatchRequest.finances).toEqual(expectedFinances);
    });

    it('moves finances backwards when estPlanningEnd is moved earlier', async () => {
      const project = getProjectWithShiftableFinances();
      const expectedPlanningEnd = '01.04.2027';
      const expectedFinances = moveBudgetBackwards(project.finances, 2028, 2027);
      const dirtyFieldsToRequestObjectSpy = vi
        .spyOn(commonUtils, 'dirtyFieldsToRequestObject')
        .mockReturnValueOnce({ estPlanningEnd: expectedPlanningEnd } as IProjectRequest);
      const responseProject: { data: IProject } = {
        data: {
          ...project,
          estPlanningEnd: expectedPlanningEnd,
          finances: expectedFinances,
        },
      };

      mockedAxios.patch.mockResolvedValueOnce(responseProject);

      const { user, findByRole, findByTestId } = await render({ project });

      const descriptionField = await findByRole('textbox', {
        name: getFormField('description *'),
      });
      const formSubmitButton = await findByTestId('submit-project-button');

      await user.clear(descriptionField);
      await user.type(descriptionField, 'description update for submit');
      await user.click(formSubmitButton);

      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
      const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
      expect(formPatchRequest.finances).toEqual(expectedFinances);
      dirtyFieldsToRequestObjectSpy.mockRestore();
    });

    it('moves finances backwards from previous end year minus one when planning end overlaps construction start', async () => {
      const project = getProjectWithShiftableFinances({
        estPlanningEnd: '01.04.2028',
        estConstructionStart: '10.04.2028',
      });
      const expectedPlanningEnd = '01.04.2026';
      const expectedFinances = moveBudgetBackwards(project.finances, 2027, 2026);
      const dirtyFieldsToRequestObjectSpy = vi
        .spyOn(commonUtils, 'dirtyFieldsToRequestObject')
        .mockReturnValueOnce({ estPlanningEnd: expectedPlanningEnd } as IProjectRequest);
      const responseProject: { data: IProject } = {
        data: {
          ...project,
          estPlanningEnd: expectedPlanningEnd,
          finances: expectedFinances,
        },
      };

      mockedAxios.patch.mockResolvedValueOnce(responseProject);

      const { user, findByRole, findByTestId } = await render({ project });

      const descriptionField = await findByRole('textbox', {
        name: getFormField('description *'),
      });
      const formSubmitButton = await findByTestId('submit-project-button');

      await user.clear(descriptionField);
      await user.type(descriptionField, 'description update for overlap submit');
      await user.click(formSubmitButton);

      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
      const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
      expect(formPatchRequest.finances).toEqual(expectedFinances);
      dirtyFieldsToRequestObjectSpy.mockRestore();
    });

    it('moves finances forwards when estConstructionStart is moved later', async () => {
      const project = getProjectWithShiftableFinances();
      const expectedConstructionStart = '10.04.2030';
      const expectedFinances = moveBudgetForwards(project.finances, 2029, 2030);
      const dirtyFieldsToRequestObjectSpy = vi
        .spyOn(commonUtils, 'dirtyFieldsToRequestObject')
        .mockReturnValueOnce({
          estConstructionStart: expectedConstructionStart,
        } as IProjectRequest);
      const responseProject: { data: IProject } = {
        data: {
          ...project,
          estConstructionStart: expectedConstructionStart,
          finances: expectedFinances,
        },
      };

      mockedAxios.patch.mockResolvedValueOnce(responseProject);

      const { user, findByRole, findByTestId } = await render({ project });

      const descriptionField = await findByRole('textbox', {
        name: getFormField('description *'),
      });
      const formSubmitButton = await findByTestId('submit-project-button');

      await user.clear(descriptionField);
      await user.type(descriptionField, 'description update for submit');
      await user.click(formSubmitButton);

      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
      const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
      expect(formPatchRequest.finances).toEqual(expectedFinances);
      dirtyFieldsToRequestObjectSpy.mockRestore();
    });

    it('moves finances forwards from previous start year plus one when construction start overlaps planning end', async () => {
      const project = getProjectWithShiftableFinances({
        estPlanningEnd: '01.04.2029',
        estConstructionStart: '10.04.2029',
      });
      const expectedConstructionStart = '10.04.2031';
      const expectedFinances = moveBudgetForwards(project.finances, 2030, 2031);
      const dirtyFieldsToRequestObjectSpy = vi
        .spyOn(commonUtils, 'dirtyFieldsToRequestObject')
        .mockReturnValueOnce({
          estConstructionStart: expectedConstructionStart,
        } as IProjectRequest);
      const responseProject: { data: IProject } = {
        data: {
          ...project,
          estConstructionStart: expectedConstructionStart,
          finances: expectedFinances,
        },
      };

      mockedAxios.patch.mockResolvedValueOnce(responseProject);

      const { user, findByRole, findByTestId } = await render({ project });

      const descriptionField = await findByRole('textbox', {
        name: getFormField('description *'),
      });
      const formSubmitButton = await findByTestId('submit-project-button');

      await user.clear(descriptionField);
      await user.type(descriptionField, 'description update for overlap construction submit');
      await user.click(formSubmitButton);

      await waitFor(() => expect(mockedAxios.patch).toHaveBeenCalled());
      const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
      expect(formPatchRequest.finances).toEqual(expectedFinances);
      dirtyFieldsToRequestObjectSpy.mockRestore();
    });

    it('moves finances backwards when constructionEndYear is decreased', async () => {
      const project = getProjectWithShiftableFinances();
      const expectedConstructionEndYear = 2029;
      const expectedFinances = moveBudgetBackwards(
        project.finances,
        2030,
        expectedConstructionEndYear,
      );
      const responseProject: { data: IProject } = {
        data: {
          ...project,
          constructionEndYear: expectedConstructionEndYear,
          finances: expectedFinances,
        },
      };

      mockedAxios.patch.mockResolvedValueOnce(responseProject);

      const { user, findByRole, findByTestId } = await render({ project });

      const constructionEndYearField = await findByRole('textbox', {
        name: getFormField('constructionEndYear'),
      });
      const formSubmitButton = await findByTestId('submit-project-button');

      await user.clear(constructionEndYearField);
      await user.type(constructionEndYearField, expectedConstructionEndYear.toString());
      await user.click(formSubmitButton);

      const formPatchRequest = mockedAxios.patch.mock.lastCall![1] as IProject;
      expect(formPatchRequest.finances).toEqual(expectedFinances);
    });
  });

  it('can delete a project', async () => {
    const project = mockProject.data;
    const deleteProjectInitiateSpy = vi.spyOn(
      projectApiHooks.projectApi.endpoints.deleteProject,
      'initiate',
    );

    const { user, findByTestId, findByRole } = await render();

    const openDeleteDialogButton = await findByTestId('open-delete-project-dialog-button');
    await user.click(openDeleteDialogButton);

    const dialog = within(await findByRole('dialog'));
    const deleteProjectButton = await dialog.findByTestId(`confirm-dialog-button`);
    expect(deleteProjectButton).toBeInTheDocument();
    await user.click(deleteProjectButton);

    await waitFor(() => {
      expect(deleteProjectInitiateSpy).toHaveBeenCalledTimes(1);
      expect(deleteProjectInitiateSpy.mock.calls[0][0]).toBe(project.id);
    });

    deleteProjectInitiateSpy.mockRestore();
  });

  describe('budget overrun reason selection', () => {
    it('selecting budget overrun reason to otherReason enables otherBudgetOverrunReason field', async () => {
      const { user } = await render();

      const otherBudgetOverrunReasonField = await screen.findByRole('textbox', {
        name: getFormField('otherBudgetOverrunReason'),
      });

      expect(otherBudgetOverrunReasonField).toBeDisabled();

      await user.click(
        await screen.findByRole('combobox', {
          name: /budgetOverrunReason/i,
        }),
      );
      await user.click(await screen.findByText('otherReason'));

      expect(otherBudgetOverrunReasonField).toBeEnabled();
    });

    it('selecting budget overrun reason other than otherReason disables and clears otherBudgetOverrunReason field', async () => {
      const otherReason = mockBudgetOverrunReasons.data.find(
        (reason) => reason.value === 'otherReason',
      )!;
      const { user } = await render({
        project: {
          ...mockProject.data,
          budgetOverrunReason: otherReason,
          otherBudgetOverrunReason: 'Previous reason',
        },
      });

      const otherBudgetOverrunReasonField = await screen.findByRole('textbox', {
        name: getFormField('otherBudgetOverrunReason'),
      });
      const budgetOverrunReasonSelect = await screen.findByRole('combobox', {
        name: /budgetOverrunReason/i,
      });

      expect(otherBudgetOverrunReasonField).toBeEnabled();
      expect(otherBudgetOverrunReasonField).toHaveValue('Previous reason');
      await user.clear(otherBudgetOverrunReasonField);
      await user.type(otherBudgetOverrunReasonField, 'Some reason');

      await user.click(budgetOverrunReasonSelect);
      await user.click(await screen.findByText('earlierSchedule'));

      expect(otherBudgetOverrunReasonField).toBeDisabled();
      expect(otherBudgetOverrunReasonField).toHaveValue('');
    });

    it('shows onSchedule field when otherReason is selected', async () => {
      const { user } = await render();

      expect(screen.queryByText(getFormField('onSchedule'))).not.toBeInTheDocument();

      await user.click(
        await screen.findByRole('combobox', {
          name: /budgetOverrunReason/i,
        }),
      );
      await user.click(await screen.findByText('otherReason'));

      expect(screen.queryByText(getFormField('onSchedule'))).toBeInTheDocument();
    });
  });
});
