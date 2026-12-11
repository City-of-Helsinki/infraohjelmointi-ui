import { IGroupForm } from '@/interfaces/formInterfaces';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useClassOptions from '@/hooks/useClassOptions';
import useLocationOptions from '@/hooks/useLocationOptions';
import { IGroup } from '@/interfaces/groupInterfaces';
import { selectPlanningGroups } from '@/reducers/groupSlice';
import { useAppSelector } from '../hooks/common';
import {
  selectPlanningClasses,
  selectAllPlanningClasses,
  selectPlanningSubClasses,
} from '@/reducers/classSlice';
import { IClass } from '@/interfaces/classInterfaces';
import { IListItem, IOption } from '@/interfaces/common';
import { getLocationParent, listItemToOption } from '@/utils/common';
import {
  selectProjectDistricts,
  selectProjectDivisions,
  selectProjectSubDivisions,
} from '@/reducers/listsSlice';
import { selectProjects } from '@/reducers/planningSlice';
interface ISelectionState {
  selectedClass: string | undefined;
  selectedLocation: string | undefined;
}

const useGroupValues = (projects?: IOption[], id?: string | null) => {
  const group = useAppSelector(selectPlanningGroups).find((g) => g.id === id) || null;
  const masterClasses = useAppSelector(selectAllPlanningClasses);
  const classes = useAppSelector(selectPlanningClasses);
  const subClasses = useAppSelector(selectPlanningSubClasses);

  const districts = useAppSelector(selectProjectDistricts);
  const divisions = useAppSelector(selectProjectDivisions);
  const subDivisions = useAppSelector(selectProjectSubDivisions);

  /**
   * There are three project classes, but only one id is saved. We create a list item of each class based on the id.
   */
  const getGroupClassFields = useCallback(
    (group: IGroup | null) => {
      const classAsListItem = (projectClass: IClass | undefined): IListItem => ({
        id: projectClass?.id ?? '',
        value: projectClass?.name ?? '',
      });

      const selectedSubClass = group
        ? subClasses.find(({ id }) => id === group.classRelation)
        : undefined;

      const projectClassId = selectedSubClass?.parent ?? group?.classRelation;

      const selectedClass = projectClassId
        ? classes.find(({ id }) => id === projectClassId)
        : undefined;

      const masterClassId = selectedClass?.parent ?? group?.classRelation;

      const selectedMasterClass = masterClassId
        ? masterClasses.find(({ id }) => id === masterClassId)
        : undefined;

      return {
        masterClass: listItemToOption(classAsListItem(selectedMasterClass) ?? []),
        class: listItemToOption(classAsListItem(selectedClass) ?? []),
        subClass: listItemToOption(classAsListItem(selectedSubClass) ?? []),
      };
    },
    [subClasses, classes, masterClasses],
  );

  /**
   * There are three project locations, but only one id is saved. We create a list item of each location based on the id.
   */
  const getGroupLocationFields = useCallback(
    (group: IGroup | null) => {
      const selectedSubDivision = group
        ? subDivisions.find(({ id }) => id === group.location)
        : undefined;

      const projectLocationId = selectedSubDivision?.parent ?? group?.location;

      const selectedDivision = projectLocationId
        ? divisions.find(({ id }) => id === projectLocationId)
        : undefined;

      const districtId = selectedDivision?.parent ?? group?.location;

      const selectedDistrict = districtId
        ? districts.find(({ id }) => id === districtId)
        : undefined;

      return {
        district: listItemToOption(selectedDistrict),
        division: listItemToOption(selectedDivision),
        subDivision: listItemToOption(selectedSubDivision),
      };
    },
    [subDivisions, divisions, districts],
  );

  const formValues: IGroupForm = useMemo(
    () => ({
      name: group?.name || '',
      ...getGroupClassFields(group),
      ...getGroupLocationFields(group),
      projectsForSubmit: projects && projects.length > 0 ? projects : [],
    }),
    [group, projects, getGroupClassFields, getGroupLocationFields],
  );

  return { formValues, group };
};

const useGroupForm = (projects?: IOption[], id?: string | null) => {
  const { formValues, group } = useGroupValues(projects, id);
  const { t } = useTranslation();

  const allProjects = useAppSelector(selectProjects);
  const projectSubDivisions = useAppSelector(selectProjectSubDivisions);
  const projectDivisions = useAppSelector(selectProjectDivisions);

  const [selections, setSelections] = useState<ISelectionState>({
    selectedClass: group?.classRelation ?? '',
    selectedLocation: group?.location ?? '',
  });

  const { selectedClass, selectedLocation } = selections;
  const classOptions = useClassOptions(selectedClass);
  const locationOptions = useLocationOptions(selectedLocation);
  const hasSubClassOptions = classOptions.subClasses.length > 0;
  const validationSchema = useMemo(
    () =>
      yup
        .object({
          name: yup.string().required(t('validation.required', { field: 'Ryhmän nimi' }) ?? ''),
          masterClass: yup
            .mixed<IOption>()
            .defined()
            .test('required', t('validation.required', { field: 'Pääluokka' }) ?? '', (option) =>
              Boolean(option?.value),
            ),
          class: yup
            .mixed<IOption>()
            .defined()
            .test('required', t('validation.required', { field: 'Luokka' }) ?? '', (option) =>
              Boolean(option?.value),
            ),
          subClass: yup
            .mixed<IOption>()
            .defined()
            .test(
              'required',
              t('validation.required', { field: 'Alaluokka' }) ?? '',
              (option) => !hasSubClassOptions || Boolean(option?.value),
            ),
          district: yup
            .mixed<IOption>()
            .defined()
            .test('special-sub-class-district', function (district) {
              const subClass = (this.parent as IGroupForm).subClass;
              const requiresDistrict = ['suurpiiri', 'östersundom'].some((keyword) =>
                subClass.label.includes(keyword),
              );

              if (!requiresDistrict) {
                return true;
              }

              if (!district?.value) {
                return this.createError({
                  message: t('validation.required', { field: 'Suurpiiri' }) ?? '',
                });
              }

              if (!district.label || !subClass.label.includes(district.label)) {
                return this.createError({
                  message: t('validation.incorrectLocation', { field: 'suurpiiri' }) ?? '',
                });
              }

              return true;
            }),
          division: yup.mixed<IOption>().defined(),
          subDivision: yup.mixed<IOption>().defined(),
          projectsForSubmit: yup.array().of(yup.mixed<IOption>().defined()).defined(),
        })
        .required(),
    [hasSubClassOptions, t],
  );

  const lowestSelectedLocationLevel = (
    divisionValue: string | undefined,
    subDivisionValue: string | undefined,
  ): 'subDivision' | 'division' | 'district' => {
    let lowestSelectedLocationLevel: 'subDivision' | 'division' | 'district';
    if (subDivisionValue) {
      lowestSelectedLocationLevel = 'subDivision';
    } else if (divisionValue) {
      lowestSelectedLocationLevel = 'division';
    } else {
      lowestSelectedLocationLevel = 'district';
    }
    return lowestSelectedLocationLevel;
  };

  const projectAndGroupLocationMatches = useCallback(
    (
      groupLocationLevel: string,
      groupLocationId?: string,
      groupLocationName?: string,
      projectLocationId?: string,
      groupDistrictName?: string,
    ) => {
      const projectDirectlyUnderGroupLocation = projectLocationId === groupLocationId;
      const divisionLevelMatchesGroupDistrict =
        getLocationParent(projectDivisions, projectLocationId) === groupLocationId ||
        (groupLocationName === 'Eri kaupunginosia' &&
          getLocationParent(projectDivisions, projectLocationId) ===
            getLocationParent(projectDivisions, groupLocationId));
      const subDivisionLevelMatchesGroupDivision =
        getLocationParent(projectSubDivisions, projectLocationId) === groupLocationId;
      const subDivisionLevelMatchesGroupDistrict =
        getLocationParent(
          projectDivisions,
          getLocationParent(projectSubDivisions, projectLocationId),
        ) === groupLocationId;

      const multipleDistrictsSelectedMatches =
        projectLocationId && groupDistrictName === 'Eri suurpiirejä';
      const districtMatches =
        projectDirectlyUnderGroupLocation ||
        divisionLevelMatchesGroupDistrict ||
        subDivisionLevelMatchesGroupDistrict ||
        multipleDistrictsSelectedMatches;

      switch (groupLocationLevel) {
        case 'district':
          return districtMatches;
        case 'division':
          return (
            projectDirectlyUnderGroupLocation ||
            subDivisionLevelMatchesGroupDivision ||
            (groupLocationName === 'Eri kaupunginosia' && districtMatches)
          );
        case 'subDivision':
          return projectDirectlyUnderGroupLocation;
      }
    },
    [projectDivisions, projectSubDivisions],
  );

  const filterProjectsForSubmit = useCallback(
    (
      projects: IOption[] | undefined,
      groupLocationLevel: string,
      groupLocationId: string | undefined,
      groupLocationName: string | undefined,
      groupDistrictName: string | undefined,
    ) => {
      const filteredProjects = projects?.filter((project) => {
        const projecLocationId = allProjects.find(({ id }) => id == project.value)?.projectDistrict;
        return projectAndGroupLocationMatches(
          groupLocationLevel,
          groupLocationId,
          groupLocationName,
          projecLocationId,
          groupDistrictName,
        );
      });
      return filteredProjects;
    },
    [allProjects, projectAndGroupLocationMatches],
  );

  const formMethods = useForm<IGroupForm>({
    defaultValues: useMemo(() => formValues, [formValues]),
    mode: 'onSubmit',
    resolver: yupResolver(validationSchema),
  });
  useEffect(() => {
    setSelections((current) => ({
      ...current,
      selectedClass: formValues.subClass.value,
      selectedLocation: formValues.division.value || formValues.district.value,
    }));
  }, [formValues.subClass.value, formValues.division.value, formValues.district.value]);
  const {
    watch,
    setValue,
    reset,
    trigger,
    formState: { submitCount },
  } = formMethods;

  useEffect(() => {
    if (submitCount > 0) {
      trigger('subClass');
    }
  }, [hasSubClassOptions, submitCount, trigger]);

  useEffect(() => {
    if (group) {
      reset(formValues);
    }
  }, [formValues, group, projects, reset]);

  useEffect(() => {
    const subscription = watch((value, { name }) => {
      const lowestLocationForGroup = lowestSelectedLocationLevel(
        value.division?.value,
        value.subDivision?.value,
      );
      switch (name) {
        case 'masterClass':
        case 'class':
        case 'subClass':
          if (value[name]?.value) {
            setSelections((current) => ({ ...current, selectedClass: value[name]?.value }));
          }
          if (name === 'masterClass') {
            setValue('class', { label: '', value: '' });
          }
          if (name === 'masterClass' || name === 'class') {
            setValue('subClass', { label: '', value: '' });
          }
          setValue('district', { label: '', value: '' });
          setValue('division', { label: '', value: '' });
          setValue('subDivision', { label: '', value: '' });
          setValue('projectsForSubmit', []);
          break;
        case 'district':
        case 'division':
        case 'subDivision':
          if (value[name]?.value) {
            setSelections((current) => ({ ...current, selectedLocation: value[name]?.value }));
          }
          if (name === 'district') {
            setValue('division', { label: '', value: '' });
            setValue('subDivision', { label: '', value: '' });
          }
          if (name === 'division') {
            setValue('subDivision', { label: '', value: '' });
          }
          setValue(
            'projectsForSubmit',
            filterProjectsForSubmit(
              projects,
              lowestLocationForGroup,
              value[lowestLocationForGroup]?.value,
              value[lowestLocationForGroup]?.label,
              value.district?.label,
            ) ?? [],
          );
          break;
        default:
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, setValue, filterProjectsForSubmit, projects]);

  return {
    formMethods,
    formValues,
    classOptions,
    locationOptions,
  };
};

export default useGroupForm;
