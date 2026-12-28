import { useAppDispatch } from '@/hooks/common';
import {
  FinancingDialogDeleteProps,
  FinancingDialogModifyProps,
  FinancingDialogProps,
  FinancingRowRequest,
  FinancingRowValues,
} from '@/interfaces/constructionHandoverInterfaces';
import { notifyError, notifySuccess } from '@/reducers/notificationSlice';
import { useOptions } from '@/hooks/useOptions';
import useGetProject from '@/hooks/useGetProject';
import {
  useDeleteConstructionHandoverFinancingMutation,
  usePatchConstructionHandoverFinancingMutation,
  usePostConstructionHandoverFinancingMutation,
} from '@/api/constructionHandoverApi';
import {
  Button,
  ButtonVariant,
  Dialog,
  Notification,
  Select as HDSSelect,
  TextInput,
} from 'hds-react';
import { FC, memo, useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import styles from '../styles.module.css';
import { formatBudgetEuro, parseCurrency, currencyToRequestValue } from '@/utils/currencyUtils';
import { translateOption } from '@/utils/optionTranslation';
import { requiredText } from '@/utils/yupValidation';
import { yupResolver } from '@hookform/resolvers/yup';
import { Controller, Resolver, useForm } from 'react-hook-form';
import * as yup from 'yup';

const createFinancingValidationSchema = (requiredMessage: string, invalidValueMessage: string) =>
  yup.object({
    financer: yup.string().defined().test('required', requiredMessage, Boolean),
    budgetItem: yup
      .string()
      .defined()
      .when('financer', {
        is: 'KYMP',
        then: (schema) => schema.test('required', requiredMessage, Boolean),
      }),
    projectNumber: yup
      .string()
      .defined()
      .when('financer', {
        is: 'KYMP',
        then: () => requiredText('validation.projectNumber', requiredMessage),
      }),
    description: yup
      .string()
      .defined()
      .when('financer', {
        is: 'OTHER',
        then: () => requiredText('validation.description', requiredMessage),
      }),
    budget: yup
      .string()
      .defined()
      .test('required', requiredMessage, (value) => Boolean(value?.trim()))
      .test(
        'valid-budget',
        invalidValueMessage,
        (value) => !value?.trim() || parseCurrency(value) !== null,
      ),
    id: yup.string().defined(),
  });

const emptyDialogValues: FinancingRowValues = {
  financer: '',
  description: '',
  budgetItem: '',
  projectNumber: '',
  budget: '',
  id: '',
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const mapDialogValuesToRequest = (
  values: FinancingRowValues,
  projectId: string | undefined,
): FinancingRowRequest => {
  const requestBudget = currencyToRequestValue(values.budget);

  return {
    financingParty: values.financer,
    description: values.description,
    budgetItemId: values.budgetItem,
    projectNumber: values.projectNumber,
    budget: requestBudget,
    project: projectId,
  };
};

const getSavedRowId = (saved: unknown): string | undefined => {
  if (!isRecord(saved)) {
    return undefined;
  }

  if (typeof saved.id === 'string') {
    return saved.id;
  }

  if (typeof saved.id === 'number') {
    return String(saved.id);
  }

  return undefined;
};

const getInitialDialogValues = (
  dialogState: FinancingDialogModifyProps['dialogState'],
): FinancingRowValues => ({
  financer: dialogState.values?.financer ?? '',
  description: dialogState.values?.description ?? '',
  budgetItem: dialogState.values?.budgetItem ?? '',
  projectNumber: dialogState.values?.projectNumber ?? '',
  budget: formatBudgetEuro(dialogState.values?.budget ?? ''),
  id: dialogState.values?.id ?? '',
});

const AddOrEditRowDialog: FC<FinancingDialogModifyProps> = ({
  handleClose,
  dialogState,
  onRowSaved,
}) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { data: project } = useGetProject();
  const [postConstructionHandoverFinancing] = usePostConstructionHandoverFinancingMutation();
  const [patchConstructionHandoverFinancing] = usePatchConstructionHandoverFinancingMutation();
  const financingPartyOptions = useOptions('financingParties');
  const budgetItemOptions = useOptions('typeQualifiers').map((option) => ({
    ...option,
    label: translateOption(t, option.label),
  }));
  const { Header, Content, ActionButtons } = Dialog;
  const validationSchema = useMemo(
    () =>
      createFinancingValidationSchema(
        t('constructionHandoverForm.financingSection.requiredField'),
        t('validation.invalidValue'),
      ),
    [t],
  );
  const formMethods = useForm<FinancingRowValues>({
    defaultValues: getInitialDialogValues(dialogState),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    resolver: yupResolver(validationSchema, { strict: true }) as Resolver<FinancingRowValues>,
  });
  const {
    clearErrors,
    control,
    formState: { errors, submitCount },
    getValues,
    handleSubmit,
    reset,
    setValue,
    trigger,
    watch,
  } = formMethods;
  const financer = watch('financer');

  useEffect(() => {
    reset(getInitialDialogValues(dialogState));
  }, [dialogState, reset]);

  const isOtherFinancingSelected = financer === 'OTHER';
  const isKympFinancingSelected = financer === 'KYMP';

  const onSaveChange = useCallback(
    async (values: FinancingRowValues) => {
      const request = mapDialogValuesToRequest(values, project?.id);

      try {
        const savedRow =
          dialogState.mode === 'edit' && values.id
            ? await patchConstructionHandoverFinancing({ id: values.id, request }).unwrap()
            : await postConstructionHandoverFinancing(request).unwrap();

        const savedRowId = getSavedRowId(savedRow);

        onRowSaved(
          {
            ...values,
            id: dialogState.mode === 'edit' ? values.id : (savedRowId ?? values.id),
          },
          dialogState.mode,
        );

        reset(emptyDialogValues);
        handleClose();

        dispatch(
          notifySuccess({
            message: dialogState.mode === 'edit' ? 'patchSuccess' : 'postSuccess',
            title: dialogState.mode === 'edit' ? 'patchSuccess' : 'postSuccess',
            type: 'toast',
            duration: 1500,
          }),
        );
      } catch {
        dispatch(
          notifyError({
            message: dialogState.mode === 'edit' ? 'patchError' : 'postError',
            title: dialogState.mode === 'edit' ? 'patchError' : 'postError',
            type: 'toast',
            duration: 1500,
          }),
        );
      }
    },
    [
      dialogState.mode,
      dispatch,
      handleClose,
      onRowSaved,
      patchConstructionHandoverFinancing,
      postConstructionHandoverFinancing,
      project?.id,
      reset,
    ],
  );

  return (
    <Dialog
      isOpen={dialogState.open}
      close={handleClose}
      id={`${dialogState.mode}-financing-row-dialog`}
      aria-labelledby={`${dialogState.mode}-financing-row-dialog-title`}
      aria-describedby={`${dialogState.mode}-financing-row-dialog-title`}
      closeButtonLabelText={t('constructionHandoverForm.financingSection.closeDialogButton')}
      className={styles.financingDialogContent}
    >
      <Header
        id={`${dialogState.mode}-financing-row-dialog-title`}
        title={t(`constructionHandoverForm.financingSection.${dialogState.mode}DialogTitle`)}
      />
      <Content className={styles.financingDialogContent}>
        <div data-testid="financing-dialog-financer-input">
          <Controller
            name="financer"
            control={control}
            render={({ field }) => (
              <HDSSelect
                id="financing-dialog-financer-select"
                options={financingPartyOptions}
                value={
                  field.value
                    ? financingPartyOptions.filter((option) => option.value === field.value)
                    : []
                }
                onChange={(_, clickedOption) => {
                  const selectedFinancingParty = clickedOption?.value ?? '';
                  const currentDescription = getValues('description');

                  field.onChange(selectedFinancingParty);
                  setValue(
                    'description',
                    selectedFinancingParty === 'OTHER' ? currentDescription : '',
                    { shouldDirty: true },
                  );
                  setValue(
                    'budgetItem',
                    selectedFinancingParty === 'KYMP' ? (project?.typeQualifier?.id ?? '') : '',
                    { shouldDirty: true },
                  );
                  setValue(
                    'projectNumber',
                    selectedFinancingParty === 'KYMP' ? (project?.sapProject ?? '') : '',
                    { shouldDirty: true },
                  );
                  setValue(
                    'budget',
                    selectedFinancingParty === 'KYMP'
                      ? formatBudgetEuro(project?.budget ?? '0')
                      : '',
                    { shouldDirty: true },
                  );
                  if (submitCount > 0) void trigger();
                }}
                onBlur={field.onBlur}
                invalid={Boolean(errors.financer)}
                required
                texts={{
                  label: t('constructionHandoverForm.financingSection.label.financer'),
                  error: errors.financer?.message,
                  placeholder: t('choose'),
                }}
              />
            )}
          />
        </div>
        {isKympFinancingSelected && (
          <div data-testid="financing-dialog-budget-item-select">
            <Controller
              name="budgetItem"
              control={control}
              render={({ field }) => (
                <HDSSelect
                  id="financing-dialog-budget-item-select"
                  options={budgetItemOptions}
                  value={
                    field.value
                      ? budgetItemOptions.filter((option) => option.value === field.value)
                      : []
                  }
                  onChange={(_, clickedOption) => field.onChange(clickedOption?.value ?? '')}
                  onBlur={field.onBlur}
                  invalid={Boolean(errors.budgetItem)}
                  required
                  texts={{
                    label: t('constructionHandoverForm.financingSection.label.budgetItem'),
                    error: errors.budgetItem?.message,
                    placeholder: t('choose'),
                  }}
                />
              )}
            />
          </div>
        )}
        {isKympFinancingSelected && (
          <>
            <Controller
              name="projectNumber"
              control={control}
              render={({ field }) => (
                <TextInput
                  className={styles.financingDialogInput}
                  id="financing-dialog-project-number-input"
                  label={t('constructionHandoverForm.financingSection.label.projectNumber')}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  data-testid="financing-dialog-project-number-input"
                  errorText={errors.projectNumber?.message}
                  invalid={Boolean(errors.projectNumber)}
                  required
                />
              )}
            />
            {dialogState.mode === 'edit' && financer === 'KYMP' && !watch('projectNumber') && (
              <Notification
                label=""
                type="alert"
                position="inline"
                data-testid="financing-project-number-warning"
              >
                {t('constructionHandoverForm.financingSection.projectNumberWarning')}
              </Notification>
            )}
          </>
        )}
        {isOtherFinancingSelected && (
          <Controller
            name="description"
            control={control}
            render={({ field }) => (
              <TextInput
                className={styles.financingDialogInput}
                id="financing-dialog-description-input"
                label={t('constructionHandoverForm.description')}
                value={field.value ?? ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
                data-testid="financing-dialog-description-input"
                errorText={errors.description?.message}
                invalid={Boolean(errors.description)}
                required
              />
            )}
          />
        )}
        <Controller
          name="budget"
          control={control}
          render={({ field }) => (
            <TextInput
              className={styles.financingDialogInput}
              id="financing-dialog-budget-input"
              label={t('constructionHandoverForm.financingSection.label.budget')}
              value={field.value ?? ''}
              onChange={field.onChange}
              onBlur={() => {
                field.onBlur();
                if (parseCurrency(field.value) !== null) {
                  field.onChange(formatBudgetEuro(field.value));
                }
              }}
              data-testid="financing-dialog-budget-input"
              errorText={errors.budget?.message}
              invalid={Boolean(errors.budget)}
              required
            />
          )}
        />
      </Content>
      <ActionButtons>
        <Button onClick={handleSubmit(onSaveChange)} data-testid="submit-financing-row-button">
          {t('save')}
        </Button>
        <Button
          onClick={() => {
            clearErrors();
            handleClose();
          }}
          variant={ButtonVariant.Secondary}
        >
          {t('cancel')}
        </Button>
      </ActionButtons>
    </Dialog>
  );
};

const DeleteRowDialog: FC<FinancingDialogDeleteProps> = ({
  handleClose,
  dialogState,
  onRowDeleted,
}) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [deleteConstructionHandoverFinancing] = useDeleteConstructionHandoverFinancingMutation();
  const { Header, ActionButtons, Content } = Dialog;
  const deletableItemId = dialogState.itemId;

  const onDeleteRow = useCallback(async () => {
    if (!deletableItemId) return;
    try {
      await deleteConstructionHandoverFinancing(deletableItemId).unwrap();
      onRowDeleted(deletableItemId);
      handleClose();

      dispatch(
        notifySuccess({
          message: 'rowDeleteSuccess',
          title: 'deleteSuccess',
          type: 'toast',
          duration: 1500,
        }),
      );
    } catch {
      dispatch(
        notifyError({
          message: 'rowDeleteError',
          title: 'deleteError',
          type: 'toast',
          duration: 1500,
        }),
      );
    }
  }, [deleteConstructionHandoverFinancing, deletableItemId, dispatch, handleClose, onRowDeleted]);

  return (
    <Dialog
      isOpen={dialogState.open}
      close={handleClose}
      id="delete-financing-row-dialog"
      aria-labelledby={'delete-financing-row-dialog-title'}
      aria-describedby={'delete-financing-row-dialog-description'}
      closeButtonLabelText={t('constructionHandoverForm.financingSection.closeDialogButton')}
    >
      <Header
        id="delete-financing-row-dialog-title"
        title={t('constructionHandoverForm.financingSection.deleteDialogTitle')}
      />
      <Content>
        <p id="delete-financing-row-dialog-description">
          {t('constructionHandoverForm.financingSection.deleteDialogContent')}
        </p>
      </Content>
      <ActionButtons>
        <Button onClick={onDeleteRow} data-testid="delete-financing-row-button">
          {t('delete')}
        </Button>
        <Button onClick={handleClose} variant={ButtonVariant.Secondary}>
          {t('cancel')}
        </Button>
      </ActionButtons>
    </Dialog>
  );
};

const FinancingDialog: FC<FinancingDialogProps> = ({
  handleClose,
  dialogState,
  onRowSaved,
  onRowDeleted,
}) => {
  const isDeleteDialog = dialogState.mode === 'delete';
  return isDeleteDialog ? (
    <DeleteRowDialog
      handleClose={handleClose}
      dialogState={dialogState}
      onRowDeleted={onRowDeleted}
    />
  ) : (
    <AddOrEditRowDialog
      handleClose={handleClose}
      dialogState={dialogState}
      onRowSaved={onRowSaved}
    />
  );
};

export default memo(FinancingDialog);
