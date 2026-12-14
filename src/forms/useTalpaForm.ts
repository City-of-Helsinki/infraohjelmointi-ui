import { useForm, useWatch } from 'react-hook-form';
import { IProjectTalpaForm } from '@/interfaces/formInterfaces';
import { IOption } from '@/interfaces/common';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import moment from 'moment';
import {
  ITalpaAssetClass,
  ITalpaProjectRange,
  ITalpaProjectType,
  ITalpaServiceClass,
  TalpaReadiness,
} from '@/interfaces/talpaInterfaces';
import { BudgetItemNumber } from '@/components/Project/ProjectTalpa/budgetItemNumber';
import { useAppSelector } from '@/hooks/common';
import { selectPlanningClasses, selectPlanningSubClasses } from '@/reducers/classSlice';
import { useEffect, useMemo } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import {
  infraInvestmentTemplateProject,
  preConstructionTemplateProjectOptions,
} from '@/components/Project/ProjectTalpa/templateProjectOptions';
import { InvestmentProfile } from '@/components/Project/ProjectTalpa/investmentProfile';
import { useGetTalpaProjectOpeningByProjectQuery } from '@/api/talpaApi';
import { addYears, formatDateToHds } from '@/utils/dates';
import { IProject } from '@/interfaces/projectInterfaces';
import { TalpaProfileName } from '@/components/Project/ProjectTalpa/profileName';
import { selectResponsiblePersonsRaw } from '@/reducers/listsSlice';
import { usePostalCode } from '@/hooks/usePostalCode';
import { isValidEmail } from '@/utils/validation';

export const parseTalpaDate = (value: string) =>
  moment(value, ['D.M.YYYY', 'DD.MM.YYYY', 'D.MM.YYYY', 'DD.M.YYYY', moment.ISO_8601], true);

const buildProjectRangeOption = (
  projectRange: ITalpaProjectRange | null,
): IProjectTalpaForm['projectNumberRange'] =>
  projectRange
    ? {
        label:
          projectRange.projectTypePrefix === BudgetItemNumber.InfraInvestment
            ? `${projectRange.majorDistrictName} / ${projectRange.rangeStart} - ${projectRange.rangeEnd}`
            : `${projectRange.unit} / ${projectRange.rangeStart} - ${projectRange.rangeEnd}`,
        value: projectRange.id,
      }
    : null;

const buildProjectTypeOption = (
  projectType: ITalpaProjectType,
): IProjectTalpaForm['projectType'] => ({
  label: projectType.name,
  value: projectType.id,
});

const buildPriorityOption = (projectType: ITalpaProjectType): IProjectTalpaForm['priority'] => ({
  label: `${projectType.priority} / ${projectType.description}`,
  value: projectType.id,
});

const buildServiceClassOption = (
  serviceClass: ITalpaServiceClass,
): NonNullable<IProjectTalpaForm['serviceClass']> => ({
  label: `${serviceClass.code} ${serviceClass.name}`,
  value: serviceClass.id,
});

const buildAssetClassOption = (assetClass: ITalpaAssetClass): IProjectTalpaForm['assetClass'] => ({
  label: `${assetClass.name} / ${assetClass.componentClass}`,
  value: assetClass.id,
});

const buildTempateProjectOption = (templateProject: string): IProjectTalpaForm['templateProject'] =>
  preConstructionTemplateProjectOptions.find((option) => option.value === templateProject) ?? {
    label: templateProject,
    value: templateProject,
  };

const buildReadinessOption = (readiness: string): IProjectTalpaForm['readiness'] => ({
  label: readiness,
  value: readiness,
});

/**
 * Determines whether a sub-class name should be used for a budget account.
 * @param subClassName - The sub-class name to validate. If undefined or empty, returns false.
 * @returns True if the sub-class name is defined and starts with a digit; otherwise false.
 */
function shouldUseSubClassForBudgetAccount(subClassName?: string): boolean {
  return !!subClassName && /^\d/gm.test(subClassName);
}

function useResponsiblePerson(project: IProject | null): {
  responsiblePersonName: string;
  responsiblePersonEmail: string;
} {
  const allPersons = useAppSelector(selectResponsiblePersonsRaw);
  const responsiblePerson = allPersons.find((person) => {
    return person.id === project?.personProgramming?.person;
  });

  const responsiblePersonName = responsiblePerson
    ? `${responsiblePerson.firstName} ${responsiblePerson.lastName}`
    : '';
  const responsiblePersonEmail = responsiblePerson ? responsiblePerson.email : '';

  return { responsiblePersonName, responsiblePersonEmail };
}

const useTalpaProjectOpeningToFormValues = (project: IProject | null): IProjectTalpaForm => {
  const { data: talpaProject } = useGetTalpaProjectOpeningByProjectQuery(project?.id ?? skipToken);
  const classes = useAppSelector(selectPlanningClasses);
  const subClasses = useAppSelector(selectPlanningSubClasses);
  const { responsiblePersonName, responsiblePersonEmail } = useResponsiblePerson(project);
  const { postalCode } = usePostalCode(project?.address || '');

  // If no Talpa project opening exists, return default values
  if (!talpaProject) {
    const selectedSubClass = project
      ? subClasses.find(({ id }) => id === project.projectClass)
      : undefined;

    const projectClassId = selectedSubClass?.parent ?? project?.projectClass;

    const selectedClass = projectClassId
      ? classes.find(({ id }) => id === projectClassId)
      : undefined;

    const budgetAccount = shouldUseSubClassForBudgetAccount(selectedSubClass?.name)
      ? selectedSubClass?.name
      : selectedClass?.name;

    return {
      budgetItemNumber: BudgetItemNumber.InfraInvestment,
      budgetAccount: budgetAccount || '',
      templateProject: infraInvestmentTemplateProject,
      projectStart: project?.estPlanningStart ?? null,
      projectEnd: addYears(project?.estWarrantyPhaseEnd ?? project?.estConstructionEnd, 6),
      investmentProfile: InvestmentProfile.InfraInvestment,
      projectNumberRange: null,
      projectType: null,
      priority: null,
      projectName: '',
      streetAddress: project?.address || '',
      postalCode: project?.postalCode ?? postalCode,
      responsiblePerson: responsiblePersonName,
      responsiblePersonEmail,
      serviceClass: null,
      assetClass: null,
      profileName: TalpaProfileName.FixedStructures,
      holdingTime: '',
      readiness: buildReadinessOption(TalpaReadiness.Kesken),
    };
  }

  const holdingTime = Number.parseInt(talpaProject.holdingTime, 10);
  const formattedHoldingTime = Number.isNaN(holdingTime) ? null : holdingTime;
  const budgetItemNumber = talpaProject.projectNumberRange?.projectTypePrefix;
  const templateProject =
    budgetItemNumber === BudgetItemNumber.InfraInvestment
      ? talpaProject.templateProject
      : buildTempateProjectOption(talpaProject.templateProject);

  return {
    id: talpaProject.id,
    ...(budgetItemNumber && {
      budgetItemNumber,
    }),
    budgetAccount: talpaProject.budgetAccount,
    projectNumberRange: buildProjectRangeOption(talpaProject.projectNumberRange),
    templateProject: templateProject,
    projectType: buildProjectTypeOption(talpaProject.projectType),
    priority: buildPriorityOption(talpaProject.projectType),
    projectName: talpaProject.projectName,
    projectStart: formatDateToHds(talpaProject.projectStartDate),
    projectEnd: formatDateToHds(talpaProject.projectEndDate),
    streetAddress: talpaProject.streetAddress,
    postalCode: talpaProject.postalCode,
    responsiblePerson: talpaProject.responsiblePerson,
    responsiblePersonEmail: talpaProject.responsiblePersonEmail,
    serviceClass: talpaProject.serviceClass
      ? buildServiceClassOption(talpaProject.serviceClass)
      : null,
    assetClass: talpaProject.assetClass ? buildAssetClassOption(talpaProject.assetClass) : null,
    profileName: talpaProject.profileName,
    holdingTime: formattedHoldingTime ?? 'Ei pitoaikaa',
    investmentProfile: talpaProject.investmentProfile,
    readiness: buildReadinessOption(talpaProject.readiness),
    isLocked: talpaProject.isLocked,
  };
};

export default function useTalpaForm(project: IProject | null) {
  const formValues = useTalpaProjectOpeningToFormValues(project);
  const { t } = useTranslation();
  const schema = useMemo(() => {
    const requiredMessage = (field: string) =>
      t('validation.required', { field: t(`validation.${field}`) }) ?? '';
    const requiredText = (field: string) =>
      yup
        .string()
        .defined()
        .test('required', requiredMessage(field), (value) => Boolean(value));
    const requiredOption = (field: string) =>
      yup
        .mixed<IOption>()
        .nullable()
        .defined()
        .test('required', requiredMessage(field), (value) => Boolean(value));
    const requiredDate = (field: string) =>
      yup
        .string()
        .nullable()
        .defined()
        .test('required', requiredMessage(field), (value) => Boolean(value))
        .test(
          'valid-date',
          t('validation.invalidDate'),
          (value) => !value || parseTalpaDate(value).isValid(),
        );

    return yup.object({
      id: yup.string().optional(),
      budgetItemNumber: yup.string().optional(),
      budgetAccount: yup.string().defined(),
      projectNumberRange: requiredOption('projectNumberRange'),
      templateProject: yup
        .mixed<string | IOption>()
        .defined()
        .test('required', requiredMessage('templateProject'), function (value) {
          return (
            this.parent.budgetItemNumber === BudgetItemNumber.InfraInvestment ||
            (typeof value !== 'string' && Boolean(value?.value))
          );
        }),
      projectType: requiredOption('projectType'),
      priority: requiredOption('priority'),
      projectName: requiredText('projectName').max(24, t('validation.maxLength', { value: 24 })),
      projectStart: requiredDate('projectStart'),
      projectEnd: requiredDate('projectEnd'),
      streetAddress: requiredText('streetAddress'),
      postalCode: requiredText('postalCode'),
      responsiblePerson: requiredText('responsiblePerson'),
      responsiblePersonEmail: requiredText('responsiblePersonEmail').test(
        'email',
        t('validation.invalidEmail'),
        isValidEmail,
      ),
      serviceClass: requiredOption('serviceClass'),
      assetClass: requiredOption('assetClass'),
      profileName: yup.string().defined(),
      holdingTime: yup.mixed<string | number>().nullable().defined(),
      investmentProfile: yup.string().defined(),
      readiness: requiredOption('readiness'),
      isLocked: yup.boolean().optional(),
    });
  }, [t]);

  const formMethods = useForm<IProjectTalpaForm>({
    values: formValues,
    resolver: yupResolver(schema, { strict: true }),
    // Talpa data, classes, the responsible person list and the postal code all resolve
    // asynchronously, and every one of them makes react-hook-form re-apply `values`.
    // Without this, fields the user has already filled in are silently wiped.
    resetOptions: { keepDirtyValues: true },
    disabled: formValues.isLocked,
  });

  const { control, setValue } = formMethods;

  const address = useWatch({ control, name: 'streetAddress' });
  const { postalCode } = usePostalCode(address || '');
  useEffect(() => {
    if (postalCode) {
      setValue('postalCode', postalCode);
    }
  }, [postalCode, setValue]);

  return formMethods;
}
