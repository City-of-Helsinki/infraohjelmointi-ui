import { IProject, IProjectFinances } from '@/interfaces/projectInterfaces';
import {
  IBudgetBookSummaryCsvRow,
  IBudgetBookSummaryTableRow,
  IConstructionProgramCsvRow,
  IConstructionProgramTableRow,
  IStrategyTableCsvRow,
  IStrategyAndForecastTableRow,
  IOperationalEnvironmentAnalysisCsvRow,
  IOperationalEnvironmentAnalysisTableRow,
  ReportTableRowType,
  ReportType,
  Reports,
  ICategoryArray,
  ITotals,
  IPlannedBudgets,
  IChild,
  IForecastTableCsvRow,
  IOperationalEnvironmentAnalysisSummaryCategoryRow,
  IOperationalEnvironmentAnalysisSummaryRow,
  IOperationalEnvironmentAnalysisSummaryCategoryRowData,
} from '@/interfaces/reportInterfaces';
import {
  convertToMillions,
  formatNumber,
  formattedNumberToNumber,
  keurToMillion,
  sumCosts,
} from './calculations';
import { TFunction, t } from 'i18next';
import { IPlanningCell, IPlanningRow, PlanningRowType } from '@/interfaces/planningInterfaces';
import { split } from 'lodash';
import { formatNumberToContainSpaces } from './common';
import { IListItem } from '@/interfaces/common';
import moment from 'moment';
import {
  buildOperationalEnvironmentAnalysisRows,
  calculateOperationalEnvironmentAnalysisCategorySums,
} from '@/components/Report/common';
import { IProjectSapCost } from '@/interfaces/sapCostsInterfaces';
import { parseCurrency } from './currencyUtils';
import { translateCategoryDescription, translateOption } from './optionTranslation';

interface IYearCheck {
  planningStart: number;
  constructionEnd: number;
  type?: ReportType;
}

interface IBudgetCheck {
  budgetProposalCurrentYearPlus0: string | undefined | null;
  budgetProposalCurrentYearPlus1: string | undefined | null;
  budgetProposalCurrentYearPlus2: string | undefined | null;
  forcedToFrameProject: IProjectFinances | undefined;
  type: ReportType;
}

/**
 * Gets the division name and removes the number infront of it.
 */
export const getDivision = (
  projectLocation?: string,
  divisions?: Array<IListItem>,
  subDivisions?: Array<IListItem>,
) => {
  const division = divisions?.filter((d) => projectLocation && d.id === projectLocation)[0];
  if (division) {
    return division.value.replace(/^\d+\.\s*/, '');
  } else {
    const subDivision = subDivisions?.filter((d) => projectLocation && d.id === projectLocation)[0];
    if (subDivision) {
      const division = divisions?.filter((d) => d.id === subDivision.parent)[0];
      return division ? division.value.replace(/^\d+\.\s*/, '') : '';
    }
  }
  return '';
};

const getYear = (dateStr: string): number => {
  const parts = dateStr.split('.');
  return parseInt(parts[2], 10);
};

const mapOperationalEnvironmentAnalysisProperties = (
  finances: IPlanningCell[],
  type: 'frameBudget' | 'plannedBudget',
) => {
  if (type === 'frameBudget') {
    return {
      costForecast: finances[0].frameBudget,
      TAE: finances[1].frameBudget,
      TSE1: finances[2].frameBudget,
      TSE2: finances[3].frameBudget,
      initial1: finances[4].frameBudget,
      initial2: finances[5].frameBudget,
      initial3: finances[6].frameBudget,
      initial4: finances[7].frameBudget,
      initial5: finances[8].frameBudget,
      initial6: finances[9].frameBudget,
      initial7: finances[10].frameBudget,
    };
  }
  return {
    plannedCostForecast: finances[0].plannedBudget,
    plannedTAE: finances[1].plannedBudget,
    plannedTSE1: finances[2].plannedBudget,
    plannedTSE2: finances[3].plannedBudget,
    plannedInitial1: finances[4].plannedBudget,
    plannedInitial2: finances[5].plannedBudget,
    plannedInitial3: finances[6].plannedBudget,
    plannedInitial4: finances[7].plannedBudget,
    plannedInitial5: finances[8].plannedBudget,
    plannedInitial6: finances[9].plannedBudget,
    plannedInitial7: finances[10].plannedBudget,
  };
};

const getPlannedBudgetsByCategories = (
  classItem: IPlanningRow,
  category: string,
  totalsParam?: ITotals,
) => {
  const initialTotals = {
    plannedCostForecast: 0,
    plannedTAE: 0,
    plannedTSE1: 0,
    plannedTSE2: 0,
    plannedInitial1: 0,
    plannedInitial2: 0,
    plannedInitial3: 0,
    plannedInitial4: 0,
    plannedInitial5: 0,
    plannedInitial6: 0,
    plannedInitial7: 0,
  };
  let totals = totalsParam || initialTotals;

  const parseBudgetValue = (value?: string | null) => {
    if (value == null) {
      return 0;
    }
    const normalized = value.replace(/\s/g, '');
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
    return 0;
  };

  classItem.projectRows.forEach((obj) => {
    if (obj.category?.value === category) {
      totals.plannedCostForecast += parseBudgetValue(obj.finances?.budgetProposalCurrentYearPlus0);
      totals.plannedTAE += parseBudgetValue(obj.finances?.budgetProposalCurrentYearPlus1);
      totals.plannedTSE1 += parseBudgetValue(obj.finances?.budgetProposalCurrentYearPlus2);
      totals.plannedTSE2 += parseBudgetValue(obj.finances?.preliminaryCurrentYearPlus3);
      totals.plannedInitial1 += parseBudgetValue(obj.finances?.preliminaryCurrentYearPlus4);
      totals.plannedInitial2 += parseBudgetValue(obj.finances?.preliminaryCurrentYearPlus5);
      totals.plannedInitial3 += parseBudgetValue(obj.finances?.preliminaryCurrentYearPlus6);
      totals.plannedInitial4 += parseBudgetValue(obj.finances?.preliminaryCurrentYearPlus7);
      totals.plannedInitial5 += parseBudgetValue(obj.finances?.preliminaryCurrentYearPlus8);
      totals.plannedInitial6 += parseBudgetValue(obj.finances?.preliminaryCurrentYearPlus9);
      totals.plannedInitial7 += parseBudgetValue(obj.finances?.preliminaryCurrentYearPlus10);
    }
  });

  if (classItem.children) {
    classItem.children.forEach((child) => {
      totals = getPlannedBudgetsByCategories(child, category, totals);
    });
  }

  return totals;
};

const getStrategyReportProjectPhasePerMonth = (
  type: ReportType,
  project: IProject,
  month: number,
  year = new Date().getFullYear(),
) => {
  const isForecastOrStrategyReport = [Reports.Strategy, Reports.ForecastReport].includes(
    type as Reports,
  );
  const monthStartDate = new Date(year, month - 1, 1);
  const monthEndDate = new Date(year, month, 0);
  const dateFormat = 'DD.MM.YYYY';

  const planningStartYear = () => {
    if (isForecastOrStrategyReport) return project.planningStartYear;
    return project.frameEstPlanningStart
      ? getYear(project.frameEstPlanningStart)
      : project.planningStartYear;
  };

  const constructionStartYear = () => {
    const estConstructionStart = project.estConstructionStart;
    const estConstructionStartYear = estConstructionStart ? getYear(estConstructionStart) : null;

    if (isForecastOrStrategyReport) return estConstructionStart ? estConstructionStartYear : null;
    return project.frameEstConstructionStart
      ? getYear(project.frameEstConstructionStart)
      : estConstructionStartYear;
  };

  const isPlanning = isForecastOrStrategyReport
    ? projectIsInPlanningPhase(
        project.estPlanningStart,
        monthStartDate,
        project.estPlanningEnd,
        monthEndDate,
        planningStartYear(),
        dateFormat,
        year,
      )
    : projectIsInPlanningPhase(
        project.frameEstPlanningStart,
        monthStartDate,
        project.frameEstPlanningEnd,
        monthEndDate,
        planningStartYear(),
        dateFormat,
      );

  const isConstruction = isForecastOrStrategyReport
    ? projectIsInConstructionOrWarrantyPhase(
        project.estConstructionStart,
        monthStartDate,
        project.estConstructionEnd,
        monthEndDate,
        project.estPlanningStart,
        planningStartYear(),
        dateFormat,
        'construction',
        year,
      )
    : projectIsInConstructionOrWarrantyPhase(
        project.frameEstConstructionStart,
        monthStartDate,
        project.frameEstConstructionEnd,
        monthEndDate,
        project.frameEstPlanningStart,
        planningStartYear(),
        dateFormat,
        'construction',
      );

  const isWarranty = isForecastOrStrategyReport
    ? projectIsInConstructionOrWarrantyPhase(
        project.estWarrantyPhaseStart,
        monthStartDate,
        project.estWarrantyPhaseEnd,
        monthEndDate,
        project.estConstructionStart,
        constructionStartYear(),
        dateFormat,
        'warranty',
        year,
      )
    : projectIsInConstructionOrWarrantyPhase(
        project.frameEstWarrantyPhaseStart,
        monthStartDate,
        project.frameEstWarrantyPhaseEnd,
        monthEndDate,
        project.frameEstConstructionStart,
        constructionStartYear(),
        dateFormat,
        'warranty',
      );

  if (isPlanning && isConstruction) {
    return 'planningAndConstruction';
  } else if (isConstruction && isWarranty) {
    return 'constructionAndWarranty';
  } else if (isPlanning) {
    return 'planning';
  } else if (isConstruction) {
    return 'construction';
  } else if (isWarranty) {
    return 'warranty';
  } else {
    return '';
  }
};

const projectIsInPlanningPhase = (
  planningStartDate: string | null,
  startDate: Date,
  planningEndDate: string | null,
  endDate: Date,
  planningStartYear: number | null,
  dateFormat: string,
  year = new Date().getFullYear() + 1,
): boolean => {
  // If projectcard has dates, we use them. Otherwise we use the years from projectcard.
  if (planningStartDate) {
    const planningStartAsDate = moment(planningStartDate, dateFormat).toDate();
    if (planningStartAsDate < startDate) {
      if (planningEndDate) {
        const planningEndAsDate = moment(planningEndDate, dateFormat).toDate();
        if (planningEndAsDate >= startDate) {
          return true;
        }
      } else {
        // project is in planning phase for 1 year by default if no specific end date is set
        const yearFromPlanningStart = new Date(
          planningStartAsDate.setFullYear(planningStartAsDate.getFullYear() + 1),
        );
        if (startDate >= yearFromPlanningStart) {
          return true;
        }
      }
    } else if (planningStartAsDate >= startDate && planningStartAsDate <= endDate) {
      return true;
    }
    // project is in planning phase for 1 year by default if no specific dates are set
  } else if (planningStartYear && planningStartYear === year) {
    return true;
  }
  return false;
};

const projectIsInConstructionOrWarrantyPhase = (
  phaseStartDate: string | null,
  monthStartDate: Date,
  phaseEndDate: string | null,
  monthEndDate: Date,
  previousPhaseStartDate: string | null,
  previousPhaseStartYear: number | null,
  dateFormat: string,
  phaseType?: string,
  year = new Date().getFullYear() + 1,
): boolean => {
  // If projectcard has dates, we use them. Otherwise we use the years from projectcard.
  if (phaseEndDate) {
    const phaseEndAsDate = moment(phaseEndDate, dateFormat).toDate();
    if (phaseEndAsDate > monthEndDate) {
      if (phaseStartDate) {
        const phaseStartAsDate = moment(phaseStartDate, dateFormat).toDate();

        if (phaseStartAsDate <= monthEndDate) {
          return true;
        }
      } else if (previousPhaseStartDate) {
        // project is in previous phase for 1 year by default if no specific dates are set
        const previousPhaseStartAsDate = moment(previousPhaseStartDate, dateFormat).toDate();
        const yearFromPreviousPhaseStart = new Date(
          previousPhaseStartAsDate.setFullYear(previousPhaseStartAsDate.getFullYear() + 1),
        );

        if (monthEndDate < yearFromPreviousPhaseStart) {
          return true;
        }
      }
    } else if (phaseEndAsDate >= monthStartDate && phaseEndAsDate <= monthEndDate) {
      return true;
    }
    // project is in previous phase for 1 year by default if no specific dates are set
  } else if (phaseType !== 'warranty' && previousPhaseStartYear && previousPhaseStartYear < year) {
    return true;
  }
  return false;
};

const isProjectInPlanningOrConstruction = (
  props: IYearCheck,
  yearsForward: number,
  selectedYear = new Date().getFullYear(),
) => {
  const year = [selectedYear + yearsForward];
  const inPlanningOrConstruction = year.some(
    (y) => y >= props.planningStart && y <= props.constructionEnd,
  );

  if (inPlanningOrConstruction) {
    return true;
  } else {
    return false;
  }
};

export const isProjectOnSchedule = (
  budgetOverrunReason: string | undefined,
  onSchedule: boolean | undefined | null,
): boolean => {
  if (
    !budgetOverrunReason ||
    [
      'earlierSchedule',
      'totalCostsClarification',
      'annualCostDistributionClarification',
      'planningCostsOrScheduleClarification',
    ].includes(budgetOverrunReason) ||
    (budgetOverrunReason === 'otherReason' && onSchedule !== false)
  ) {
    return true;
  }
  return false;
};

export const getIsProjectOnSchedule = (
  budgetOverrunReason: string | undefined,
  onSchedule: boolean | undefined | null,
): string => {
  if (isProjectOnSchedule(budgetOverrunReason, onSchedule)) {
    return t('option.true');
  }
  return t('option.false');
};

export const getIsGroupOnSchedule = (projects: IProject[]): string => {
  for (const p of projects) {
    if (!isProjectOnSchedule(p.budgetOverrunReason?.value, p.onSchedule)) {
      return t('option.false');
    }
  }
  return t('option.true');
};

const getBudgetOverrunReason = (
  budgetOverrunReason: string | undefined,
  otherReason: string | undefined,
): string => {
  if (budgetOverrunReason) {
    if (budgetOverrunReason === 'otherReason') {
      return otherReason ?? '';
    } else {
      return translateOption(t, budgetOverrunReason);
    }
  }
  return '';
};

const hasNonzeroStrategyBudget = (value: string | null | undefined): boolean => {
  const budget = parseCurrency(value);
  return budget !== null && budget !== 0;
};

const convertToStrategyAndForecastReportProjects = (
  type: ReportType,
  projects: IProject[],
  forcedToFrameProjects?: IProject[],
  year = new Date().getFullYear(),
): IStrategyAndForecastTableRow[] => {
  const filteredProjects = (): IProject[] => {
    if (type === Reports.Strategy) {
      return projects.filter(
        (p) =>
          hasNonzeroStrategyBudget(p.finances.budgetProposalCurrentYearPlus0) &&
          p.planningStartYear &&
          p.constructionEndYear &&
          isProjectInPlanningOrConstruction(
            {
              planningStart: p.planningStartYear,
              constructionEnd: p.estWarrantyPhaseEnd
                ? getYear(p.estWarrantyPhaseEnd)
                : p.constructionEndYear,
            },
            0,
            year,
          ),
      );
    }

    return projects.filter((p) => {
      const hasBudget =
        type === Reports.StrategyForcedToFrame
          ? hasNonzeroStrategyBudget(p.finances.budgetProposalCurrentYearPlus0)
          : p.finances.budgetProposalCurrentYearPlus0 !== '0.00';
      const planningStart = p.frameEstPlanningStart
        ? getYear(p.frameEstPlanningStart)
        : p.planningStartYear;
      let constructionEnd: number | null = null;
      if (p.frameEstWarrantyPhaseEnd) {
        constructionEnd = getYear(p.frameEstWarrantyPhaseEnd);
      } else if (p.frameEstConstructionEnd) {
        constructionEnd = getYear(p.frameEstConstructionEnd);
      } else {
        constructionEnd = p.constructionEndYear;
      }

      if (hasBudget && typeof planningStart === 'number' && typeof constructionEnd === 'number') {
        return isProjectInPlanningOrConstruction(
          {
            planningStart,
            constructionEnd,
          },
          type === Reports.ForecastReport ? 0 : 1,
        );
      }

      return false;
    });
  };

  return filteredProjects().map((p) => {
    const costForecast = split(p.finances.budgetProposalCurrentYearPlus0, '.')[0];
    const forcedToFrameData = forcedToFrameProjects?.filter((fp) => fp.id === p.id)[0];
    const costForcedToFrameBudget =
      split(forcedToFrameData?.finances.budgetProposalCurrentYearPlus0, '.')[0] ?? '';
    const costForecastDeviation = calculateCostForecastDeviation(
      costForcedToFrameBudget,
      costForecast,
    );

    return {
      name: p.name,
      id: p.id,
      parent: p.projectClass ?? null,
      projects: [],
      children: [],
      costPlan: '', // TA value "raamiluku". Will not be shown for projects.
      costForecast: costForecast ?? '', // TS value
      costForcedToFrameBudget: costForcedToFrameBudget, // Ennuste
      costForecastDeviation: costForecastDeviation, // Poikkeama
      projectManager: p.personPlanning?.lastName ?? t('report.strategy.projectManagerMissing'),
      budgetOverrunReason: getBudgetOverrunReason(
        p.budgetOverrunReason?.value,
        p.otherBudgetOverrunReason,
      ),
      januaryStatus: getStrategyReportProjectPhasePerMonth(type, p, 1, year),
      februaryStatus: getStrategyReportProjectPhasePerMonth(type, p, 2, year),
      marchStatus: getStrategyReportProjectPhasePerMonth(type, p, 3, year),
      aprilStatus: getStrategyReportProjectPhasePerMonth(type, p, 4, year),
      mayStatus: getStrategyReportProjectPhasePerMonth(type, p, 5, year),
      juneStatus: getStrategyReportProjectPhasePerMonth(type, p, 6, year),
      julyStatus: getStrategyReportProjectPhasePerMonth(type, p, 7, year),
      augustStatus: getStrategyReportProjectPhasePerMonth(type, p, 8, year),
      septemberStatus: getStrategyReportProjectPhasePerMonth(type, p, 9, year),
      octoberStatus: getStrategyReportProjectPhasePerMonth(type, p, 10, year),
      novemberStatus: getStrategyReportProjectPhasePerMonth(type, p, 11, year),
      decemberStatus: getStrategyReportProjectPhasePerMonth(type, p, 12, year),
      type: 'project',
    };
  });
};

const convertToConstructionReportProjects = (
  projects: IProject[],
  divisions: Array<IListItem> | undefined,
  subDivisions: Array<IListItem> | undefined,
  type: ReportType,
  forcedToFrameProjects?: Array<IProject>,
  sapCosts?: Record<string, IProjectSapCost>,
  currentYearSapValues?: Record<string, IProjectSapCost>,
): IConstructionProgramTableRow[] => {
  const filteredProjects = projects.filter(
    (p) =>
      p.planningStartYear &&
      p.constructionEndYear &&
      checkYearRange({
        planningStart: p.planningStartYear,
        constructionEnd: p.constructionEndYear,
        type: type,
      }) &&
      checkProjectHasBudgets({
        budgetProposalCurrentYearPlus0: p.finances.budgetProposalCurrentYearPlus0,
        budgetProposalCurrentYearPlus1: p.finances.budgetProposalCurrentYearPlus1,
        budgetProposalCurrentYearPlus2: p.finances.budgetProposalCurrentYearPlus2,
        forcedToFrameProject: forcedToFrameProjects?.find((fp) => fp.id === p.id)?.finances,
        type: type,
      }) &&
      parseFloat(p.costForecast) >= 1000,
  );

  return filteredProjects.map((p) => {
    const forcedToFrameData = forcedToFrameProjects?.find((fp) => fp.id === p.id);
    const costForcedToFrameBudget =
      split(forcedToFrameData?.finances.budgetProposalCurrentYearPlus0, '.')[0] ?? '';
    const costForecastDeviation = calculateCostForecastDeviation(
      costForcedToFrameBudget,
      split(p.finances.budgetProposalCurrentYearPlus0, '.')[0] ?? undefined,
    );
    const costForecastDeviationPercent = calculateCostForecastDeviationPercent(
      split(p.finances.budgetProposalCurrentYearPlus0, '.')[0] ?? undefined,
      costForcedToFrameBudget,
    );
    const currentYearSapCost = currentYearSapValues
      ? sumCosts(currentYearSapValues[p.id], 'project_task_costs', 'production_task_costs')
      : 0;
    const beforeCurrentYearSapCosts = sapCosts
      ? sumCosts(sapCosts[p.id], 'project_task_costs', 'production_task_costs') - currentYearSapCost
      : 0;

    return {
      name: p.name,
      id: p.id,
      children: [],
      projects: [],
      parent: null,
      location: getDivision(p.projectDistrict, divisions, subDivisions),
      costForecast: keurToMillion(p.costForecast),
      startAndEnd: `${p.planningStartYear}-${p.constructionEndYear}`,
      spentBudget: keurToMillion(p.spentBudget),
      budgetProposalCurrentYearPlus0:
        keurToMillion(p.finances.budgetProposalCurrentYearPlus0) ?? '',
      budgetProposalCurrentYearPlus1:
        keurToMillion(p.finances.budgetProposalCurrentYearPlus1) ?? '',
      budgetProposalCurrentYearPlus2:
        keurToMillion(p.finances.budgetProposalCurrentYearPlus2) ?? '',
      isProjectOnSchedule: getIsProjectOnSchedule(p.budgetOverrunReason?.value, p.onSchedule),
      budgetOverrunReason: getBudgetOverrunReason(
        p.budgetOverrunReason?.value,
        p.otherBudgetOverrunReason,
      ),
      costForcedToFrameBudget: keurToMillion(costForcedToFrameBudget), // Ennuste
      costForecastDeviation: keurToMillion(costForecastDeviation), // Poikkeama
      costForecastDeviationPercent: costForecastDeviationPercent + '%',
      currentYearSapCost: keurToMillion(currentYearSapCost / 1000),
      beforeCurrentYearSapCosts: keurToMillion(beforeCurrentYearSapCosts / 1000),
      type: 'project',
    };
  });
};

export const convertToGroupValues = (
  projects: IProject[],
  forcedToFramBudget: string | undefined,
  sapCosts?: Record<string, IProjectSapCost>,
  currentYearSapValues?: Record<string, IProjectSapCost>,
) => {
  let spentBudget = 0;
  let budgetProposalCurrentYearPlus0 = 0;
  let budgetProposalCurrentYearPlus1 = 0;
  let budgetProposalCurrentYearPlus2 = 0;
  let currentYearSapCost = 0;
  let beforeCurrentYearSapCosts = 0;
  let budgetOverrunReasons = '';
  const processedSapProjects = new Set<string>();

  for (const p of projects) {
    spentBudget += parseFloat(p.spentBudget);
    budgetProposalCurrentYearPlus0 += parseFloat(p.finances.budgetProposalCurrentYearPlus0 ?? '0');
    budgetProposalCurrentYearPlus1 += parseFloat(p.finances.budgetProposalCurrentYearPlus1 ?? '0');
    budgetProposalCurrentYearPlus2 += parseFloat(p.finances.budgetProposalCurrentYearPlus2 ?? '0');

    // Only calculate SAP costs once per unique sapProject
    if (p.sapProject && !processedSapProjects.has(p.sapProject)) {
      processedSapProjects.add(p.sapProject);
      const projectCurrentYearSapCost = currentYearSapValues
        ? sumCosts(currentYearSapValues[p.id], 'project_task_costs', 'production_task_costs')
        : 0;
      currentYearSapCost += projectCurrentYearSapCost;
      beforeCurrentYearSapCosts += sapCosts
        ? sumCosts(sapCosts[p.id], 'project_task_costs', 'production_task_costs') -
          projectCurrentYearSapCost
        : 0;
    }

    if (p.budgetOverrunReason) {
      const separator = budgetOverrunReasons !== '' ? '\n' : '';
      const reason = getBudgetOverrunReason(
        p.budgetOverrunReason?.value,
        p.otherBudgetOverrunReason,
      );
      budgetOverrunReasons += `${separator}${p.name}: ${reason}`;
    }
  }

  const costForecastDeviationPercent = calculateCostForecastDeviationPercent(
    budgetProposalCurrentYearPlus0.toString() ?? undefined,
    forcedToFramBudget,
  );

  return {
    spentBudget: keurToMillion(spentBudget),
    budgetProposalCurrentYearPlus0: keurToMillion(budgetProposalCurrentYearPlus0),
    budgetProposalCurrentYearPlus1: keurToMillion(budgetProposalCurrentYearPlus1),
    budgetProposalCurrentYearPlus2: keurToMillion(budgetProposalCurrentYearPlus2),
    costForecastDeviation: keurToMillion(
      calculateCostForecastDeviation(forcedToFramBudget, budgetProposalCurrentYearPlus0.toString()),
    ),
    isProjectOnSchedule: getIsGroupOnSchedule(projects),
    costForecastDeviationPercent: costForecastDeviationPercent + '%',
    currentYearSapCost: keurToMillion(currentYearSapCost / 1000),
    beforeCurrentYearSapCosts: keurToMillion(beforeCurrentYearSapCosts / 1000),
    budgetOverrunReason: budgetOverrunReasons,
  };
};

const checkYearRange = (props: IYearCheck) => {
  const currentYear = new Date().getFullYear();
  const startYear = currentYear + 1;
  const nextThreeYears = [startYear, startYear + 1, startYear + 2];
  const inPlanningOrConstruction = nextThreeYears.some(
    (year) => year >= props.planningStart && year <= props.constructionEnd,
  );
  const inPlanningOrConstructionThisYear =
    currentYear >= props.planningStart && currentYear <= props.constructionEnd;

  if (
    inPlanningOrConstruction &&
    (props.type === Reports.ConstructionProgram ||
      props.type === Reports.ConstructionProgramForcedToFrame)
  ) {
    return true;
  } else if (
    inPlanningOrConstructionThisYear &&
    props.type === Reports.ConstructionProgramForecast
  ) {
    return true;
  } else {
    return false;
  }
};

export const checkProjectHasBudgets = (projectFinances: IBudgetCheck) => {
  if (
    projectFinances.type === Reports.ConstructionProgram ||
    projectFinances.type === Reports.ConstructionProgramForcedToFrame
  ) {
    return (
      parseFloat((projectFinances.budgetProposalCurrentYearPlus0 ?? '0').replace(',', '.')) > 0 ||
      parseFloat((projectFinances.budgetProposalCurrentYearPlus1 ?? '0').replace(',', '.')) > 0 ||
      parseFloat((projectFinances.budgetProposalCurrentYearPlus2 ?? '0').replace(',', '.')) > 0
    );
  }
  return (
    parseFloat((projectFinances.budgetProposalCurrentYearPlus0 ?? '0').replace(',', '.')) > 0 ||
    parseFloat(
      (projectFinances.forcedToFrameProject?.budgetProposalCurrentYearPlus0 ?? '0').replace(
        ',',
        '.',
      ),
    )
  );
};

export const checkGroupHasBudgets = (
  group: IConstructionProgramTableRow,
  reportType: ReportType,
) => {
  if (
    reportType === Reports.ConstructionProgram ||
    reportType === Reports.ConstructionProgramForcedToFrame
  ) {
    return (
      parseFloat((group.budgetProposalCurrentYearPlus0 ?? '0').replace(',', '.')) > 0 ||
      parseFloat((group.budgetProposalCurrentYearPlus1 ?? '0').replace(',', '.')) > 0 ||
      parseFloat((group.budgetProposalCurrentYearPlus2 ?? '0').replace(',', '.')) > 0
    );
  }
  return (
    parseFloat((group.budgetProposalCurrentYearPlus0 ?? '0').replace(',', '.')) > 0 ||
    parseFloat((group.costForcedToFrameBudget ?? '0').replace(',', '.')) > 0
  );
};

export const getInvestmentPart = (forcedToFrameHierarchy: IBudgetBookSummaryTableRow[]) => {
  const initialInvestmentPart: IBudgetBookSummaryTableRow = {
    children: [],
    projects: [],
    type: 'class',
    financeProperties: {},
    name: 'Investointiosa',
    parent: null,
    id: 'investmentpart',
    objectType: '',
  };

  /* Loop through the financeProperties of each "classGrandparent" and create an object (investmentPart) that contains the summed values
    e.g. each classGrandparent has a property called budgetEstimation --> here we take the budgetEstimation of every classGrandParent and sum them
    together and the same thing is done to the other financeProperties as well */

  const investmentPart = forcedToFrameHierarchy.reduce(
    (investmentPart: IBudgetBookSummaryTableRow, row: IBudgetBookSummaryTableRow) => {
      // Go through the financeProperties (budgetEstimation, budgetEstimationSuggestion,...initial1, initial2... etc.) of classGrandParents
      for (const property in row.financeProperties) {
        if (row.financeProperties[property] !== undefined) {
          const investmentPartProperty =
            Number(investmentPart.financeProperties[property]?.replace(/\s/g, '')) || 0;
          const rowProperty = Number(row.financeProperties[property]?.replace(/\s/g, '')) || 0;
          /* The financeProperty is calculated as follows: the property of investmentPart + the property from the classGrandParent. When all
                the classGrandParents have been looped, each property in the investmentPart has the sum of the properties of the classGrandParents */
          investmentPart.financeProperties[property] = String(investmentPartProperty + rowProperty);
        }
      }
      return investmentPart;
    },
    initialInvestmentPart,
  );

  // The investmentPart should only be added to the data if it exists, otherwise it will cause duplicate investmentPart rows to the report
  if (forcedToFrameHierarchy.length) {
    // The investmentPart is added as the first object among the "classGrandParents" as it should be the first row in the report
    const dataWithInvestmentPart = forcedToFrameHierarchy.unshift(investmentPart);
    return dataWithInvestmentPart;
  }
  return [];
};

const classOrChildrenHasBudgets = (cells: IPlanningCell[]) => {
  for (let i = 0; i <= 10; i++) {
    if (cells[i].frameBudget != '0' || cells[i].isFrameBudgetOverlap) {
      return true;
    }
  }
  return false;
};

const getBudgetBookSummaryProperties = (coordinatorRows: IPlanningRow[]) => {
  const properties = [];
  /* We want to show only those lower level items that start with some number or one letter and a space after that.
    This rule is meant for the lower level items but every item in the hierarchy in forced to frame view data should match this */
  const nameCheckPattern = /^(\d+|\w)\s/;
  for (const c of coordinatorRows) {
    if (
      c.type === 'masterClass' ||
      c.type === 'class' ||
      c.type === 'subClass' ||
      c.type === 'districtPreview' ||
      c.type === 'collectiveSubLevel'
    ) {
      if (nameCheckPattern.test(c.name) && classOrChildrenHasBudgets(c.cells)) {
        const convertedClass: IBudgetBookSummaryTableRow = {
          id: c.id,
          name: formatNameBasedOnType(c),
          parent: null,
          children:
            c.children.length && c.type !== 'districtPreview' && c.type !== 'collectiveSubLevel' // children from the lower levels aren't needed
              ? getBudgetBookSummaryProperties(c.children)
              : [],
          projects: [],
          financeProperties: {
            usage: '',
            budgetEstimation: c.cells[0].frameBudget ?? '0.00',
            budgetEstimationSuggestion: c.cells[1].frameBudget ?? '0.00',
            budgetPlanSuggestion1: c.cells[2].frameBudget ?? '0.00',
            budgetPlanSuggestion2: c.cells[3].frameBudget ?? '0.00',
            initial1: c.cells[4].frameBudget ?? '0.00',
            initial2: c.cells[5].frameBudget ?? '0.00',
            initial3: c.cells[6].frameBudget ?? '0.00',
            initial4: c.cells[7].frameBudget ?? '0.00',
            initial5: c.cells[8].frameBudget ?? '0.00',
            initial6: c.cells[9].frameBudget ?? '0.00',
            initial7: c.cells[10].frameBudget ?? '0.00',
          },
          objectType: c.type,
          type: 'class' as ReportTableRowType,
        };
        properties.push(convertedClass);
      }
    }
  }
  return properties;
};

const getConstructionRowType = (type: string, name: string, reportType: string) => {
  const isConstructionProgramForecastReport = reportType === Reports.ConstructionProgramForecast;

  if (isConstructionProgramForecastReport) {
    return type;
  }

  switch (type) {
    case 'masterClass':
      return 'masterClass';
    case 'subClass':
      if (name.includes('suurpiiri') || name.includes('östersundom')) {
        return 'subClassDistrict';
      } else {
        return 'class';
      }
    case 'districtPreview':
      return 'districtPreview';
    case 'division':
      return 'division';
    case 'group':
      return 'group';
    default:
      return 'class';
  }
};

const getExtraRows = (project: IPlanningRow, categoriesFromSlice: IListItem[] | undefined) => {
  const categories: ICategoryArray[] = [];
  if (categoriesFromSlice) {
    // Map category rows
    categoriesFromSlice.forEach((key) => {
      categories.push({
        children: [],
        frameBudgets: [],
        plannedBudgets: {},
        plannedBudgetsForCategories: getPlannedBudgetsByCategories(project, key.value),
        id: `category-${key.id}-${project.id}`,
        name: translateOption(t, key.value),
        categoryValue: key.value,
        projects: [],
        type: 'category',
      });
    });
  }
  // Form initial changePressure rows
  const cpCostForecast =
    Number(project.cells[0].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[0].plannedBudget?.replace(/\s/g, ''));
  const cpTAE =
    Number(project.cells[1].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[1].plannedBudget?.replace(/\s/g, ''));
  const cpTSE1 =
    Number(project.cells[2].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[2].plannedBudget?.replace(/\s/g, ''));
  const cpTSE2 =
    Number(project.cells[3].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[3].plannedBudget?.replace(/\s/g, ''));
  const cpInitial1 =
    Number(project.cells[4].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[4].plannedBudget?.replace(/\s/g, ''));
  const cpInitial2 =
    Number(project.cells[5].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[5].plannedBudget?.replace(/\s/g, ''));
  const cpInitial3 =
    Number(project.cells[6].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[6].plannedBudget?.replace(/\s/g, ''));
  const cpInitial4 =
    Number(project.cells[7].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[7].plannedBudget?.replace(/\s/g, ''));
  const cpInitial5 =
    Number(project.cells[8].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[8].plannedBudget?.replace(/\s/g, ''));
  const cpInitial6 =
    Number(project.cells[9].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[9].plannedBudget?.replace(/\s/g, ''));
  const cpInitial7 =
    Number(project.cells[10].frameBudget?.replace(/\s/g, '')) -
    Number(project.cells[10].plannedBudget?.replace(/\s/g, ''));

  // Add TAE&TSE frame, changePressure and Category rows under the fourth level "ta" parts to the report
  const extraRows = [
    {
      children: [],
      frameBudgets: {
        costForecast: project.cells[0].frameBudget ?? 0,
        TAE: project.cells[1].frameBudget ?? 0,
        TSE1: project.cells[2].frameBudget ?? 0,
        TSE2: project.cells[3].frameBudget ?? 0,
        initial1: project.cells[4].frameBudget ?? 0,
        initial2: project.cells[5].frameBudget ?? 0,
        initial3: project.cells[6].frameBudget ?? 0,
        initial4: project.cells[7].frameBudget ?? 0,
        initial5: project.cells[8].frameBudget ?? 0,
        initial6: project.cells[9].frameBudget ?? 0,
        // The framebudget is intentionally the same as in the second to last row
        initial7: project.cells[9].frameBudget ?? 0,
      },
      plannedBudgets: {},
      id: `taeFrame-${project.id}`,
      name: t('report.operationalEnvironmentAnalysis.taeFrame'),
      projects: [],
      type: 'taeFrame',
    },
    {
      children: [],
      frameBudgets: {},
      plannedBudgets: {},
      changePressure: {
        cpCostForecast: formatNumberToContainSpaces(cpCostForecast),
        cpTAE: formatNumberToContainSpaces(cpTAE),
        cpTSE1: formatNumberToContainSpaces(cpTSE1),
        cpTSE2: formatNumberToContainSpaces(cpTSE2),
        cpInitial1: formatNumberToContainSpaces(cpInitial1),
        cpInitial2: formatNumberToContainSpaces(cpInitial2),
        cpInitial3: formatNumberToContainSpaces(cpInitial3),
        cpInitial4: formatNumberToContainSpaces(cpInitial4),
        cpInitial5: formatNumberToContainSpaces(cpInitial5),
        cpInitial6: formatNumberToContainSpaces(cpInitial6),
        cpInitial7: formatNumberToContainSpaces(cpInitial7),
      },
      id: `changePressure-${project.id}`,
      name: t('report.operationalEnvironmentAnalysis.changePressure'),
      projects: [],
      type: 'changePressure',
    },
    ...categories,
  ];

  return extraRows;
};

const getGroupStartYear = (projects: IProject[]) => {
  let earliestPlanningStartYear: number | null = null;
  const isEarlier = (p: IProject) => {
    return (
      (!earliestPlanningStartYear && p.planningStartYear) ||
      (p.planningStartYear &&
        earliestPlanningStartYear &&
        p.planningStartYear < earliestPlanningStartYear)
    );
  };
  for (const p of projects) {
    if (isEarlier(p)) {
      earliestPlanningStartYear = p.planningStartYear;
    }
  }
  return earliestPlanningStartYear;
};

const getGroupEndYear = (projects: IProject[]) => {
  let latestConstructionEndYear: number | null = null;
  const isLater = (p: IProject) => {
    return (
      (!latestConstructionEndYear && p.constructionEndYear) ||
      (p.constructionEndYear &&
        latestConstructionEndYear &&
        p.constructionEndYear > latestConstructionEndYear)
    );
  };
  for (const p of projects) {
    if (isLater(p)) {
      latestConstructionEndYear = p.constructionEndYear;
    }
  }
  return latestConstructionEndYear;
};

const getUnderMillionSummary = (rows: IConstructionProgramTableRow[]) => {
  const sumOfBudgets = {
    budgetProposalCurrentYearPlus0: 0,
    budgetProposalCurrentYearPlus1: 0,
    budgetProposalCurrentYearPlus2: 0,
  };
  for (const row of rows) {
    if (row.type === 'groupWithValues') {
      sumOfBudgets.budgetProposalCurrentYearPlus0 += parseFloat(
        (row.budgetProposalCurrentYearPlus0 ?? '0').replace(',', '.'),
      );
      sumOfBudgets.budgetProposalCurrentYearPlus1 += parseFloat(
        (row.budgetProposalCurrentYearPlus1 ?? '0').replace(',', '.'),
      );
      sumOfBudgets.budgetProposalCurrentYearPlus2 += parseFloat(
        (row.budgetProposalCurrentYearPlus2 ?? '0').replace(',', '.'),
      );
    } else {
      for (const project of row.projects) {
        sumOfBudgets.budgetProposalCurrentYearPlus0 += parseFloat(
          (project.budgetProposalCurrentYearPlus0 ?? '0').replace(',', '.'),
        );
        sumOfBudgets.budgetProposalCurrentYearPlus1 += parseFloat(
          (project.budgetProposalCurrentYearPlus1 ?? '0').replace(',', '.'),
        );
        sumOfBudgets.budgetProposalCurrentYearPlus2 += parseFloat(
          (project.budgetProposalCurrentYearPlus2 ?? '0').replace(',', '.'),
        );
      }
      sumOfBudgets.budgetProposalCurrentYearPlus0 += getUnderMillionSummary(
        row.children,
      ).budgetProposalCurrentYearPlus0;
      sumOfBudgets.budgetProposalCurrentYearPlus1 += getUnderMillionSummary(
        row.children,
      ).budgetProposalCurrentYearPlus1;
      sumOfBudgets.budgetProposalCurrentYearPlus2 += getUnderMillionSummary(
        row.children,
      ).budgetProposalCurrentYearPlus2;
    }
  }
  return sumOfBudgets;
};

/**
 * Shows current year cost estimated budget (TA, "raamiluku") on
 * Strategy report for high level classes only.
 */
export const frameBudgetHandler = (
  type: string,
  budgets: IPlanningCell[],
  path: string,
  year = new Date().getFullYear(),
) => {
  const allowedTypes = [
    'masterClass',
    'class',
    'subClass',
    'subClassDistrict',
    'districtPreview',
    'collectiveSubLevel',
  ];

  if (!allowedTypes.includes(type)) return '';

  if (type === 'collectiveSubLevel' && !path.startsWith('8 03')) return '';

  const budget = budgets.find((obj) => obj.year === year);
  return budget ? budget.displayFrameBudget : '';
};

export const calculateCostForecastDeviation = (
  plannedBudget: string | undefined,
  costForecast: string | undefined,
) => {
  const costForecastValue = costForecast ? formattedNumberToNumber(costForecast) : 0;
  const plannedBudgetValue = plannedBudget ? formattedNumberToNumber(plannedBudget) : 0;
  return formatNumber(costForecastValue - plannedBudgetValue);
};

export const calculateCostForecastDeviationPercent = (
  plannedBudget: string | undefined,
  costForecast: string | undefined,
) => {
  const costForecastValue = costForecast ? formattedNumberToNumber(costForecast) : 0;
  if (costForecastValue === 0) {
    return 100;
  }
  const plannedBudgetValue = plannedBudget ? formattedNumberToNumber(plannedBudget) : 0;
  if (plannedBudgetValue === 0) {
    return -100;
  }

  const deviation = plannedBudgetValue - costForecastValue;
  if (deviation != 0.0) {
    return Math.round((deviation / Math.abs(costForecastValue)) * 100);
  } else {
    return 0;
  }
};

/**
 * Check row has either frame budget or budget overlap, or it has planned budget
 * @param c A row object
 * @returns boolean
 */
const hasBudgetData = (c: IPlanningRow): boolean => {
  return (
    c.cells[0].displayFrameBudget != '0' ||
    c.cells[0].isFrameBudgetOverlap ||
    c.cells[0].plannedBudget != '0'
  );
};

/**
 * Format object name based the type of the row
 * @param row A row object
 * @returns string
 */
const formatNameBasedOnType = (row: IPlanningRow): string => {
  if (row.type === 'masterClass') {
    return row.name.toUpperCase();
  }
  return row.name;
};

/**
 * Check if the type is not "group" and has projects
 * @param type Type of the row
 * @param projects Array of projects
 * @returns boolean
 */
const isNotGroupOrRowHasProjects = (
  type: PlanningRowType,
  projects: IStrategyAndForecastTableRow[],
) => {
  return type !== 'group' || projects.length;
};

/**
 * Check if the value is included in the list of string values
 * @param value String that is looked for
 * @param listTypes List of strings
 * @returns boolean
 */
function isOneOfTheListItems(value: string, listTypes: string[]) {
  return listTypes.includes(value);
}

export const convertToReportRows = (
  rows: IPlanningRow[],
  reportType: ReportType | '',
  categories: IListItem[] | undefined,
  t: TFunction<'translation', undefined>,
  divisions?: Array<IListItem> | undefined,
  subDivisions?: Array<IListItem> | undefined,
  projectsInWarrantyPhase?: Array<IProject>,
  hierarchyInForcedToFrame?: IPlanningRow[],
  sapCosts?: Record<string, IProjectSapCost>,
  currentYearSapValues?: Record<string, IProjectSapCost>,
  year?: number,
):
  | IBudgetBookSummaryTableRow[]
  | IOperationalEnvironmentAnalysisTableRow[]
  | IStrategyAndForecastTableRow[] => {
  switch (reportType) {
    case Reports.BudgetBookSummary: {
      let forcedToFrameHierarchy: IBudgetBookSummaryTableRow[] = [];
      forcedToFrameHierarchy = getBudgetBookSummaryProperties(rows);
      getInvestmentPart(forcedToFrameHierarchy);
      return forcedToFrameHierarchy;
    }
    case Reports.ForecastReport: {
      const forcedToFrameHierarchy: IStrategyAndForecastTableRow[] = [];

      for (const c of rows) {
        if (hasBudgetData(c)) {
          const forcedToFrameData = hierarchyInForcedToFrame?.filter((hc) => hc.id === c.id);
          const forcedToFrameClass = forcedToFrameData ? forcedToFrameData[0] : null;
          const forcedToFrameChildren = forcedToFrameData ? forcedToFrameData[0].children : [];
          const forcedToFrameBudget = forcedToFrameClass?.cells[0].plannedBudget ?? '0';
          const frameBudget = frameBudgetHandler(c.type, c.cells, c.path);
          const rowProjects = c.projectRows.length
            ? convertToStrategyAndForecastReportProjects(
                reportType,
                c.projectRows,
                forcedToFrameClass?.projectRows,
              )
            : [];

          if (isNotGroupOrRowHasProjects(c.type, rowProjects)) {
            const rowChildren = c.children.length
              ? convertToReportRows(
                  c.children,
                  reportType,
                  categories,
                  t,
                  undefined,
                  undefined,
                  undefined,
                  forcedToFrameChildren,
                )
              : [];
            const convertedClass = {
              id: c.id,
              name: formatNameBasedOnType(c),
              parent: null,
              children: rowChildren,
              projects: rowProjects,
              costForecast: c.cells[0].plannedBudget, // Ennuste
              costForcedToFrameBudget: forcedToFrameBudget, // TS
              costForecastDeviation: calculateCostForecastDeviation(
                forcedToFrameBudget,
                c.cells[0].plannedBudget,
              ), // Poikkeama
              costPlan: frameBudget, // TA
              type: c.type as ReportTableRowType,
            };

            forcedToFrameHierarchy.push(convertedClass);
          }
        }
      }
      return forcedToFrameHierarchy;
    }
    case Reports.Strategy:
    case Reports.StrategyForcedToFrame: {
      const forcedToFrameHierarchy: IStrategyAndForecastTableRow[] = [];

      for (const c of rows) {
        const frameBudget = frameBudgetHandler(c.type, c.cells, c.path, year);
        const rowProjects = c.projectRows.length
          ? convertToStrategyAndForecastReportProjects(reportType, c.projectRows, undefined, year)
          : [];

        if (hasBudgetData(c) && isNotGroupOrRowHasProjects(c.type, rowProjects)) {
          const rowChildren = c.children.length
            ? convertToReportRows(
                c.children,
                reportType,
                categories,
                t,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                year,
              )
            : [];
          const convertedClass = {
            id: c.id,
            name: formatNameBasedOnType(c),
            parent: null,
            children: rowChildren,
            projects: rowProjects,
            costForecast: c.cells[0].plannedBudget,
            costPlan: frameBudget,
            type: c.type as ReportTableRowType,
          };

          forcedToFrameHierarchy.push(convertedClass);
        }
      }
      return forcedToFrameHierarchy;
    }
    case Reports.OperationalEnvironmentAnalysis:
    case Reports.OperationalEnvironmentAnalysisForcedToFrame: {
      const forcedToFrameHierarchy = [];

      const sumBudgets = (number1?: string, number2?: string | null): string => {
        const formattedNumber1 = Number(number1?.replace(/\s/g, '') ?? '0');
        const formattedNumber2 = Number(number2?.replace(/\s/g, '') ?? '0');
        const sum = formattedNumber1 + formattedNumber2;
        return formatNumberToContainSpaces(sum);
      };

      for (const c of rows) {
        const convertedClass = {
          id: c.id,
          name: formatNameBasedOnType(c),
          parent: null,
          children: c.children.length
            ? convertToReportRows(
                c.children,
                reportType,
                categories,
                t,
                undefined,
                undefined,
                projectsInWarrantyPhase,
              )
            : [],
          projects: [],
          frameBudgets: mapOperationalEnvironmentAnalysisProperties(c.cells, 'frameBudget'),
          plannedBudgets: mapOperationalEnvironmentAnalysisProperties(c.cells, 'plannedBudget'),
          costForecast: c.cells[0].plannedBudget,
          cells: c.cells,
          type: 'class' as ReportTableRowType,
        };
        /* Because the projects in the warranty phase are not calculated to the sums in the views of the tool we need to add them manually.
           There is more logic related to this further in this file where addProjectBudgetToSpecifiedLevel function is used */
        const foundProjects = projectsInWarrantyPhase?.filter(
          (p) => p.projectClass == convertedClass.id,
        );
        foundProjects?.forEach((p) => {
          // If there were projects in the warranty phase, we add those budgets to the subClass level here e.g. 8 01 03 01 etc.
          convertedClass.plannedBudgets.plannedCostForecast = sumBudgets(
            convertedClass.plannedBudgets.plannedCostForecast,
            p.finances.budgetProposalCurrentYearPlus0,
          );
          convertedClass.plannedBudgets.plannedTAE = sumBudgets(
            convertedClass.plannedBudgets.plannedTAE,
            p.finances.budgetProposalCurrentYearPlus1,
          );
          convertedClass.plannedBudgets.plannedTSE1 = sumBudgets(
            convertedClass.plannedBudgets.plannedTSE1,
            p.finances.budgetProposalCurrentYearPlus2,
          );
          convertedClass.plannedBudgets.plannedTSE2 = sumBudgets(
            convertedClass.plannedBudgets.plannedTSE2,
            p.finances.preliminaryCurrentYearPlus3,
          );
          convertedClass.plannedBudgets.plannedInitial1 = sumBudgets(
            convertedClass.plannedBudgets.plannedInitial1,
            p.finances.preliminaryCurrentYearPlus4,
          );
          convertedClass.plannedBudgets.plannedInitial2 = sumBudgets(
            convertedClass.plannedBudgets.plannedInitial2,
            p.finances.preliminaryCurrentYearPlus5,
          );
          convertedClass.plannedBudgets.plannedInitial3 = sumBudgets(
            convertedClass.plannedBudgets.plannedInitial3,
            p.finances.preliminaryCurrentYearPlus6,
          );
          convertedClass.plannedBudgets.plannedInitial4 = sumBudgets(
            convertedClass.plannedBudgets.plannedInitial4,
            p.finances.preliminaryCurrentYearPlus7,
          );
          convertedClass.plannedBudgets.plannedInitial5 = sumBudgets(
            convertedClass.plannedBudgets.plannedInitial5,
            p.finances.preliminaryCurrentYearPlus8,
          );
          convertedClass.plannedBudgets.plannedInitial6 = sumBudgets(
            convertedClass.plannedBudgets.plannedInitial6,
            p.finances.preliminaryCurrentYearPlus9,
          );
          convertedClass.plannedBudgets.plannedInitial7 = sumBudgets(
            convertedClass.plannedBudgets.plannedInitial7,
            p.finances.preliminaryCurrentYearPlus10,
          );
        });

        const plannedBudgets = Object.values(convertedClass.plannedBudgets);
        const isSomeLevelofClass = isOneOfTheListItems(c.type, [
          'masterClass',
          'class',
          'subClass',
        ]);
        /* TA parts that don't have any planned budgets shouldn't be shown on the report.
           There shouldn't either be other rows than classes from some of the levels. */
        if (isSomeLevelofClass && plannedBudgets.some((value) => value !== '0')) {
          forcedToFrameHierarchy.push(convertedClass);
          const typeIsClass = c.type === 'class';

          const noneOfTheChildrenIsSubClass =
            typeIsClass &&
            c.children.length > 0 &&
            c.children.some((child) => child.type !== 'subClass');

          const isClassWithoutChildren = c.children.length === 0 && typeIsClass;
          /*
            In general: if the class is on the fourth level, we want to add some extra rows there.
            isClassWithoutChildren: if the class is on a higher level and it doesn't contain children, it might have projects
            that aren't under any subClass so we need to take that into account as well
            noneOfTheChildrenIsSubClass: there might be classes with only a group under them
          */

          if (
            c.type === 'subClass' ||
            /^\d \d\d \d\d \d\d/.test(c.name) ||
            isClassWithoutChildren ||
            noneOfTheChildrenIsSubClass
          ) {
            const extraRows = getExtraRows(c, categories);
            extraRows.forEach((row) => forcedToFrameHierarchy.push(row));
          }
        }
      }

      const addProjectBudgetToSpecifiedLevel = (
        level: IPlannedBudgets,
        projectInWarrantyPhase: IProjectFinances,
      ) => {
        level.plannedCostForecast = sumBudgets(
          level.plannedCostForecast,
          projectInWarrantyPhase.budgetProposalCurrentYearPlus0,
        );
        level.plannedTAE = sumBudgets(
          level.plannedTAE,
          projectInWarrantyPhase.budgetProposalCurrentYearPlus1,
        );
        level.plannedTSE1 = sumBudgets(
          level.plannedTSE1,
          projectInWarrantyPhase.budgetProposalCurrentYearPlus2,
        );
        level.plannedTSE2 = sumBudgets(
          level.plannedTSE2,
          projectInWarrantyPhase.preliminaryCurrentYearPlus3,
        );
        level.plannedInitial1 = sumBudgets(
          level.plannedInitial1,
          projectInWarrantyPhase.preliminaryCurrentYearPlus4,
        );
        level.plannedInitial2 = sumBudgets(
          level.plannedInitial2,
          projectInWarrantyPhase.preliminaryCurrentYearPlus5,
        );
        level.plannedInitial3 = sumBudgets(
          level.plannedInitial3,
          projectInWarrantyPhase.preliminaryCurrentYearPlus6,
        );
        level.plannedInitial4 = sumBudgets(
          level.plannedInitial4,
          projectInWarrantyPhase.preliminaryCurrentYearPlus7,
        );
        level.plannedInitial5 = sumBudgets(
          level.plannedInitial5,
          projectInWarrantyPhase.preliminaryCurrentYearPlus8,
        );
        level.plannedInitial6 = sumBudgets(
          level.plannedInitial6,
          projectInWarrantyPhase.preliminaryCurrentYearPlus9,
        );
        level.plannedInitial7 = sumBudgets(
          level.plannedInitial7,
          projectInWarrantyPhase.preliminaryCurrentYearPlus10,
        );
      };

      // this function is called recursively --> we need to check that we have the version with main level classes e.g. 8 01 KIINTEÄ OMAISUUS etc.
      const has801 = forcedToFrameHierarchy.some((item) => item.name === '8 01 KIINTEÄ OMAISUUS');
      const has803 = forcedToFrameHierarchy.some(
        (item) => item.name === '8 03 KADUT JA LIIKENNEVÄYLÄT',
      );
      if (has801 && has803) {
        for (const mainClass of forcedToFrameHierarchy) {
          // loop through the children of each main class to check if they contain projects in the warranty phase
          for (const child of mainClass.children) {
            /* in addition to projects, children of the mainClass also include objects of categories,
              changePressure and taeFrame that need to be filtered out here to get the projects only */
            if (
              !child?.id?.includes('category') &&
              !child?.id?.includes('changePressure') &&
              !child?.id?.includes('taeFrame')
            ) {
              const foundProjectsInWarrantyPhase = projectsInWarrantyPhase?.filter(
                (p) => p.projectClass == child.id,
              );
              foundProjectsInWarrantyPhase?.forEach((p) => {
                addProjectBudgetToSpecifiedLevel(mainClass.plannedBudgets, p.finances);
              });

              // loop through also the children of children. This is the last level in which we can find matching ids
              for (const child1 of child.children) {
                const foundProjects = projectsInWarrantyPhase?.filter(
                  (p) => p.projectClass == child1.id,
                );
                const typedChild = child as IChild;
                foundProjects?.forEach((p) => {
                  addProjectBudgetToSpecifiedLevel(mainClass.plannedBudgets, p.finances);
                  addProjectBudgetToSpecifiedLevel(typedChild?.plannedBudgets, p.finances);
                });
              }
            }
          }
        }
      }
      return forcedToFrameHierarchy;
    }
    case Reports.ConstructionProgram:
    case Reports.ConstructionProgramForcedToFrame:
    case Reports.ConstructionProgramForecast: {
      const planningHierarchy = [];
      const pathsWithOnlySummaryRow = [
        '8 01 Kiinteä omaisuus/Kiinteistöjen ostot ja lunastukset sekä kaavoitus- ja täydennysrakennuskorvaukset',
        '8 10 Suuret liikennehankkeet/Kruunusillat',
        '8 10 Suuret liikennehankkeet/Sörnäistentunneli',
        '8 10 Suuret liikennehankkeet/Länsi-Helsingin raitiotiet',
        '8 10 Suuret liikennehankkeet/Kalasatama-Pasila',
        '8 10 Suuret liikennehankkeet/Länsiratikat',
        '8 10 Suuret liikennehankkeet, Kylkn käytettäväksi/8 10 01 Kruunusillat',
        '8 10 Suuret liikennehankkeet, Kylkn käytettäväksi/8 10 02 Kalasatama-Pasila',
        '8 10 Suuret liikennehankkeet, Kylkn käytettäväksi/8 10 03 Sörnäistentunneli',
        '8 10 Suuret liikennehankkeet, Kylkn käytettäväksi/8 10 04 Länsi-Helsingin raitiotiet',
        '8 10 Suuret liikennehankkeet, Kylkn käytettäväksi/8 10 04 Länsiratikat',
      ];

      const projectsToBeShownMasterClass = (path: string | undefined | null) =>
        path &&
        (path.startsWith('8 01') ||
          path.startsWith('8 04') ||
          path.startsWith('8 08') ||
          path.startsWith(
            '8 03 Kadut ja liikenneväylät/Perusparantaminen ja liikennejärjestelyt/Siltojen peruskorjaukset',
          ));

      for (const c of rows) {
        if (c.type === 'group') {
          const startYear = getGroupStartYear(c.projectRows);
          const endYear = getGroupEndYear(c.projectRows);
          const forcedToFrameData = hierarchyInForcedToFrame?.find((hc) => hc.id === c.id);
          if (
            startYear &&
            endYear &&
            checkYearRange({
              planningStart: startYear,
              constructionEnd: endYear,
              type: reportType,
            }) &&
            ((c.costEstimateBudget &&
              parseFloat(c.costEstimateBudget.replace(/\s/g, '')) >= 1000) ||
              (forcedToFrameData?.costEstimateBudget &&
                parseFloat(forcedToFrameData.costEstimateBudget.replace(/\s/g, '')) >= 1000))
          ) {
            const forcedToFrameClass = forcedToFrameData ? forcedToFrameData : null;
            const forcedToFramBudget = forcedToFrameClass?.cells[0].plannedBudget;

            const isOnlyHeaderGroup = projectsToBeShownMasterClass(c.path);
            const convertedGroup: IConstructionProgramTableRow = {
              id: c.id,
              name: c.name,
              parent: c.path,
              children: [],
              projects: isOnlyHeaderGroup
                ? convertToConstructionReportProjects(
                    c.projectRows,
                    divisions,
                    subDivisions,
                    reportType,
                    forcedToFrameClass?.projectRows,
                    sapCosts,
                    currentYearSapValues,
                  )
                : [],
              costForecast: isOnlyHeaderGroup ? undefined : keurToMillion(c.costEstimateBudget),
              startAndEnd: isOnlyHeaderGroup ? undefined : `${startYear}-${endYear}`,
              type: isOnlyHeaderGroup ? 'group' : 'groupWithValues',
              location: c.location ? getDivision(c.location, divisions, subDivisions) : '',
              costForcedToFrameBudget: isOnlyHeaderGroup
                ? undefined
                : keurToMillion(forcedToFramBudget),
              ...(isOnlyHeaderGroup
                ? {}
                : convertToGroupValues(
                    c.projectRows,
                    forcedToFramBudget,
                    sapCosts,
                    currentYearSapValues,
                  )),
            };

            if (!isOnlyHeaderGroup && checkGroupHasBudgets(convertedGroup, reportType)) {
              planningHierarchy.push(convertedGroup);
            } else {
              for (const project of convertedGroup.projects) {
                if (
                  checkProjectHasBudgets({
                    budgetProposalCurrentYearPlus0: project.budgetProposalCurrentYearPlus0,
                    budgetProposalCurrentYearPlus1: project.budgetProposalCurrentYearPlus1,
                    budgetProposalCurrentYearPlus2: project.budgetProposalCurrentYearPlus2,
                    forcedToFrameProject: forcedToFrameClass?.projectRows.find(
                      (fp) => fp.id === project.id,
                    )?.finances,
                    type: reportType,
                  })
                ) {
                  planningHierarchy.push(convertedGroup);
                  break;
                }
              }
            }
          }
        } else {
          const forcedToFrameData = hierarchyInForcedToFrame?.find((hc) => hc.id === c.id);
          const forcedToFrameClass = forcedToFrameData ? forcedToFrameData : null;
          const forcedToFrameChildren =
            forcedToFrameData && forcedToFrameData.children ? forcedToFrameData.children : [];
          const convertedClass: IConstructionProgramTableRow = {
            id: c.id,
            name: c.name,
            parent: c.path,
            path: c.path,
            children: c.children.length
              ? convertToReportRows(
                  c.children,
                  reportType,
                  categories,
                  t,
                  divisions,
                  subDivisions,
                  undefined,
                  forcedToFrameChildren,
                  sapCosts,
                  currentYearSapValues,
                )
              : [],
            projects: c.projectRows.length
              ? convertToConstructionReportProjects(
                  c.projectRows,
                  divisions,
                  subDivisions,
                  reportType,
                  forcedToFrameClass?.projectRows,
                  sapCosts,
                  currentYearSapValues,
                )
              : [],
            type: getConstructionRowType(
              c.type,
              c.name.toLowerCase(),
              reportType,
            ) as ReportTableRowType,
          };

          planningHierarchy.push(convertedClass);

          const isNotAnEmptyClass = (rows: IConstructionProgramTableRow[]): boolean => {
            for (const row of rows) {
              if (row.costForecast || row.projects.length) {
                return true;
              } else if (row.children.length) {
                return isNotAnEmptyClass(row.children);
              }
            }
            return false;
          };

          /**
           * Determines if a summary row should be added based on specific criteria.
           *
           * A summary row is added if:
           * - It's a masterClass type thats path starts with '8 04', OR
           * - It's a class type thats path does NOT start with '8 04'
           */
          const isSummaryRow = (c: IPlanningRow): boolean => {
            return (
              (c.type === 'masterClass' && c.path.startsWith('8 04')) ||
              (c.type === 'class' && !c.path.startsWith('8 04'))
            );
          };

          if (
            isSummaryRow(c) &&
            isNotAnEmptyClass([convertedClass]) &&
            reportType !== Reports.ConstructionProgramForecast
          ) {
            const summaryOfProjectsRow: IConstructionProgramTableRow = {
              id: `${c.id}-class-summary`,
              children: [],
              projects: [],
              type: 'info',
              name: t('report.constructionProgram.classSummary'),
              parent: c.path,
              budgetProposalCurrentYearPlus0: keurToMillion(c.cells[0].displayFrameBudget),
              budgetProposalCurrentYearPlus1: keurToMillion(c.cells[1].displayFrameBudget),
              budgetProposalCurrentYearPlus2: keurToMillion(c.cells[2].displayFrameBudget),
            };
            const underMillionSummary = {
              budgetProposalCurrentYearPlus0: (
                parseFloat(summaryOfProjectsRow.budgetProposalCurrentYearPlus0 ?? '0') -
                getUnderMillionSummary([convertedClass]).budgetProposalCurrentYearPlus0
              ).toFixed(1),
              budgetProposalCurrentYearPlus1: (
                parseFloat(summaryOfProjectsRow.budgetProposalCurrentYearPlus1 ?? '0') -
                getUnderMillionSummary([convertedClass]).budgetProposalCurrentYearPlus1
              ).toFixed(1),
              budgetProposalCurrentYearPlus2: (
                parseFloat(summaryOfProjectsRow.budgetProposalCurrentYearPlus2 ?? '0') -
                getUnderMillionSummary([convertedClass]).budgetProposalCurrentYearPlus2
              ).toFixed(1),
            };
            const underMillionSummaryRow: IConstructionProgramTableRow = {
              id: `${c.id}-under-million-summary`,
              children: [],
              projects: [],
              type: 'info',
              name: t('report.constructionProgram.underMillionSummary'),
              parent: c.path,
              budgetProposalCurrentYearPlus0: underMillionSummary.budgetProposalCurrentYearPlus0
                .toString()
                .replace('.', ','),
              budgetProposalCurrentYearPlus1: underMillionSummary.budgetProposalCurrentYearPlus1
                .toString()
                .replace('.', ','),
              budgetProposalCurrentYearPlus2: underMillionSummary.budgetProposalCurrentYearPlus2
                .toString()
                .replace('.', ','),
            };
            const emptyRow: IConstructionProgramTableRow = {
              children: [],
              projects: [],
              type: 'empty',
              name: '',
              parent: undefined,
              id: `${c.id}-empty-row`,
            };
            if (!pathsWithOnlySummaryRow.includes(c.path)) {
              planningHierarchy.push(underMillionSummaryRow);
            }
            planningHierarchy.push(summaryOfProjectsRow);
            planningHierarchy.push(emptyRow);
          }
        }
      }
      return planningHierarchy;
    }
    default:
      return [];
  }
};

// For CSV reports -->
const budgetBookSummaryCsvRows: IBudgetBookSummaryCsvRow[] = [];

const processBudgetBookSummaryTableRows = (tableRows: IBudgetBookSummaryTableRow[]) => {
  tableRows.forEach((tableRow) => {
    if (!budgetBookSummaryCsvRows.some((row) => row.id === tableRow.id)) {
      budgetBookSummaryCsvRows.push({
        id: tableRow?.id ?? 'id',
        name: tableRow?.name,
        type: tableRow?.type,
        usage: '',
        budgetEstimation: convertToMillions(tableRow?.financeProperties.budgetEstimation),
        budgetEstimationSuggestion: convertToMillions(
          tableRow?.financeProperties.budgetEstimationSuggestion,
        ),
        budgetPlanSuggestion1: convertToMillions(tableRow?.financeProperties.budgetPlanSuggestion1),
        budgetPlanSuggestion2: convertToMillions(tableRow?.financeProperties.budgetPlanSuggestion2),
        initial1: convertToMillions(tableRow?.financeProperties.initial1),
        initial2: convertToMillions(tableRow?.financeProperties.initial2),
        initial3: convertToMillions(tableRow?.financeProperties.initial3),
        initial4: convertToMillions(tableRow?.financeProperties.initial4),
        initial5: convertToMillions(tableRow?.financeProperties.initial5),
        initial6: convertToMillions(tableRow?.financeProperties.initial6),
        initial7: convertToMillions(tableRow?.financeProperties.initial7),
        objectType: tableRow?.objectType,
      });
    }

    // Recursive calls for children and projects.
    processBudgetBookSummaryTableRows(tableRow.projects);
    processBudgetBookSummaryTableRows(tableRow.children);
  });
  return budgetBookSummaryCsvRows;
};

const strategyAndForecastRowObject = (reportName: string, row: IStrategyAndForecastTableRow) => {
  const commonObject = {
    id: row.id,
    name: row.name,
    type: row.type,
    costPlan: row.costPlan, // TA value
    costForecast: row.costForecast ?? '', // TS value
    projectManager: row.projectManager ?? '',
    budgetOverrunReason: row.budgetOverrunReason ?? '',
    januaryStatus: row.januaryStatus ?? '',
    februaryStatus: row.februaryStatus ?? '',
    marchStatus: row.marchStatus ?? '',
    aprilStatus: row.aprilStatus ?? '',
    mayStatus: row.mayStatus ?? '',
    juneStatus: row.juneStatus ?? '',
    julyStatus: row.julyStatus ?? '',
    augustStatus: row.augustStatus ?? '',
    septemberStatus: row.septemberStatus ?? '',
    octoberStatus: row.octoberStatus ?? '',
    novemberStatus: row.novemberStatus ?? '',
    decemberStatus: row.decemberStatus ?? '',
  };

  switch (reportName) {
    case 'strategy': {
      return commonObject;
    }
    case 'forecast': {
      return {
        ...commonObject,
        costForcedToFrameBudget: row.costForcedToFrameBudget ?? '', // Ennuste
        costForecastDeviation: row.costForecastDeviation ?? '', // Poikkeama
      };
    }
    default: {
      return {};
    }
  }
};

const strategyCsvRows: IStrategyTableCsvRow[] = [];
const forecastCsvRows: IForecastTableCsvRow[] = [];

const processStrategyTableRows = (tableRows: IStrategyAndForecastTableRow[]) => {
  tableRows.forEach((tableRow) => {
    if (!strategyCsvRows.some((row) => row.id === tableRow.id)) {
      const rowObject = strategyAndForecastRowObject('strategy', tableRow);
      strategyCsvRows.push(rowObject);
    }
    processStrategyTableRows(tableRow.projects);
    processStrategyTableRows(tableRow.children);
  });
  return strategyCsvRows;
};

const processForecastTableRows = (tableRows: IStrategyAndForecastTableRow[]) => {
  tableRows.forEach((tableRow) => {
    if (!forecastCsvRows.some((row) => row.id === tableRow.id)) {
      const rowObject = strategyAndForecastRowObject('forecast', tableRow);
      forecastCsvRows.push(rowObject);
    }
    processForecastTableRows(tableRow.projects);
    processForecastTableRows(tableRow.children);
  });
  return forecastCsvRows;
};

const getOperationalEnvironmentAnalysisData = (
  tableRow: IOperationalEnvironmentAnalysisTableRow,
) => {
  switch (tableRow.type) {
    case 'class':
      return {
        costForecast: tableRow.plannedBudgets?.plannedCostForecast ?? '0',
        TAE: tableRow.plannedBudgets?.plannedTAE ?? '0',
        TSE1: tableRow.plannedBudgets?.plannedTSE1 ?? '0',
        TSE2: tableRow.plannedBudgets?.plannedTSE2 ?? '0',
        initial1: tableRow.plannedBudgets?.plannedInitial1 ?? '0',
        initial2: tableRow.plannedBudgets?.plannedInitial2 ?? '0',
        initial3: tableRow.plannedBudgets?.plannedInitial3 ?? '0',
        initial4: tableRow.plannedBudgets?.plannedInitial4 ?? '0',
        initial5: tableRow.plannedBudgets?.plannedInitial5 ?? '0',
        initial6: tableRow.plannedBudgets?.plannedInitial6 ?? '0',
        initial7: tableRow.plannedBudgets?.plannedInitial7 ?? '0',
      };
    case 'category':
      return {
        costForecast: tableRow.plannedBudgetsForCategories?.plannedCostForecast ?? '0',
        TAE: tableRow.plannedBudgetsForCategories?.plannedTAE ?? '0',
        TSE1: tableRow.plannedBudgetsForCategories?.plannedTSE1 ?? '0',
        TSE2: tableRow.plannedBudgetsForCategories?.plannedTSE2 ?? '0',
        initial1: tableRow.plannedBudgetsForCategories?.plannedInitial1 ?? '0',
        initial2: tableRow.plannedBudgetsForCategories?.plannedInitial2 ?? '0',
        initial3: tableRow.plannedBudgetsForCategories?.plannedInitial3 ?? '0',
        initial4: tableRow.plannedBudgetsForCategories?.plannedInitial4 ?? '0',
        initial5: tableRow.plannedBudgetsForCategories?.plannedInitial5 ?? '0',
        initial6: tableRow.plannedBudgetsForCategories?.plannedInitial6 ?? '0',
        initial7: tableRow.plannedBudgetsForCategories?.plannedInitial7 ?? '0',
      };
    case 'changePressure':
      return {
        costForecast: tableRow.changePressure?.cpCostForecast ?? '0',
        TAE: tableRow.changePressure?.cpTAE ?? '0',
        TSE1: tableRow.changePressure?.cpTSE1 ?? '0',
        TSE2: tableRow.changePressure?.cpTSE2 ?? '0',
        initial1: tableRow.changePressure?.cpInitial1 ?? '0',
        initial2: tableRow.changePressure?.cpInitial2 ?? '0',
        initial3: tableRow.changePressure?.cpInitial3 ?? '0',
        initial4: tableRow.changePressure?.cpInitial4 ?? '0',
        initial5: tableRow.changePressure?.cpInitial5 ?? '0',
        initial6: tableRow.changePressure?.cpInitial6 ?? '0',
        initial7: tableRow.changePressure?.cpInitial7 ?? '0',
      };
    case 'taeFrame':
      return {
        costForecast: tableRow.frameBudgets?.costForecast ?? '0',
        TAE: tableRow.frameBudgets?.TAE ?? '0',
        TSE1: tableRow.frameBudgets?.TSE1 ?? '0',
        TSE2: tableRow.frameBudgets?.TSE2 ?? '0',
        initial1: tableRow.frameBudgets?.initial1 ?? '0',
        initial2: tableRow.frameBudgets?.initial2 ?? '0',
        initial3: tableRow.frameBudgets?.initial3 ?? '0',
        initial4: tableRow.frameBudgets?.initial4 ?? '0',
        initial5: tableRow.frameBudgets?.initial5 ?? '0',
        initial6: tableRow.frameBudgets?.initial6 ?? '0',
        initial7: tableRow.frameBudgets?.initial7 ?? '0',
      };
  }
};

const getOperationalEnvironmentAnalysisSummaryData = (
  tableRows: IOperationalEnvironmentAnalysisTableRow[],
) => {
  const categories: IOperationalEnvironmentAnalysisSummaryCategoryRow[] = [];

  tableRows.forEach((row) => {
    if (row.type === 'class') {
      const data = getOperationalEnvironmentAnalysisSummaryData(row.children);
      categories.push(...data);
    }
    if (row.type === 'category') {
      categories.push({
        id: row.id,
        name: row.name,
        categoryValue: row.categoryValue,
        type: row.type,
        data: {
          costForecast: row.plannedBudgetsForCategories?.plannedCostForecast ?? 0,
          TAE: row.plannedBudgetsForCategories?.plannedTAE ?? 0,
          TSE1: row.plannedBudgetsForCategories?.plannedTSE1 ?? 0,
          TSE2: row.plannedBudgetsForCategories?.plannedTSE2 ?? 0,
          initial1: row.plannedBudgetsForCategories?.plannedInitial1 ?? 0,
          initial2: row.plannedBudgetsForCategories?.plannedInitial2 ?? 0,
          initial3: row.plannedBudgetsForCategories?.plannedInitial3 ?? 0,
          initial4: row.plannedBudgetsForCategories?.plannedInitial4 ?? 0,
          initial5: row.plannedBudgetsForCategories?.plannedInitial5 ?? 0,
          initial6: row.plannedBudgetsForCategories?.plannedInitial6 ?? 0,
          initial7: row.plannedBudgetsForCategories?.plannedInitial7 ?? 0,
        },
      });
    }
  });

  return categories;
};

export const processOperationalEnvironmentAnalysisTableRows = (
  tableRows: IOperationalEnvironmentAnalysisTableRow[],
  operationalEnvironmentAnalysisCsvRows: IOperationalEnvironmentAnalysisCsvRow[],
): IOperationalEnvironmentAnalysisCsvRow[] => {
  tableRows.forEach((tableRow) => {
    const data = getOperationalEnvironmentAnalysisData(tableRow);
    if (!operationalEnvironmentAnalysisCsvRows.some((row) => row.id === tableRow.id)) {
      operationalEnvironmentAnalysisCsvRows.push({
        id: tableRow.id,
        name: tableRow.name,
        type: tableRow.type,
        ...data,
      });
    }
    // Recursive calls for children and projects. These shouldn't be done in the fourth level anymore
    if (!/^\d \d\d \d\d \d\d/.test(tableRow.name)) {
      processOperationalEnvironmentAnalysisTableRows(
        tableRow.projects,
        operationalEnvironmentAnalysisCsvRows,
      );
      processOperationalEnvironmentAnalysisTableRows(
        tableRow.children,
        operationalEnvironmentAnalysisCsvRows,
      );
    }
  });
  return operationalEnvironmentAnalysisCsvRows;
};

const constructionProgramCsvRows: IConstructionProgramCsvRow[] = [];

const isShownOnTheReport = (tableRow: IConstructionProgramTableRow): boolean => {
  return (
    (tableRow.projects.length > 0 ||
      tableRow.children.some(isShownOnTheReport) ||
      isOneOfTheListItems(tableRow.type, ['group', 'groupWithValues', 'project']) ||
      isOneOfTheListItems(tableRow.name, [
        t('report.constructionProgram.classSummary'),
        t('report.constructionProgram.underMillionSummary'),
        '8 01 Kiinteä omaisuus',
        '',
      ])) &&
    // temporary solution to remove 8 0 Kiinteä omaisuus/Esirakentaminen from the report
    // will later possibly be removed from the database, but currently
    //'8 0 Kiinteä omaisuus/Esirakentaminen' is old budget item that the tool stilll needs to show
    // but it should be hidden on the report.
    tableRow.path !== '8 01 Kiinteä omaisuus/Esirakentaminen'
  );
};

const processConstructionReportRows = (tableRows: IConstructionProgramTableRow[]) => {
  const getType = (name: string, type: string) => {
    const nameLowerCase = name.toLowerCase();
    if (nameLowerCase.includes('suurpiiri') || nameLowerCase.includes('östersundom')) {
      return type === 'districtPreview' ? 'subClassDistrict' : type;
    }
    return type;
  };

  tableRows.forEach((tableRow) => {
    if (
      tableRow.type !== 'subClassDistrict' &&
      tableRow.type !== 'division' &&
      !constructionProgramCsvRows.some((row) => row.id === tableRow.id) &&
      isShownOnTheReport(tableRow)
    ) {
      constructionProgramCsvRows.push({
        id: tableRow.id,
        name: tableRow.name,
        type: getType(tableRow.name, tableRow.type),
        location: tableRow.location,
        costForecast: tableRow.costForecast,
        startAndEnd: tableRow.startAndEnd,
        spentBudget: tableRow.beforeCurrentYearSapCosts,
        beforeCurrentYearSapCosts: tableRow.beforeCurrentYearSapCosts,
        budgetProposalCurrentYearPlus0: tableRow.budgetProposalCurrentYearPlus0,
        budgetProposalCurrentYearPlus1: tableRow.budgetProposalCurrentYearPlus1,
        budgetProposalCurrentYearPlus2: tableRow.budgetProposalCurrentYearPlus2,
      });
    }
    processConstructionReportRows(tableRow.projects);
    processConstructionReportRows(tableRow.children);
  });
  return constructionProgramCsvRows;
};

const processConstructionForecastReportRows = (tableRows: IConstructionProgramTableRow[]) => {
  const getType = (name: string, type: string) => {
    const nameLowerCase = name.toLowerCase();
    if (nameLowerCase.includes('suurpiiri') || nameLowerCase.includes('östersundom')) {
      return type === 'districtPreview' ? 'subClassDistrict' : type;
    }
    return type;
  };

  tableRows.forEach((tableRow) => {
    if (
      tableRow.type !== 'subClassDistrict' &&
      tableRow.type !== 'division' &&
      !constructionProgramCsvRows.some((row) => row.id === tableRow.id) &&
      isShownOnTheReport(tableRow)
    ) {
      constructionProgramCsvRows.push({
        id: tableRow.id,
        name: tableRow.name,
        type: getType(tableRow.name, tableRow.type),
        location: tableRow.location,
        costForecast: tableRow.costForecast,
        startAndEnd: tableRow.startAndEnd,
        spentBudget: tableRow.spentBudget,
        budgetProposalCurrentYearPlus0: tableRow.budgetProposalCurrentYearPlus0,
        isProjectOnSchedule: tableRow.isProjectOnSchedule,
        budgetOverrunReason: tableRow.budgetOverrunReason,
        costForcedToFrameBudget: tableRow.costForcedToFrameBudget,
        costForecastDeviation: tableRow.costForecastDeviation,
        costForecastDeviationPercent: tableRow.costForecastDeviationPercent,
        currentYearSapCost: tableRow.currentYearSapCost,
        beforeCurrentYearSapCosts: tableRow.beforeCurrentYearSapCosts,
      });
    }
    processConstructionForecastReportRows(tableRow.projects);
    processConstructionForecastReportRows(tableRow.children);
  });
  return constructionProgramCsvRows;
};

/**
 * Create a flattened version of report table rows, since the react-csv needs a one-dimensional array
 */
export const flattenOperationalEnvironmentAnalysisTableRows = (
  tableRows: Array<IOperationalEnvironmentAnalysisTableRow>,
): Array<IOperationalEnvironmentAnalysisCsvRow> => {
  return processOperationalEnvironmentAnalysisTableRows(tableRows, []).flat(Infinity);
};

export const flattenBudgetBookSummaryTableRows = (
  tableRows: Array<IBudgetBookSummaryTableRow>,
): Array<IBudgetBookSummaryCsvRow> => processBudgetBookSummaryTableRows(tableRows).flat(Infinity);

export const flattenStrategyTableRows = (
  tableRows: Array<IStrategyAndForecastTableRow>,
): Array<IStrategyTableCsvRow> => processStrategyTableRows(tableRows).flat(Infinity);

export const flattenForecastTableRows = (
  tableRows: Array<IStrategyAndForecastTableRow>,
): Array<IForecastTableCsvRow> => processForecastTableRows(tableRows).flat(Infinity);

export const flattenConstructionProgramTableRows = (
  tableRows: Array<IConstructionProgramTableRow>,
): Array<IConstructionProgramCsvRow> => processConstructionReportRows(tableRows).flat(Infinity);

export const flattenConstructionProgramForecastTableRows = (
  tableRows: Array<IConstructionProgramTableRow>,
): Array<IConstructionProgramCsvRow> =>
  processConstructionForecastReportRows(tableRows).flat(Infinity);

const getCoordinationViewReportColumnKeys = (year: number) => [
  `${t('report.shared.ongoingTA')} ${year}`,
  `TAE ${year + 1}`,
  `TSE ${year + 2}`,
  `TSE ${year + 3}`,
  `${t('report.shared.preliminary')} ${year + 4}`,
  `${t('report.shared.preliminary')} ${year + 5}`,
  `${t('report.shared.preliminary')} ${year + 6}`,
  `${t('report.shared.preliminary')} ${year + 7}`,
  `${t('report.shared.preliminary')} ${year + 8}`,
  `${t('report.shared.preliminary')} ${year + 9}`,
  `${t('report.shared.preliminary')} ${year + 10}`,
];

const normalizeCoordinationViewReportValue = (value?: string | null): string => {
  if (value == null || value === '') {
    return '';
  }

  const parsedValue = parseCurrency(value);

  if (parsedValue === null) {
    return String(value).replace(/\s/g, '');
  }

  if (Number.isInteger(parsedValue)) {
    return parsedValue.toString();
  }

  return Math.round(parsedValue).toString();
};

const getCoordinationViewReportRowValues = (cells: IPlanningCell[], year: number) => {
  const columns: IConstructionProgramCsvRow = {};
  const keys = getCoordinationViewReportColumnKeys(year);
  keys.forEach((key, index) => {
    columns[key] = normalizeCoordinationViewReportValue(cells[index]?.plannedBudget);
  });
  return columns;
};

const getCoordinationViewReportProjectValues = (project: IProject, year: number) => {
  const keys = getCoordinationViewReportColumnKeys(year);
  const financeValues = [
    project.finances.budgetProposalCurrentYearPlus0,
    project.finances.budgetProposalCurrentYearPlus1,
    project.finances.budgetProposalCurrentYearPlus2,
    project.finances.preliminaryCurrentYearPlus3,
    project.finances.preliminaryCurrentYearPlus4,
    project.finances.preliminaryCurrentYearPlus5,
    project.finances.preliminaryCurrentYearPlus6,
    project.finances.preliminaryCurrentYearPlus7,
    project.finances.preliminaryCurrentYearPlus8,
    project.finances.preliminaryCurrentYearPlus9,
    project.finances.preliminaryCurrentYearPlus10,
  ];

  return keys.reduce((acc, key, index) => {
    acc[key] = normalizeCoordinationViewReportValue(financeValues[index]);
    return acc;
  }, {} as IConstructionProgramCsvRow);
};

export type CoordinationViewReportHierarchyType =
  'masterClass' | 'class' | 'subClass' | 'district' | 'group' | 'project';

export interface ICoordinationViewReportPdfRow {
  rowType: CoordinationViewReportHierarchyType;
  values: IConstructionProgramCsvRow;
}

const mapPlanningRowTypeToCoordinationHierarchyType = (
  rowType: PlanningRowType,
): CoordinationViewReportHierarchyType => {
  switch (rowType) {
    case 'masterClass':
      return 'masterClass';
    case 'class':
      return 'class';
    case 'subClass':
      return 'subClass';
    case 'subClassDistrict':
    case 'district':
    case 'districtPreview':
    case 'subLevelDistrict':
    case 'division':
      return 'district';
    case 'group':
      return 'group';
    default:
      return 'project';
  }
};

export const getCoordinationViewReportPdfRows = (
  rows: IPlanningRow[],
  year: number,
): ICoordinationViewReportPdfRow[] => {
  const pdfRows: ICoordinationViewReportPdfRow[] = [];

  const walk = (planningRows: IPlanningRow[]) => {
    planningRows.forEach((row) => {
      pdfRows.push({
        rowType: mapPlanningRowTypeToCoordinationHierarchyType(row.type),
        values: {
          [t('target')]: row.name,
          ...getCoordinationViewReportRowValues(row.cells, year),
        },
      });

      row.projectRows.forEach((project) => {
        pdfRows.push({
          rowType: 'project',
          values: {
            [t('target')]: project.name,
            ...getCoordinationViewReportProjectValues(project, year),
          },
        });
      });

      walk(row.children);
    });
  };

  walk(rows);

  return pdfRows;
};

const generateCoordinationViewReportCsvRows = (
  rows: IPlanningRow[],
  year: number,
): IConstructionProgramCsvRow[] => {
  return getCoordinationViewReportPdfRows(rows, year).map((row) => row.values);
};

/**
 * Create report table rows without flattening
 */

const summaryClasses: IOperationalEnvironmentAnalysisSummaryRow[] = [];
const summarySubClasses: IOperationalEnvironmentAnalysisSummaryCategoryRow[] = [];
let data: IOperationalEnvironmentAnalysisSummaryCategoryRow[] = [];

export const operationalEnvironmentAnalysisTableRows = (
  tableRows: IOperationalEnvironmentAnalysisTableRow[],
): IOperationalEnvironmentAnalysisSummaryRow[] => {
  const getTopMostClassCategoryData = (tableRows: IOperationalEnvironmentAnalysisTableRow[]) => {
    tableRows.forEach((row) => {
      data = getOperationalEnvironmentAnalysisSummaryData(row.children);
      summarySubClasses.push(...data);
    });
    return summarySubClasses;
  };

  const cleanSummaryData = (masterClasses: IOperationalEnvironmentAnalysisSummaryRow[]) => {
    const cleanSummaryData: IOperationalEnvironmentAnalysisSummaryRow[] = [];

    masterClasses.forEach((masterClass) => {
      const cleanClassData: { [key: string]: IOperationalEnvironmentAnalysisSummaryCategoryRow } =
        {};

      masterClass.categories.forEach((category) => {
        const name = category.categoryValue ?? category.name;

        if (!cleanClassData[name]) {
          cleanClassData[name] = { ...category, id: `${masterClass.id}-${name}-sum` };
        } else {
          Object.keys(category.data).forEach((keyString) => {
            const key = keyString as keyof IOperationalEnvironmentAnalysisSummaryCategoryRowData;
            cleanClassData[name].data[key] =
              (cleanClassData[name].data[key] || 0) + category.data[key];
          });
        }
      });

      const clean = {
        id: masterClass.id,
        name: masterClass.name,
        type: masterClass.type,
        categories: Object.values(cleanClassData),
      };

      cleanSummaryData.push(clean);
    });

    return cleanSummaryData;
  };

  tableRows.forEach((row) => {
    if (row.type === 'class') {
      data = getOperationalEnvironmentAnalysisSummaryData(row.children);

      if (!data.length) {
        summarySubClasses.length = 0;
        data = getTopMostClassCategoryData(row.children);
      }

      if (!summaryClasses.some((summaryClass) => summaryClass.id === row.id)) {
        const classData: IOperationalEnvironmentAnalysisSummaryRow = {
          id: row.id,
          name: row.name,
          type: row.type,
          categories: data,
        };

        summaryClasses.push(classData);
      }
    }
  });

  return cleanSummaryData(summaryClasses);
};

function generateStrategyAndForecastCsvRows(
  reportRows: IStrategyAndForecastTableRow[],
  reportType: ReportType,
  reportYear: number,
) {
  //Flatten rows to one dimension
  const flattenedRows = flattenForecastTableRows(reportRows as IStrategyAndForecastTableRow[]);
  return flattenedRows.map((r) => ({
    [`\n${t('report.strategy.projectNameTitle')}`]: r.name,
    [`${t('report.strategy.projectsTitle')}\n${t('report.strategy.projectManagerTitle')}`]:
      r.projectManager,
    [`\nTA ${reportYear}`]: r.costPlan,
    [`\nTS ${reportYear}`]: r.costForecast,
    ...(reportType === Reports.ForecastReport && {
      [`\nEnnuste ${reportYear}`]: r.costForcedToFrameBudget,
      [`\nPoikkeama`]: r.costForecastDeviation,
      [t('report.constructionProgramForecast.differenceReasonTitle')]: r.budgetOverrunReason,
    }),
    [`${reportYear}\n01`]: r.januaryStatus,
    [`\n02`]: r.februaryStatus,
    [`\n03`]: r.marchStatus,
    [`\n04`]: r.aprilStatus,
    [`\n05`]: r.mayStatus,
    [`\n06`]: r.juneStatus,
    [`\n07`]: r.julyStatus,
    [`\n08`]: r.augustStatus,
    [`\n09`]: r.septemberStatus,
    [`\n10`]: r.octoberStatus,
    [`\n11`]: r.novemberStatus,
    [`\n12`]: r.decemberStatus,
  }));
}

export const getReportData = async (
  t: TFunction<'translation', undefined>,
  reportType: ReportType,
  rows: IPlanningRow[],
  divisions?: IListItem[],
  subDivisions?: IListItem[],
  categories?: IListItem[],
  projectsInWarrantyPhase?: IProject[],
  hierarchyInForcedToFrame?: IPlanningRow[],
  sapCosts?: Record<string, IProjectSapCost>,
  currentYearSapValues?: Record<string, IProjectSapCost>,
  year: number = new Date().getFullYear(),
): Promise<
  | Array<IConstructionProgramCsvRow>
  | Array<IBudgetBookSummaryCsvRow>
  | Array<IStrategyTableCsvRow>
  | Array<IOperationalEnvironmentAnalysisCsvRow>
> => {
  const previousYear = year - 1;

  const reportRows = convertToReportRows(
    rows,
    reportType,
    categories,
    t,
    divisions,
    subDivisions,
    projectsInWarrantyPhase,
    hierarchyInForcedToFrame,
    sapCosts,
    currentYearSapValues,
    year,
  );

  try {
    switch (reportType) {
      case Reports.Strategy:
        return generateStrategyAndForecastCsvRows(reportRows, reportType, year);
      case Reports.StrategyForcedToFrame:
      case Reports.ForecastReport: {
        return generateStrategyAndForecastCsvRows(reportRows, reportType, year + 1);
      }
      case Reports.ConstructionProgram:
      case Reports.ConstructionProgramForcedToFrame: {
        // Flatten rows into one dimension
        const flattenedRows = flattenConstructionProgramTableRows(
          reportRows as IConstructionProgramTableRow[],
        );
        // Transform them into csv rows
        return flattenedRows.map((r: IConstructionProgramCsvRow) => ({
          [t('target')]: r.name,
          [t('division')]: r.location,
          [`${t('costForecast')} ${t('report.shared.millionEuro')}`]: r.costForecast,
          [`${t('planningAnd')} ${t('constructionTiming')}`]: r.startAndEnd,
          [`${t('previouslyUsed')} ${t('report.shared.millionEuro')}`]: r.beforeCurrentYearSapCosts,
          [`TA ${year + 1} ${t('report.shared.millionEuro')}`]: r.budgetProposalCurrentYearPlus0,
          [`TS ${year + 2} ${t('report.shared.millionEuro')}`]: r.budgetProposalCurrentYearPlus1,
          [`TS ${year + 3} ${t('report.shared.millionEuro')}`]: r.budgetProposalCurrentYearPlus2,
        }));
      }
      case Reports.ConstructionProgramForecast: {
        const flattenedRows = flattenConstructionProgramForecastTableRows(
          reportRows as IConstructionProgramTableRow[],
        );
        return flattenedRows.map((r: IConstructionProgramCsvRow) => ({
          [t('report.constructionProgramForecast.projectTitle')]: r.name,
          [t('report.constructionProgramForecast.locationTitle')]: r.location,
          [t('report.constructionProgramForecast.budgetTitle')]: r.costForecast,
          [t('report.constructionProgramForecast.scheduleTitle')]: r.startAndEnd,
          [t('report.constructionProgramForecast.isProjectOnScheduleTitle')]: r.isProjectOnSchedule,
          [`${t('report.constructionProgramForecast.commitmentsBeforeYearTitle')} ${year}`]:
            r.beforeCurrentYearSapCosts,
          [`${t('report.constructionProgramForecast.commitmentsYearTitle')} ${year}`]:
            r.currentYearSapCost,
          [`${t('report.shared.ta')} ${year}`]: r.costForcedToFrameBudget,
          [t('report.constructionProgramForecast.forecast1Title')]:
            r.budgetProposalCurrentYearPlus0,
          [`${t('report.constructionProgramForecast.differenceTitle')} ${year}`]:
            r.costForecastDeviation,
          [t('report.constructionProgramForecast.differencePercentTitle', { year: year })]:
            r.costForecastDeviationPercent,
          [t('report.constructionProgramForecast.differenceReasonTitle')]: r.budgetOverrunReason,
        }));
      }
      case Reports.BudgetBookSummary: {
        // Flatten rows into one dimension
        const flattenedRows = flattenBudgetBookSummaryTableRows(
          reportRows as IBudgetBookSummaryTableRow[],
        );
        // Transform them into csv rows
        return flattenedRows.map((r) => ({
          [t('target')]: r.name,
          [`${t('usage')} ${t('usageSV')} ${previousYear} ${t('report.shared.millionEuro')}`]: '',
          [`${t('TA')} ${t('taSV')} ${year} ${t('report.shared.millionEuro')}`]: r.budgetEstimation,
          [`${t('TA')} ${t('taSV')} ${year + 1} ${t('report.shared.millionEuro')}`]:
            r.budgetEstimationSuggestion,
          [`${t('TS')} ${t('tsSV')} ${year + 2} ${t('report.shared.millionEuro')}`]:
            r.budgetPlanSuggestion1,
          [`${t('TS')} ${t('tsSV')} ${year + 3} ${t('report.shared.millionEuro')}`]:
            r.budgetPlanSuggestion2,
          [`${t('initial')} ${t('initialSV')} ${year + 4} ${t('report.shared.millionEuro')}`]:
            r.initial1,
          [`${t('initial')} ${t('initialSV')} ${year + 5} ${t('report.shared.millionEuro')}`]:
            r.initial2,
          [`${t('initial')} ${t('initialSV')} ${year + 6} ${t('report.shared.millionEuro')}`]:
            r.initial3,
          [`${t('initial')} ${t('initialSV')} ${year + 7} ${t('report.shared.millionEuro')}`]:
            r.initial4,
          [`${t('initial')} ${t('initialSV')} ${year + 8} ${t('report.shared.millionEuro')}`]:
            r.initial5,
          [`${t('initial')} ${t('initialSV')} ${year + 9} ${t('report.shared.millionEuro')}`]:
            r.initial6,
          [`${t('initial')} ${t('initialSV')} ${year + 10} ${t('report.shared.millionEuro')}`]:
            r.initial7,
        }));
      }
      case Reports.OperationalEnvironmentAnalysis:
      case Reports.OperationalEnvironmentAnalysisForcedToFrame: {
        //Flatten rows to one dimension
        const flattenedRows = flattenOperationalEnvironmentAnalysisTableRows(
          reportRows as IOperationalEnvironmentAnalysisTableRow[],
        );
        const summaryData = buildOperationalEnvironmentAnalysisRows(
          reportRows as IOperationalEnvironmentAnalysisTableRow[],
        );
        const summaryRows = generateSummaryRows(summaryData);

        //TODO: Tähän väliin luodaan koontirivit
        const summaryTableRows = summaryRows.map((r) => ({
          [t('report.operationalEnvironmentAnalysis.code')]: r.name,
          [t('report.operationalEnvironmentAnalysis.codeDescription')]: r.description,
          [`${year} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.costForecast,
          ),
          [`${year + 1} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.TAE,
          ),
          [`${year + 2} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.TSE1,
          ),
          [`${year + 3} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.TSE2,
          ),
          [`${year + 4} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.initial1,
          ),
          [`${year + 5} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.initial2,
          ),
          [`${year + 6} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.initial3,
          ),
          [`${year + 7} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.initial4,
          ),
          [`${year + 8} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.initial5,
          ),
          [`${year + 9} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.initial6,
          ),
          [`${year + 10} ${t('report.operationalEnvironmentAnalysis.millionEuro')}`]: keurToMillion(
            r.initial7,
          ),
        }));

        const emptyRow = [
          {
            name: '',
            description: '',
            costForecast: '',
            TAE: '',
            TSE1: '',
            TSE2: '',
            initial1: '',
            initial2: '',
            initial3: '',
            initial4: '',
            initial5: '',
            initial6: '',
            initial7: '',
          },
        ];

        // When adding another, different sized table to the same file,
        // we need to add the header row
        const analysisHeaderRow = {
          [`${t('target')}`]: `${t('target')}`,
          [`Ennuste ${year} ${t('report.shared.kiloEuro')}`]: `Ennuste ${year} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${t('TAE')} ${year + 1} ${t('report.shared.kiloEuro')}`]: `${t('TAE')} ${year + 1} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${t('TSE')} ${year + 2} ${t('report.shared.kiloEuro')}`]: `${t('TSE')} ${year + 2} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${t('TSE')} ${year + 3} ${t('report.shared.kiloEuro')}`]: `${t('TSE')} ${year + 3} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${year + 4} ${t('report.shared.kiloEuro')}`]: `${year + 4} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${year + 5} ${t('report.shared.kiloEuro')}`]: `${year + 5} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${year + 6} ${t('report.shared.kiloEuro')}`]: `${year + 6} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${year + 7} ${t('report.shared.kiloEuro')}`]: `${year + 7} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${year + 8} ${t('report.shared.kiloEuro')}`]: `${year + 8} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${year + 9} ${t('report.shared.kiloEuro')}`]: `${year + 9} ${t(
            'report.shared.kiloEuro',
          )}`,
          [`${year + 10} ${t('report.shared.kiloEuro')}`]: `${year + 10} ${t(
            'report.shared.kiloEuro',
          )}`,
        };

        const analysisTableRows = flattenedRows.map((r) => ({
          [`${t('target')}`]: r.name,
          [`Ennuste ${year} ${t('report.shared.kiloEuro')}`]: r.costForecast,
          [`${t('TAE')} ${year + 1} ${t('report.shared.kiloEuro')}`]: r.TAE,
          [`${t('TSE')} ${year + 2} ${t('report.shared.kiloEuro')}`]: r.TSE1,
          [`${t('TSE')} ${year + 3} ${t('report.shared.kiloEuro')}`]: r.TSE2,
          [`${year + 4} ${t('report.shared.kiloEuro')}`]: r.initial1,
          [`${year + 5} ${t('report.shared.kiloEuro')}`]: r.initial2,
          [`${year + 6} ${t('report.shared.kiloEuro')}`]: r.initial3,
          [`${year + 7} ${t('report.shared.kiloEuro')}`]: r.initial4,
          [`${year + 8} ${t('report.shared.kiloEuro')}`]: r.initial5,
          [`${year + 9} ${t('report.shared.kiloEuro')}`]: r.initial6,
          [`${year + 10} ${t('report.shared.kiloEuro')}`]: r.initial7,
        }));

        return [
          ...summaryTableRows,
          ...emptyRow,
          analysisHeaderRow,
          ...analysisTableRows,
        ] as IOperationalEnvironmentAnalysisCsvRow[];
      }
      case Reports.CoordinationViewReport:
        return generateCoordinationViewReportCsvRows(rows, year);
      default:
        return [];
    }
  } catch (e) {
    console.log('Error building csv rows: ', e);
    return [];
  }
};

export const updateCategoryFiveTotals = (
  categoryFiveTotal: {
    costForecast: number;
    TAE: number;
    TSE1: number;
    TSE2: number;
    initial1: number;
    initial2: number;
    initial3: number;
    initial4: number;
    initial5: number;
    initial6: number;
    initial7: number;
  },
  category: IOperationalEnvironmentAnalysisSummaryCategoryRow,
) => {
  categoryFiveTotal.costForecast += Number(category.data.costForecast);
  categoryFiveTotal.TAE += Number(category.data.TAE);
  categoryFiveTotal.TSE1 += Number(category.data.TSE1);
  categoryFiveTotal.TSE2 += Number(category.data.TSE2);
  categoryFiveTotal.initial1 += Number(category.data.initial1);
  categoryFiveTotal.initial2 += Number(category.data.initial2);
  categoryFiveTotal.initial3 += Number(category.data.initial3);
  categoryFiveTotal.initial4 += Number(category.data.initial4);
  categoryFiveTotal.initial5 += Number(category.data.initial5);
  categoryFiveTotal.initial6 += Number(category.data.initial6);
  categoryFiveTotal.initial7 += Number(category.data.initial7);
};

const generateSummaryRows = (summaryData: IOperationalEnvironmentAnalysisSummaryRow[]) => {
  const currentYear = new Date().getFullYear();

  const tableRows: IOperationalEnvironmentAnalysisCsvRow[] = [];

  summaryData.forEach((classRow) => {
    const categoryFiveTotal = {
      costForecast: 0,
      TAE: 0,
      TSE1: 0,
      TSE2: 0,
      initial1: 0,
      initial2: 0,
      initial3: 0,
      initial4: 0,
      initial5: 0,
      initial6: 0,
      initial7: 0,
    };

    const categoryRows: IOperationalEnvironmentAnalysisCsvRow[] = [];
    const categoryRowsK5: IOperationalEnvironmentAnalysisCsvRow[] = [];

    const cRow = {
      name: classRow.name,
      description: '',
      costForecast: currentYear,
      TAE: currentYear + 1,
      TSE1: currentYear + 2,
      TSE2: currentYear + 3,
      initial1: currentYear + 4,
      initial2: currentYear + 5,
      initial3: currentYear + 6,
      initial4: currentYear + 7,
      initial5: currentYear + 8,
      initial6: currentYear + 9,
      initial7: currentYear + 10,
    };

    classRow.categories.forEach((category) => {
      const categoryName = translateCategoryDescription(
        t,
        category.categoryValue ?? category.name,
        category.name,
      );

      const tempRow = {
        name: category.name,
        description: categoryName,
        costForecast: category.data.costForecast,
        TAE: category.data.TAE,
        TSE1: category.data.TSE1,
        TSE2: category.data.TSE2,
        initial1: category.data.initial1,
        initial2: category.data.initial2,
        initial3: category.data.initial3,
        initial4: category.data.initial4,
        initial5: category.data.initial5,
        initial6: category.data.initial6,
        initial7: category.data.initial7,
      };

      if ((category.categoryValue ?? category.name).includes('K5')) {
        updateCategoryFiveTotals(categoryFiveTotal, category);

        categoryRowsK5.push(tempRow);
      } else {
        categoryRows.push(tempRow);
      }
    });

    // K5 parent row
    const parentRowK5 = {
      name: 'K5',
      description: t('projectData.category.K5'),
      costForecast: categoryFiveTotal.costForecast,
      TAE: categoryFiveTotal.TAE,
      TSE1: categoryFiveTotal.TSE1,
      TSE2: categoryFiveTotal.TSE2,
      initial1: categoryFiveTotal.initial1,
      initial2: categoryFiveTotal.initial2,
      initial3: categoryFiveTotal.initial3,
      initial4: categoryFiveTotal.initial4,
      initial5: categoryFiveTotal.initial5,
      initial6: categoryFiveTotal.initial6,
      initial7: categoryFiveTotal.initial7,
    };

    // Sum row after each class rows
    const sums = calculateOperationalEnvironmentAnalysisCategorySums(classRow.categories);

    const classSumRow = {
      name: '',
      description: t('report.operationalEnvironmentAnalysis.total'),
      costForecast: sums.costForecast,
      TAE: sums.TAE,
      TSE1: sums.TSE1,
      TSE2: sums.TSE2,
      initial1: sums.initial1,
      initial2: sums.initial2,
      initial3: sums.initial3,
      initial4: sums.initial4,
      initial5: sums.initial5,
      initial6: sums.initial6,
      initial7: sums.initial7,
    };

    tableRows.push(cRow, ...categoryRows, parentRowK5, ...categoryRowsK5, classSumRow);
  });

  return tableRows;
};
