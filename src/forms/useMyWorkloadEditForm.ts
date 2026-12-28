import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import {
  IMyWorkloadEditFormValues,
  MyWorkloadTableRow,
  MyWorkloadViewType,
} from '@/interfaces/myWorkloadInterfaces';
import { emptyMyWorkloadEditFormValues, mapProjectToFormValues } from '@/utils/myWorkloadFormUtils';
import { normalizeMyWorkloadDate } from '@/utils/myWorkloadUtils';
import { validateScheduleDateOrder } from '@/utils/validation';
import { IListItem } from '@/interfaces/common';

const useMyWorkloadEditForm = (
  project: MyWorkloadTableRow | null,
  viewType: MyWorkloadViewType = 'planning',
  phaseDetails: readonly IListItem[] = [],
) => {
  const { t } = useTranslation();
  const schema = useMemo(() => {
    const optionalText = yup.string().defined();
    const optionalNumeric = yup
      .mixed<string | number>(
        (value): value is string | number => typeof value === 'string' || typeof value === 'number',
      )
      .nullable()
      .typeError(t('validation.wholeNumber'));
    const numericText = optionalNumeric.test('numeric-validation', function (value) {
      if (value == null || value === '' || typeof value === 'number') return true;
      if (value.length > 10) {
        return this.createError({ message: t('validation.maxLength', { value: 10 }) });
      }
      return /^\d+(\.0{1,2})?$/.test(value)
        ? true
        : this.createError({ message: t('validation.wholeNumber') });
    });

    const dateField = (required: boolean, fieldName: keyof IMyWorkloadEditFormValues) =>
      yup
        .string()
        .defined()
        .test('required', t('myWorkloadView.table.requiredField'), (value) =>
          required ? Boolean(value?.trim()) : true,
        )
        .test('invalid-date', t('myWorkloadView.table.invalidDate'), (value) => {
          const trimmed = value?.trim() ?? '';
          return !trimmed || Boolean(normalizeMyWorkloadDate(trimmed));
        })
        .test('date-order', function (value) {
          const trimmed = value?.trim() ?? '';
          if (!trimmed || !normalizeMyWorkloadDate(trimmed)) return true;

          const dates = this.parent as IMyWorkloadEditFormValues;
          const result = validateScheduleDateOrder(
            fieldName as Parameters<typeof validateScheduleDateOrder>[0],
            trimmed,
            {
              planningStart: dates.planningStart,
              planningEnd: dates.planningEnd,
              presenceStart: dates.presenceStart,
              presenceEnd: dates.presenceEnd,
              visibilityStart: dates.visibilityStart,
              visibilityEnd: dates.visibilityEnd,
              constructionStart: dates.constructionStart,
              constructionEnd: dates.constructionEnd,
            },
            t,
          );
          return result === true ? true : this.createError({ message: result });
        });

    const allFields = {
      planningStart:
        viewType === 'planning' ? dateField(true, 'planningStart') : yup.string().optional(),
      planningEnd:
        viewType === 'planning' ? dateField(true, 'planningEnd') : yup.string().optional(),
      presenceStart:
        viewType === 'planning' ? dateField(false, 'presenceStart') : yup.string().optional(),
      presenceEnd:
        viewType === 'planning' ? dateField(false, 'presenceEnd') : yup.string().optional(),
      visibilityStart:
        viewType === 'planning' ? dateField(false, 'visibilityStart') : yup.string().optional(),
      visibilityEnd:
        viewType === 'planning' ? dateField(false, 'visibilityEnd') : yup.string().optional(),
      constructionStart:
        viewType === 'construction'
          ? dateField(true, 'constructionStart')
          : yup.string().optional(),
      constructionEnd:
        viewType === 'construction' ? dateField(true, 'constructionEnd') : yup.string().optional(),
      phaseId: optionalText.test('required', t('myWorkloadView.table.requiredField'), Boolean),
      phaseDetailId: optionalText.test(
        'required',
        t('validation.required', { field: t('validation.phaseDetail') }),
        function (value) {
          const selectedPhaseId = (this.parent as IMyWorkloadEditFormValues).phaseId;
          const hasDetails = phaseDetails.some(
            (detail) => detail.projectPhase?.id === selectedPhaseId,
          );
          return !hasDetails || Boolean(value);
        },
      ),
      planningCostForecast: viewType === 'planning' ? numericText : optionalNumeric,
      planningPhaseId: viewType === 'planning' ? optionalText : yup.string().optional(),
      planningWorkQuantity: viewType === 'planning' ? numericText : optionalNumeric,
      constructionCostForecast: viewType === 'construction' ? numericText : optionalNumeric,
      constructionPhaseId: viewType === 'construction' ? optionalText : yup.string().optional(),
      constructionWorkQuantity: viewType === 'construction' ? numericText : optionalNumeric,
    };

    return yup.object(allFields).required() as unknown as yup.ObjectSchema<
      IMyWorkloadEditFormValues,
      yup.AnyObject,
      IMyWorkloadEditFormValues,
      ''
    >;
  }, [phaseDetails, t, viewType]);

  const formMethods = useForm<IMyWorkloadEditFormValues>({
    defaultValues: emptyMyWorkloadEditFormValues,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    resolver: yupResolver<IMyWorkloadEditFormValues, yup.AnyObject, IMyWorkloadEditFormValues>(
      schema,
      { strict: true },
    ),
  });

  useEffect(() => {
    formMethods.reset(mapProjectToFormValues(project));
  }, [formMethods, project]);

  return formMethods;
};

export default useMyWorkloadEditForm;
