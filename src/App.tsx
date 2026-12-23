import { FC, useEffect, useState } from 'react';
import TopBar from '@/components/TopBar';
import SideBar from '@/components/Sidebar';
import Notification from '@/components/Notification';
import Loader from '@/components/Loader';
import { Search } from '@/components/Search';
import { useAppDispatch, useAppSelector } from './hooks/common';
import { Route, Routes } from 'react-router';
import { getListsThunk } from './reducers/listsSlice';
import {
  setCoordinationClasses,
  setForcedToFrameClasses,
  setPlanningClasses,
} from './reducers/classSlice';
import { classApi } from './api/classApi';
import { FRESH_FETCH } from './api/infraohjelmointiApi';
import {
  setCoordinationLocations,
  setForcedToFrameLocations,
  setPlanningLocations,
} from './reducers/locationSlice';
import { locationApi } from './api/locationApi';
import ProjectView from './views/ProjectView';
import PlanningView from './views/PlanningView';
import { ProjectNotes } from './components/Project/ProjectNotes';
import ErrorView from './views/ErrorView';
import AuthGuard from './components/AuthGuard';
import SearchResultsView from './views/SearchResultsView';
import { CustomContextMenu } from './components/CustomContextMenu';
import {
  setCoordinationGroups,
  setForcedToFrameGroups,
  setPlanningGroups,
} from './reducers/groupSlice';
import { groupApi } from './api/groupApi';
import { useGetSapCostsQuery, useGetSapCurrentYearCostsQuery } from './api/sapCostsApi';
import { clearLoading, setLoading } from './reducers/loaderSlice';
import moment from 'moment';
// The UMD 'moment/locale/fi' registers the locale on a different moment instance under Vite
import 'moment/dist/locale/fi';
import ScrollHandler from './components/shared/ScrollHandler';
import { ProjectBasics } from './components/Project/ProjectBasics';
import { notifyError } from './reducers/notificationSlice';
import ConfirmDialog from './components/shared/ConfirmDialog';
import ReportsView from './views/ReportsView';
import AdminView from './views/AdminView/AdminView';
import AdminHashtags from './components/Admin/AdminHashtags';
import AdminMenus from './components/Admin/AdminMenus';
import AdminFunctions from './components/Admin/AdminFunctions';
import { selectUser } from './reducers/authSlice';
import useUpdateEvents from './hooks/useUpdateEvents';
import { selectStartYear, setIsPlanningLoading } from './reducers/planningSlice';
import AccessDeniedView from './views/AccessDeniedView';
import { isUserOnlyViewer } from './utils/userRoleHelpers';
import MaintenanceView from './views/Maintenance';
import { AppDispatch } from './store';
import AdminForcedToFrame from './components/Admin/AdminForcedToFrame/AdminForcedToFrame';
import AdminPersonalDataRetention from './components/Admin/AdminPersonalDataRetention';
import ProjectTalpa from './components/Project/ProjectTalpa/ProjectTalpa';
import ConstructionHandoverContainer from './components/Project/ConstructionHandover/ConstructionHandoverContainer';
import MyWorkloadBaseView from './views/MyWorkloadView/MyWorkloadBaseView';
import ProjectProgramme from './components/Project/ProjectProgramme/ProjectProgramme';
import { MAINTENANCE_MODE } from './config/env';
import { useGetTranslationOverridesQuery } from './api/translationOverrideApi';
import { applyTranslationOverrides } from './utils/translationOverrides';
import type { Language } from './i18n/language';
import { selectLists } from './reducers/listsSlice';
import { useTranslation } from 'react-i18next';

const LOADING_APP_ID = 'loading-app-data';

moment.locale('fi');

export const loadPlanningData = async (dispatch: AppDispatch, year: number) => {
  dispatch(setIsPlanningLoading(true));
  dispatch(setLoading({ text: 'Loading app data', id: 'planning' }));
  try {
    const planningGroups = await dispatch(
      groupApi.endpoints.getPlanningGroups.initiate(year, FRESH_FETCH),
    );
    if (planningGroups.isSuccess) {
      dispatch(setPlanningGroups(planningGroups.data));
    }
    const planningClasses = await dispatch(
      classApi.endpoints.getPlanningClasses.initiate(year, FRESH_FETCH),
    );
    if (planningClasses.isSuccess) {
      dispatch(setPlanningClasses(planningClasses.data));
    }
    const planningLocations = await dispatch(
      locationApi.endpoints.getPlanningLocations.initiate(year, FRESH_FETCH),
    );
    if (planningLocations.isSuccess) {
      dispatch(setPlanningLocations(planningLocations.data));
    }
  } catch (e) {
    console.log('Error loading planning data: ', e);
    dispatch(notifyError({ message: 'appDataError', type: 'notification', title: '500' }));
  } finally {
    dispatch(setIsPlanningLoading(false));
    dispatch(clearLoading('planning'));
  }
};

export const loadCoordinationData = async (dispatch: AppDispatch, year: number) => {
  dispatch(setIsPlanningLoading(true));
  dispatch(setLoading({ text: 'Loading app data', id: 'coordination' }));
  try {
    const coordinationGroups = await dispatch(
      groupApi.endpoints.getCoordinationGroups.initiate(
        { forcedToFrame: false, year },
        FRESH_FETCH,
      ),
    );
    if (coordinationGroups.isSuccess) {
      dispatch(setCoordinationGroups(coordinationGroups.data));
    }
    const coordinationClasses = await dispatch(
      classApi.endpoints.getCoordinationClasses.initiate(
        { forcedToFrame: false, year },
        FRESH_FETCH,
      ),
    );
    if (coordinationClasses.isSuccess) {
      dispatch(setCoordinationClasses(coordinationClasses.data));
    }
    const coordinationLocations = await dispatch(
      locationApi.endpoints.getCoordinationLocations.initiate(
        { forcedToFrame: false, year },
        FRESH_FETCH,
      ),
    );
    if (coordinationLocations.isSuccess) {
      dispatch(setCoordinationLocations(coordinationLocations.data));
    }
    const forcedToFrameGroups = await dispatch(
      groupApi.endpoints.getCoordinationGroups.initiate({ forcedToFrame: true, year }, FRESH_FETCH),
    );
    if (forcedToFrameGroups.isSuccess) {
      dispatch(setForcedToFrameGroups(forcedToFrameGroups.data));
    }
    const forcedToFrameClasses = await dispatch(
      classApi.endpoints.getCoordinationClasses.initiate(
        { forcedToFrame: true, year },
        FRESH_FETCH,
      ),
    );
    if (forcedToFrameClasses.isSuccess) {
      dispatch(setForcedToFrameClasses(forcedToFrameClasses.data));
    }
    const forcedToFrameLocations = await dispatch(
      locationApi.endpoints.getCoordinationLocations.initiate(
        { forcedToFrame: true, year },
        FRESH_FETCH,
      ),
    );
    if (forcedToFrameLocations.isSuccess) {
      dispatch(setForcedToFrameLocations(forcedToFrameLocations.data));
    }
  } catch (e) {
    console.log('Error loading coordination data: ', e);
    dispatch(notifyError({ message: 'appDataError', type: 'notification', title: '500' }));
  } finally {
    dispatch(setIsPlanningLoading(false));
    dispatch(clearLoading('coordination'));
  }
};

const App: FC = () => {
  const dispatch = useAppDispatch();
  const [appDataReady, setAppDataReady] = useState(false);
  const user = useAppSelector(selectUser);
  const lists = useAppSelector(selectLists);
  const { i18n } = useTranslation();
  const translationLanguage = (i18n.resolvedLanguage ?? 'fi') as Language;
  const { data: translationOverrides } = useGetTranslationOverridesQuery(translationLanguage, {
    skip: !user,
  });
  // The axios interceptor cancels API requests until a user with AD groups is loaded.
  const isUserReady = !!user && user.ad_groups.length > 0;

  const startYear = useAppSelector(selectStartYear);

  const yearNow: number = new Date().getFullYear();

  useGetSapCostsQuery(yearNow, { skip: MAINTENANCE_MODE || !isUserReady });
  useGetSapCurrentYearCostsQuery(startYear, {
    skip: MAINTENANCE_MODE || !isUserReady || !startYear,
  });

  useUpdateEvents();

  useEffect(() => {
    applyTranslationOverrides(translationOverrides, lists, translationLanguage);
  }, [translationOverrides, lists, translationLanguage]);

  // Initialize states that are used everywhere in the app
  useEffect(() => {
    const initializeStates = async () => {
      // When maintenance mode is on, don't fetch data
      if (MAINTENANCE_MODE) {
        setAppDataReady(true);
        return;
      }

      if (!isUserReady) {
        setAppDataReady(false);
        return;
      }

      dispatch(setLoading({ text: 'Loading app data', id: LOADING_APP_ID }));
      try {
        setAppDataReady(false);
        await dispatch(getListsThunk());
      } catch (e) {
        console.log('Error getting app data: ', e);
        dispatch(notifyError({ message: 'appDataError', type: 'notification', title: '500' }));
      } finally {
        dispatch(clearLoading(LOADING_APP_ID));
        setAppDataReady(true);
      }
    };
    initializeStates().catch(Promise.reject);
  }, [dispatch, user, isUserReady]);

  // Changing the startYear in the planning view will trigger a re-fetch of all the planning data
  useEffect(() => {
    // Don't fetch data if maintenance mode is on
    if (MAINTENANCE_MODE || !isUserReady) {
      return;
    }

    if (startYear) {
      loadPlanningData(dispatch, startYear);
      // viewers can access only planning view & planning data, so coordination data is not fetched if user has viewer role only
      if (!isUserOnlyViewer(user)) {
        loadCoordinationData(dispatch, startYear);
      }
    }
  }, [user, isUserReady, startYear, dispatch]);

  return (
    <div>
      <Search />
      <Notification />
      <TopBar />
      <div className="app-content">
        <SideBar />
        <div className="app-container">
          <Loader />
          <Routes>
            {appDataReady && (
              <>
                <Route path="/project/:projectId?" element={<ProjectView />}>
                  <Route path="basics" element={<ProjectBasics />} />
                  <Route path="new" element={<ProjectBasics />} />
                  <Route path="notes" element={<ProjectNotes />} />
                  <Route path="talpa" element={<ProjectTalpa />} />
                  <Route path="construction-handover" element={<ConstructionHandoverContainer />} />
                  <Route path="project-programme" element={<ProjectProgramme />} />
                </Route>
                <Route path="/planning" element={<PlanningView />} />
                <Route path="/coordination" element={<PlanningView />} />
                <Route path="/search-results" element={<SearchResultsView />} />
                <Route path="/reports" element={<ReportsView />} />
                <Route path="/admin" element={<AdminView />}>
                  <Route path="functions" element={<AdminFunctions />} />
                  <Route path="hashtags" element={<AdminHashtags />} />
                  <Route path="menus" element={<AdminMenus />} />
                  <Route path="forcedtoframestate" element={<AdminForcedToFrame />} />
                  <Route path="personaldataretention" element={<AdminPersonalDataRetention />} />
                </Route>
                <Route path="/my-workload" element={<MyWorkloadBaseView />} />
                <Route path="*" element={<ErrorView />} />
              </>
            )}
            {/* Routes that must render before (or without) an authorized user */}
            <Route path="/access-denied" element={<AccessDeniedView />} />
            <Route path="/auth/helsinki/return" element={<></>}></Route>
            <Route path="/maintenance" element={<MaintenanceView />} />
            <Route path="/" element={<></>}></Route>
          </Routes>
        </div>
      </div>
      {/* Display the custom context menu if the custom 'showContextMenu'-event is triggered */}
      <CustomContextMenu />
      {/* Handling scrolling to last position or to the top of the page if the user enters the project form */}
      <ScrollHandler />
      {/* Listens to ConfirmDialogContext and renders if isOpen is true */}
      <ConfirmDialog />
      {/* Handles authentication related stuff */}
      <AuthGuard />
    </div>
  );
};

export default App;
