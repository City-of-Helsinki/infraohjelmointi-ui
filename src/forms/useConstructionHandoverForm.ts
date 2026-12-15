import { useForm } from 'react-hook-form';
import { IConstructionHandoverForm } from '@/interfaces/formInterfaces';
import {
  FinancingRowValues,
  IConstructionHandover,
} from '@/interfaces/constructionHandoverInterfaces';
import { IOption } from '@/interfaces/common';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import { useMemo } from 'react';
import { listItemToOption, personToOption } from '@/utils/common';
import { formatDateToHds } from '@/utils/dates';
import { formatBudgetEuro } from '@/utils/currencyUtils';
import { isConstructionHandoverLocked } from '@/components/Project/ConstructionHandover/constructionHandoverUtils';

function useConstructionHandoverFormValues(
  constructionHandover: IConstructionHandover,
): IConstructionHandoverForm {
  return {
    id: constructionHandover.id,
    name: constructionHandover.name || '',
    description: constructionHandover.description || '',
    constructionProcurementMethod: listItemToOption(
      constructionHandover?.constructionProcurementMethod,
    ),
    staraProcurementReason: listItemToOption(constructionHandover?.staraProcurementReason),
    constructionStart: formatDateToHds(constructionHandover.constructionStart),
    constructionEnd: formatDateToHds(constructionHandover.constructionEnd),
    otherTimelineNotes: constructionHandover.otherTimelineNotes || '',
    personPlanning: personToOption(constructionHandover.personPlanning),
    personFinancing: personToOption(constructionHandover.personFinancing),
    constructionHandoverFinancing: (constructionHandover.constructionHandoverFinancing ?? []).map(
      (item) => ({
        description: item.description ?? '',
        budget: item.budget == null ? '' : formatBudgetEuro(String(item.budget)),
        projectNumber: item.projectNumber ?? '',
        budgetItem: item.budgetItem?.id ?? '',
        id: item.id,
        financer: item.financingParty ?? '',
      }),
    ),
    totalCost:
      constructionHandover.totalCost == null
        ? ''
        : formatBudgetEuro(String(constructionHandover.totalCost)),
    linkDesignDrawings: constructionHandover.linkDesignDrawings || '',
    linkCostAllocation: constructionHandover.linkCostAllocation || '',
    linkContractBoundaries: constructionHandover.linkContractBoundaries || '',
  };
}

export default function useConstructionHandoverForm(
  constructionHandover: IConstructionHandover,
  canEdit: boolean = !isConstructionHandoverLocked(constructionHandover),
) {
  const formValues = useConstructionHandoverFormValues(constructionHandover);
  const { t } = useTranslation();
  const schema = useMemo(() => {
    const requiredMessage = (field: string) =>
      t('validation.required', { field: t(`validation.${field}`) }) ?? '';
    const requiredText = (field: string) =>
      yup
        .string()
        .defined()
        .test('required', requiredMessage(field), (value) => Boolean(value));
    const requiredDate = (field: string) =>
      yup
        .string()
        .nullable()
        .defined()
        .test('required', requiredMessage(field), (value) => Boolean(value));
    const requiredPerson = yup
      .mixed<IOption>()
      .defined()
      .test('required', requiredMessage('person'), (value) => Boolean(value && value.value !== ''));

    return yup.object({
      id: yup.string().optional(),
      name: requiredText('name'),
      description: requiredText('description'),
      constructionProcurementMethod: yup.mixed<IOption>().defined(),
      staraProcurementReason: yup.mixed<IOption>().nullable().defined(),
      constructionStart: requiredDate('startLatest'),
      constructionEnd: requiredDate('endLatest'),
      otherTimelineNotes: yup.string().defined(),
      constructionHandoverFinancing: yup
        .array()
        .of(yup.mixed<FinancingRowValues>().defined())
        .defined(),
      personPlanning: requiredPerson,
      personFinancing: requiredPerson,
      totalCost: yup.string().defined(),
      linkDesignDrawings: yup.string().defined(),
      linkCostAllocation: yup.string().defined(),
      linkContractBoundaries: yup.string().defined(),
      attachments: yup.array().of(yup.mixed<File>().defined()).nullable().optional(),
    });
  }, [t]);

  const formMethods = useForm<IConstructionHandoverForm>({
    values: formValues,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    disabled: !canEdit,
    resolver: yupResolver(schema, { strict: true }),
  });

  return formMethods;
}
