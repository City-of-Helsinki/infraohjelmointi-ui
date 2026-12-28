import { useForm, type Resolver } from 'react-hook-form';
import { IConstructionHandoverForm } from '@/interfaces/formInterfaces';
import {
  FinancingRowValues,
  IConstructionHandover,
} from '@/interfaces/constructionHandoverInterfaces';
import { IOption } from '@/interfaces/common';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import i18n from 'i18next';
import { useMemo } from 'react';
import { listItemToOption, personToOption } from '@/utils/common';
import { formatDateToHds } from '@/utils/dates';
import { formatBudgetEuro, parseCurrency } from '@/utils/currencyUtils';
import { isConstructionHandoverLocked } from '@/components/Project/ConstructionHandover/constructionHandoverUtils';
import { requiredOption, requiredText } from '@/utils/yupValidation';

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
  const schema = useMemo(() => {
    const requiredDate = (field: string) =>
      yup.string().nullable().label(`validation.${field}`).required();
    const requiredPerson = requiredOption('validation.person');

    return yup.object({
      id: yup.string().optional(),
      name: requiredText('validation.name'),
      description: requiredText('validation.description'),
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
      totalCost: yup
        .string()
        .defined()
        .test(
          'valid-budget',
          () => i18n.t('validation.invalidValue'),
          (value) => !value || parseCurrency(value) !== null,
        ),
      linkDesignDrawings: yup.string().defined(),
      linkCostAllocation: yup.string().defined(),
      linkContractBoundaries: yup.string().defined(),
      attachments: yup.array().of(yup.mixed<File>().defined()).nullable().optional(),
    });
  }, []);

  const formMethods = useForm<IConstructionHandoverForm>({
    values: formValues,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    disabled: !canEdit,
    resolver: yupResolver(schema, { strict: true }) as Resolver<IConstructionHandoverForm>,
  });

  return formMethods;
}
