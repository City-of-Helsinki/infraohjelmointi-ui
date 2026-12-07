import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IPlanningData, Reports, ReportType } from '@/interfaces/reportInterfaces';
import {
  IClassHierarchy,
  ICoordinatorClassHierarchy,
  separateClassesIntoHierarchy,
} from '@/reducers/classSlice';
import DownloadPdfButton from './DownloadPdfButton';
import DownloadCsvButton from './DownloadCsvButton';
import './styles.css';
import './pdfFonts';
import { separateLocationsIntoHierarchy } from '@/reducers/locationSlice';
import { IPlanningRowSelections } from '@/interfaces/planningInterfaces';
import { classApi } from '@/api/classApi';
import { useAppDispatch } from '@/hooks/common';
import { groupApi } from '@/api/groupApi';
import { locationApi } from '@/api/locationApi';
import { getProjectsWithParams } from '@/services/projectServices';
import { buildPlanningTableRows } from '@/hooks/usePlanningRows';
import { listsApi } from '@/api/listsApi';
import { FRESH_FETCH } from '@/api/infraohjelmointiApi';
import { IListItem } from '@/interfaces/common';
import { Option, Tooltip } from 'hds-react';
import ReportYearSelect from './ReportYearSelect/ReportYearSelect';

interface IReportRowProps {
  type: ReportType;
}

const ReportRow: FC<IReportRowProps> = ({ type }) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const isStrategyReport = type === Reports.Strategy;
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear + 1);

  const handleYearChange = (_: Option[], clickedOption: Option) => {
    setSelectedYear(parseInt(clickedOption.value, 10));
  };

  const getForcedToFrameData = async (year: number, forcedToFrame: boolean) => {
    const fetchPaginatedProjects = async (
      nextPath: string | null | undefined,
      resultArray: typeof res.results,
    ): Promise<typeof res.results> => {
      if (nextPath == null) {
        return resultArray;
      }

      const nextResults = await getProjectsWithParams({ fullPath: nextPath });
      return fetchPaginatedProjects(nextResults.next, resultArray.concat(nextResults.results));
    };

    // projects
    const res = await getProjectsWithParams(
      {
        params: 'limit=1000',
        direct: false,
        programmed: false,
        forcedToFrame: forcedToFrame,
        year: year,
      },
      true,
    );
    const resultArray = await fetchPaginatedProjects(res.next, res.results);
    const projects = resultArray.filter((p) => {
      const phaseValue = p.phase?.value;
      return phaseValue !== 'proposal' && phaseValue !== 'design';
    });

    /* needed for the operational environment analysis report. The budgets of the projects that are in the warranty phase
       need to be added to the sums there separately and because of that we check here which projects are in this phase
       and do the calculations then in the reportsHelper.tsx */
    const projectsInWarrantyPhase = res.results.filter((p) => p.phase?.value === 'warrantyPeriod');

    // classes
    const classRes = await dispatch(
      classApi.endpoints.getCoordinationClasses.initiate({ forcedToFrame, year }, FRESH_FETCH),
    ).unwrap();
    const classHierarchy = separateClassesIntoHierarchy(
      classRes,
      true,
    ) as ICoordinatorClassHierarchy;

    // districts
    const locationRes = await dispatch(
      locationApi.endpoints.getCoordinationLocations.initiate({ forcedToFrame, year }, FRESH_FETCH),
    ).unwrap();
    const forcedToFrameDistricts = separateLocationsIntoHierarchy(locationRes, true);

    // groups
    const groupRes = await dispatch(
      groupApi.endpoints.getCoordinationGroups.initiate({ forcedToFrame, year }, FRESH_FETCH),
    ).unwrap();

    // selections
    const initialSelections: IPlanningRowSelections = {
      selectedMasterClass: null,
      selectedClass: null,
      selectedSubClass: null,
      selectedDistrict: null,
      selectedCollectiveSubLevel: null,
      selectedSubLevelDistrict: null,
      selectedOtherClassification: null,
    };

    return {
      res,
      projects,
      projectsInWarrantyPhase,
      classHierarchy,
      forcedToFrameDistricts,
      groupRes,
      initialSelections,
    };
  };

  const getCategories = async (): Promise<IListItem[]> => {
    const categories = await dispatch(
      listsApi.endpoints.getProjectCategories.initiate(undefined, FRESH_FETCH),
    ).unwrap();
    return categories;
  };

  const getPlanningData = async (year: number) => {
    // projects
    const res = await getProjectsWithParams({
      direct: false,
      programmed: false,
      forcedToFrame: false,
      year: year,
    });
    const projects = res.results.filter((p) => {
      const phaseValue = p.phase?.value;
      return phaseValue !== 'proposal' && phaseValue !== 'design';
    });

    // classes
    const classRes = await dispatch(
      classApi.endpoints.getPlanningClasses.initiate(year, FRESH_FETCH),
    ).unwrap();
    const classHierarchy = separateClassesIntoHierarchy(classRes, false) as IClassHierarchy;

    // districts
    const locationRes = await dispatch(
      locationApi.endpoints.getPlanningLocations.initiate(year, FRESH_FETCH),
    ).unwrap();
    const planningDistricts = separateLocationsIntoHierarchy(locationRes, false);

    // groups
    const groupRes = await dispatch(
      groupApi.endpoints.getPlanningGroups.initiate(year, FRESH_FETCH),
    ).unwrap();

    // selections
    const initialSelections: IPlanningRowSelections = {
      selectedMasterClass: null,
      selectedClass: null,
      selectedSubClass: null,
      selectedDistrict: null,
      selectedCollectiveSubLevel: null,
      selectedSubLevelDistrict: null,
      selectedOtherClassification: null,
    };
    return { res, projects, classHierarchy, planningDistricts, groupRes, initialSelections };
  };

  const getPlanningRows = (res: IPlanningData) => {
    const planningRows = buildPlanningTableRows(
      {
        masterClasses: res.classHierarchy.masterClasses,
        classes: res.classHierarchy.classes,
        subClasses: res.classHierarchy.subClasses,
        collectiveSubLevels: [],
        districts: res.planningDistricts.districts,
        otherClassifications: res.classHierarchy.otherClassifications,
        otherClassificationSubLevels: [],
        divisions: res.planningDistricts.divisions ?? [],
        groups: res.groupRes,
      },
      res.projects,
      res.initialSelections,
      res.planningDistricts.subDivisions,
    );
    return planningRows;
  };

  return (
    <div className="report-row-container" data-testid={`report-row-${type}`}>
      {/* report title */}
      <div className="report-title-container">
        <h3 className="report-title" data-testid={`report-title-${type}`}>
          {t(`report.${type}.rowTitle`)}
        </h3>
        <Tooltip buttonLabel={t(`report.tooltipButtonAriaLabel`)}>
          {t(`report.${type}.tooltip`)}
        </Tooltip>
      </div>
      {(type === 'constructionProgram' || type === 'constructionProgramForcedToFrame') && (
        <p>{t(`report.warrantyPeriodPhaseNotIncluded`)}</p>
      )}
      {/* year selection dropdown for Strategy report */}
      {isStrategyReport && (
        <ReportYearSelect
          className="report-year-select"
          value={selectedYear.toString()}
          onChange={handleYearChange}
        />
      )}
      {/* download pdf button */}
      <DownloadPdfButton
        type={type}
        getForcedToFrameData={getForcedToFrameData}
        getPlanningData={getPlanningData}
        getPlanningRows={getPlanningRows}
        getCategories={getCategories}
        year={isStrategyReport ? selectedYear : undefined}
      />
      {/* download csv button */}
      <DownloadCsvButton
        type={type}
        getForcedToFrameData={getForcedToFrameData}
        getPlanningData={getPlanningData}
        getPlanningRows={getPlanningRows}
        getCategories={getCategories}
        year={isStrategyReport ? selectedYear : undefined}
      />
    </div>
  );
};

export default ReportRow;
