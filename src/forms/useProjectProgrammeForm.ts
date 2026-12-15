import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import type {
  IProjectProgrammeBasicInfo,
  IProjectProgrammeForm,
  IProjectProgrammeLinkFormItem,
  IProjectProgrammeDesignCriteria,
  IProjectProgrammeMaintenanceNeeds,
  IProjectProgrammeInteractionAndRelatedProjects,
  IProjectProgrammeOtherAttachments,
  IProjectProgrammeUrbanSpacingPlanningCriteria,
  IProjectProgrammeTrafficPlanningCriteria,
} from '@/interfaces/projectProgrammeInterfaces';
import { IProject } from '@/interfaces/projectInterfaces';
import useProjectDistrict from '@/hooks/useProjectDistrict';
import { ProjectProgrammeSectionId } from '@/components/Project/ProjectProgramme/sections/projectProgrammeSections';
import { getSectionFields } from '@/components/Project/ProjectProgramme/sections/projectProgrammeSectionFields';
import { getRequiredFieldNames } from '@/utils/projectProgrammeUtils';

interface IProjectNameAndDistrict {
  name?: string;
  projectDistrict?: string;
}

function getDistrictValue(district: IProjectProgrammeBasicInfo['district']): string {
  if (!district) {
    return '';
  }

  if (typeof district === 'string') {
    return district;
  }

  return district.name ?? '';
}

function getTextValue(value?: string | null): string {
  return value ?? '';
}

function hasItems<T>(items?: T[] | null): items is T[] {
  return (items?.length ?? 0) > 0;
}

const BASIC_INFO_MAX_LENGTHS: Partial<Record<keyof IProjectProgrammeBasicInfo, number>> = {
  projectName: 200,
  district: 200,
  projectProgrammeCompiler: 100,
  personsInvolved: 200,
  estimatedCosts: 200,
  inspector: 100,
  projectSize: 200,
};

function getLinksValue(
  links?: IProjectProgrammeBasicInfo['links'] | IProjectProgrammeDesignCriteria['links'],
): IProjectProgrammeLinkFormItem[] {
  if (!hasItems(links)) {
    return [{ value: '', description: '' }];
  }

  const normalizedLinks = links
    .map((link) => ({
      value: getTextValue(link.value),
      description: getTextValue(link.description),
    }))
    .filter((link) => link.value !== '');

  if (hasItems(normalizedLinks)) {
    return normalizedLinks;
  }

  return [{ value: '', description: '' }];
}

function getBasicInfoValues(
  basicInfo?: IProjectProgrammeBasicInfo,
  project?: IProjectNameAndDistrict,
): IProjectProgrammeBasicInfo {
  return {
    projectName: getTextValue(basicInfo?.projectName || project?.name),
    district: getDistrictValue(basicInfo?.district) || getTextValue(project?.projectDistrict),
    projectProgrammeCompiler: getTextValue(basicInfo?.projectProgrammeCompiler),
    personsInvolved: getTextValue(basicInfo?.personsInvolved),
    estimatedCosts: getTextValue(basicInfo?.estimatedCosts),
    inspector: getTextValue(basicInfo?.inspector),
    summary: getTextValue(basicInfo?.summary),
    strategyGoals: getTextValue(basicInfo?.strategyGoals),
    costClass: getTextValue(basicInfo?.costClass),
    projectSize: getTextValue(basicInfo?.projectSize),
    risks: getTextValue(basicInfo?.risks),
    studyAndPlanningNeeds: getTextValue(basicInfo?.studyAndPlanningNeeds),
    planningAndImplementationFeasibility: getTextValue(
      basicInfo?.planningAndImplementationFeasibility,
    ),
    specialConsiderations: getTextValue(basicInfo?.specialConsiderations),
    otherConsiderations: getTextValue(basicInfo?.otherConsiderations),
    links: getLinksValue(basicInfo?.links),
  };
}

function getDesignCriteriaValues(
  designCriteria?: IProjectProgrammeDesignCriteria,
): IProjectProgrammeDesignCriteria {
  return {
    guidingZoningRegulations: getTextValue(designCriteria?.guidingZoningRegulations),
    siteValuesProtectionAndSignificance: getTextValue(
      designCriteria?.siteValuesProtectionAndSignificance,
    ),
    relationshipToPublicAreaServices: getTextValue(
      designCriteria?.relationshipToPublicAreaServices,
    ),
    links: getLinksValue(designCriteria?.links),
  };
}

function getTrafficPlanningCriteriaValues(
  trafficPlanningCriteria?: IProjectProgrammeTrafficPlanningCriteria,
): IProjectProgrammeTrafficPlanningCriteria {
  return {
    targetTrafficChanges: getTextValue(trafficPlanningCriteria?.targetTrafficChanges),
    pedestrianTraffic: getTextValue(trafficPlanningCriteria?.pedestrianTraffic),
    bicycleTraffic: getTextValue(trafficPlanningCriteria?.bicycleTraffic),
    carTraffic: getTextValue(trafficPlanningCriteria?.carTraffic),
    serviceAndPickupTraffic: getTextValue(trafficPlanningCriteria?.serviceAndPickupTraffic),
    otherTraffic: getTextValue(trafficPlanningCriteria?.otherTraffic),
    accessibility: getTextValue(trafficPlanningCriteria?.accessibility),
    noiseManagement: getTextValue(trafficPlanningCriteria?.noiseManagement),
    winterMaintenance: getTextValue(trafficPlanningCriteria?.winterMaintenance),
    links: getLinksValue(trafficPlanningCriteria?.links),
  };
}

function getUrbanSpacingPlanningCriteriaValues(
  urbanSpacingPlanningCriteria?: IProjectProgrammeUrbanSpacingPlanningCriteria,
): IProjectProgrammeUrbanSpacingPlanningCriteria {
  return {
    targetUrbanAppearance: getTextValue(urbanSpacingPlanningCriteria?.targetUrbanAppearance),
    surfaceMaterials: getTextValue(urbanSpacingPlanningCriteria?.surfaceMaterials),
    structures: getTextValue(urbanSpacingPlanningCriteria?.structures),
    technicalNetworksAndSystems: getTextValue(
      urbanSpacingPlanningCriteria?.technicalNetworksAndSystems,
    ),
    lighting: getTextValue(urbanSpacingPlanningCriteria?.lighting),
    greenery: getTextValue(urbanSpacingPlanningCriteria?.greenery),
    lumoConsiderationAndProtection: getTextValue(
      urbanSpacingPlanningCriteria?.lumoConsiderationAndProtection,
    ),
    natureTypes: getTextValue(urbanSpacingPlanningCriteria?.natureTypes),
    equipmentAndFurnishings: getTextValue(urbanSpacingPlanningCriteria?.equipmentAndFurnishings),
    waters: getTextValue(urbanSpacingPlanningCriteria?.waters),
    stormwaterManagement: getTextValue(urbanSpacingPlanningCriteria?.stormwaterManagement),
    links: getLinksValue(urbanSpacingPlanningCriteria?.links),
  };
}

function getMaintenanceNeedsValues(
  maintenanceNeeds?: IProjectProgrammeMaintenanceNeeds,
): IProjectProgrammeMaintenanceNeeds {
  return {
    maintenanceNeeds: getTextValue(maintenanceNeeds?.maintenanceNeeds),
    links: getLinksValue(maintenanceNeeds?.links),
  };
}

function getInteractionAndRelatedProjectsValues(
  interactionAndRelatedProjects?: IProjectProgrammeInteractionAndRelatedProjects,
): IProjectProgrammeInteractionAndRelatedProjects {
  return {
    collaborationAndExperts: getTextValue(interactionAndRelatedProjects?.collaborationAndExperts),
    interactionNotes: getTextValue(interactionAndRelatedProjects?.interactionNotes),
    links: getLinksValue(interactionAndRelatedProjects?.links),
  };
}

function getOtherAttachmentsValues(
  otherAttachments?: IProjectProgrammeOtherAttachments,
): IProjectProgrammeOtherAttachments {
  return {
    attachments: otherAttachments?.attachments ?? [],
    newFiles: [],
    removedAttachmentIds: [],
    links: getLinksValue(otherAttachments?.links),
  };
}

// Every section has to be listed here, reset() replaces the whole form value object.
function getFormValues(
  formData?: IProjectProgrammeForm,
  project?: IProjectNameAndDistrict,
): IProjectProgrammeForm {
  const values: IProjectProgrammeForm = {
    basicInfo: getBasicInfoValues(formData?.basicInfo, project),
    designCriteria: getDesignCriteriaValues(formData?.designCriteria),
    trafficPlanningCriteria: getTrafficPlanningCriteriaValues(formData?.trafficPlanningCriteria),
    urbanSpacingPlanningCriteria: getUrbanSpacingPlanningCriteriaValues(
      formData?.urbanSpacingPlanningCriteria,
    ),
    maintenanceNeeds: getMaintenanceNeedsValues(formData?.maintenanceNeeds),
    interactionAndRelatedProjects: getInteractionAndRelatedProjectsValues(
      formData?.interactionAndRelatedProjects,
    ),
    otherAttachments: getOtherAttachmentsValues(formData?.otherAttachments),
  };

  for (const section of Object.keys(values) as (keyof IProjectProgrammeForm)[]) {
    Object.assign(values[section]!, {
      attachments: formData?.[section]?.attachments ?? [],
      newFiles: [],
      removedAttachmentIds: [],
    });
  }

  return values;
}

export default function useProjectProgrammeForm(
  formData?: IProjectProgrammeForm,
  project?: IProject,
  activeSection?: ProjectProgrammeSectionId,
  briefProgramme: boolean = true,
) {
  const { t } = useTranslation();
  const schema = useMemo(() => {
    const requiredText = (fieldName: string) =>
      yup
        .string()
        .defined()
        .test(
          'required',
          t('validation.required', {
            field: t(`projectProgrammeForm.${fieldName}`),
          }),
          (value) => Boolean(value?.trim()),
        );

    const linkSchema = yup
      .array()
      .of(
        yup
          .object({
            value: yup.string().defined(),
            description: yup
              .string()
              .defined()
              .test(
                'link-required-for-description',
                t('projectProgrammeForm.linkRequiredForDescription'),
                function (value) {
                  return !value?.trim() || Boolean(this.parent.value?.trim());
                },
              ),
          })
          .defined(),
      )
      .defined();

    if (!activeSection) {
      return yup.object({
        basicInfo: yup.object({ links: linkSchema }).defined(),
      });
    }

    const sectionFields = getSectionFields(activeSection, {
      briefProjectProgramme: briefProgramme,
    });
    const requiredFields = getRequiredFieldNames(sectionFields);
    const fieldShape = Object.fromEntries(
      sectionFields.map(({ field }) => {
        const maxLength =
          activeSection === 'basicInfo'
            ? BASIC_INFO_MAX_LENGTHS[field as keyof IProjectProgrammeBasicInfo]
            : undefined;
        const fieldSchema = requiredFields.includes(field) ? requiredText(field) : yup.string();

        return [
          field,
          maxLength === undefined
            ? fieldSchema
            : fieldSchema.max(maxLength, t('validation.maxLength', { value: maxLength })),
        ];
      }),
    );

    return yup.object({
      [activeSection]: yup
        .object({
          ...fieldShape,
          links: linkSchema,
        })
        .defined(),
    });
  }, [activeSection, briefProgramme, t]);

  const formMethods = useForm<IProjectProgrammeForm>({
    defaultValues: getFormValues(),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    resolver: yupResolver<IProjectProgrammeForm, yup.AnyObject, IProjectProgrammeForm>(
      schema as unknown as yup.ObjectSchema<
        IProjectProgrammeForm,
        yup.AnyObject,
        IProjectProgrammeForm,
        ''
      >,
      { strict: true },
    ),
  });

  const { reset } = formMethods;

  const projectDistrict = useProjectDistrict(project);

  useEffect(() => {
    // Get defaults to use for project name and district.
    // Used in basic info as default values.
    const projectNameAndDistrict: IProjectNameAndDistrict = {
      name: project?.name,
      projectDistrict: projectDistrict?.value,
    };
    reset(getFormValues(formData, projectNameAndDistrict));
  }, [formData, reset, project?.name, projectDistrict]);

  return formMethods;
}
