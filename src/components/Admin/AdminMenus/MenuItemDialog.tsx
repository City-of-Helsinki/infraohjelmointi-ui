import { useAppDispatch } from '@/hooks/common';
import {
  DialogState,
  MenuItemDialogMessages,
  PersonTypeDialogValues,
} from '@/interfaces/menuItemsInterfaces';
import {
  useDeleteMenuListItemMutation,
  usePatchMenuListItemMutation,
  usePostMenuListItemMutation,
} from '@/api/listsApi';
import { notifyError, notifySuccess } from '@/reducers/notificationSlice';
import { Button, ButtonVariant, Dialog, TextInput } from 'hds-react';
import { FC, memo, useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { requiredText } from '@/utils/yupValidation';
import { yupResolver } from '@hookform/resolvers/yup';
import { Controller, Resolver, useForm } from 'react-hook-form';
import * as yup from 'yup';

const createRequiredTextSchema = (message: string) =>
  requiredText('adminFunctions.menus.requiredField', message);

interface ModifyMenuItemDialogProps {
  dialogState: DialogState;
  handleClose: () => void;
  dialogMessages: MenuItemDialogMessages;
}

interface IMenuItemFormValues {
  value: string;
}

const AddOrEditMenuItemDialog: FC<ModifyMenuItemDialogProps> = ({
  handleClose,
  dialogState,
  dialogMessages,
}) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [patchMenuListItem] = usePatchMenuListItemMutation();
  const [postMenuListItem] = usePostMenuListItemMutation();
  const { Header, Content, ActionButtons } = Dialog;
  const editableItemId = dialogState.menuItemId;
  const requiredMessage = t('adminFunctions.menus.requiredField');
  const maxLengthMessage = t('validation.maxLength', { value: 200 });
  const validationSchema = useMemo(
    () =>
      yup.object({ value: createRequiredTextSchema(requiredMessage).max(200, maxLengthMessage) }),
    [requiredMessage, maxLengthMessage],
  );
  const {
    control,
    clearErrors,
    formState: { errors },
    handleSubmit,
    reset,
  } = useForm<IMenuItemFormValues>({
    defaultValues: { value: dialogState.value },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    resolver: yupResolver(validationSchema, { strict: true }) as Resolver<IMenuItemFormValues>,
  });

  useEffect(() => {
    reset({ value: dialogState.value });
  }, [dialogState, reset]);

  const onSaveMenuItemChange = useCallback(
    async ({ value }: IMenuItemFormValues) => {
      if (!dialogState.listType) return;
      try {
        if (dialogState.mode === 'edit') {
          await patchMenuListItem({
            request: { value },
            path: dialogState.path,
            id: editableItemId,
            listType: dialogState.listType,
          }).unwrap();
        } else {
          await postMenuListItem({
            request: { value },
            path: dialogState.path,
            listType: dialogState.listType,
          }).unwrap();
        }
        reset({ value: '' });
        handleClose();

        dispatch(
          notifySuccess({
            message: dialogMessages.submitSuccessMessage,
            title: dialogMessages.submitSuccessTitle,
            type: 'toast',
            duration: 1500,
          }),
        );
      } catch {
        dispatch(
          notifyError({
            message: dialogMessages.submitError,
            title: dialogMessages.submitError,
            type: 'toast',
            duration: 1500,
          }),
        );
      }
    },
    [
      dialogState.path,
      dialogState.mode,
      dialogState.listType,
      dispatch,
      patchMenuListItem,
      postMenuListItem,
      handleClose,
      dialogMessages.submitError,
      dialogMessages.submitSuccessTitle,
      dialogMessages.submitSuccessMessage,
      editableItemId,
      reset,
    ],
  );

  return (
    <Dialog
      isOpen={dialogState.open}
      close={handleClose}
      id={dialogMessages.dialogId}
      aria-labelledby={dialogMessages.titleId}
      aria-describedby={dialogMessages.descriptionId}
      closeButtonLabelText={dialogMessages.closeButtonLabelText}
    >
      <Header id={dialogMessages.titleId} title={dialogMessages.dialogHeader} />
      <Content>
        <Controller
          name="value"
          control={control}
          render={({ field }) => (
            <TextInput
              id={`${dialogMessages.dialogInputId}-value`}
              label={t(`adminFunctions.menus.inputLabel.value.${dialogState.mode}`)}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              data-testid={`${dialogMessages.dialogInputId}-value`}
              errorText={errors.value?.message}
              invalid={Boolean(errors.value)}
              required
            />
          )}
        />
      </Content>
      <ActionButtons>
        <Button onClick={handleSubmit(onSaveMenuItemChange)} data-testid="submit-menu-item-button">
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

const emptyPersonTypeDialogValues = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  title: '',
};

const getPersonTypeDialogValues = (
  dialogState: DialogState,
  isResponsiblePersonDialog: boolean,
): PersonTypeDialogValues => ({
  firstName: dialogState.personTypeDialogValues?.firstName ?? '',
  lastName: dialogState.personTypeDialogValues?.lastName ?? '',
  ...(isResponsiblePersonDialog && {
    email: dialogState.personTypeDialogValues?.email ?? '',
    phone: dialogState.personTypeDialogValues?.phone ?? '',
    title: dialogState.personTypeDialogValues?.title ?? '',
  }),
});

const PersonTypeMenuItemDialog: FC<ModifyMenuItemDialogProps> = ({
  handleClose,
  dialogState,
  dialogMessages,
}) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [patchMenuListItem] = usePatchMenuListItemMutation();
  const [postMenuListItem] = usePostMenuListItemMutation();
  const { Header, Content, ActionButtons } = Dialog;
  const isResponsiblePersonDialog = dialogState.listType === 'responsiblePersonsRaw';
  const requiredMessage = t('adminFunctions.menus.requiredField');
  const editableItemId = dialogState.menuItemId;
  const personTypeSchema = useMemo(
    () =>
      yup.object({
        firstName: createRequiredTextSchema(requiredMessage),
        lastName: createRequiredTextSchema(requiredMessage),
        ...(isResponsiblePersonDialog && {
          email: createRequiredTextSchema(requiredMessage),
          phone: createRequiredTextSchema(requiredMessage),
          title: createRequiredTextSchema(requiredMessage),
        }),
      }),
    [isResponsiblePersonDialog, requiredMessage],
  );
  const {
    control,
    clearErrors,
    formState: { errors },
    handleSubmit,
    reset,
  } = useForm<PersonTypeDialogValues>({
    defaultValues: getPersonTypeDialogValues(dialogState, isResponsiblePersonDialog),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    resolver: yupResolver(personTypeSchema, { strict: true }) as Resolver<PersonTypeDialogValues>,
  });

  useEffect(() => {
    reset(getPersonTypeDialogValues(dialogState, isResponsiblePersonDialog));
  }, [dialogState, isResponsiblePersonDialog, reset]);

  const onSaveMenuItemChange = useCallback(
    async (values: PersonTypeDialogValues) => {
      if (!dialogState.listType) return;

      const baseRequest = {
        firstName: values.firstName,
        lastName: values.lastName,
      };

      const fullRequest = isResponsiblePersonDialog
        ? {
            ...baseRequest,
            email: values.email,
            phone: values.phone,
            title: values.title,
          }
        : baseRequest;

      try {
        if (dialogState.mode === 'edit') {
          await patchMenuListItem({
            request: fullRequest,
            id: editableItemId,
            path: dialogState.path,
            listType: dialogState.listType,
          }).unwrap();
        } else {
          await postMenuListItem({
            request: fullRequest,
            path: dialogState.path,
            listType: dialogState.listType,
          }).unwrap();
        }
        reset(emptyPersonTypeDialogValues);
        handleClose();

        dispatch(
          notifySuccess({
            message: dialogMessages.submitSuccessMessage,
            title: dialogMessages.submitSuccessTitle,
            type: 'toast',
            duration: 1500,
          }),
        );
      } catch {
        dispatch(
          notifyError({
            message: dialogMessages.submitError,
            title: dialogMessages.submitError,
            type: 'toast',
            duration: 1500,
          }),
        );
      }
    },
    [
      dialogState.listType,
      dialogState.mode,
      dialogState.path,
      isResponsiblePersonDialog,
      handleClose,
      dispatch,
      patchMenuListItem,
      postMenuListItem,
      dialogMessages.submitSuccessMessage,
      dialogMessages.submitSuccessTitle,
      dialogMessages.submitError,
      editableItemId,
      reset,
    ],
  );

  return (
    <Dialog
      isOpen={dialogState.open}
      close={handleClose}
      id={dialogMessages.dialogId}
      aria-labelledby={dialogMessages.titleId}
      aria-describedby={dialogMessages.descriptionId}
      closeButtonLabelText={dialogMessages.closeButtonLabelText}
    >
      <Header id={dialogMessages.titleId} title={dialogMessages.dialogHeader} />
      <Content>
        <Controller
          name="firstName"
          control={control}
          render={({ field }) => (
            <TextInput
              id={`${dialogMessages.dialogInputId}-first-name`}
              label={t('adminFunctions.menus.inputLabel.firstName')}
              value={field.value ?? ''}
              onChange={field.onChange}
              onBlur={field.onBlur}
              data-testid={`${dialogMessages.dialogInputId}-first-name`}
              errorText={errors.firstName?.message}
              invalid={Boolean(errors.firstName)}
              required
            />
          )}
        />
        <Controller
          name="lastName"
          control={control}
          render={({ field }) => (
            <TextInput
              id={`${dialogMessages.dialogInputId}-last-name`}
              label={t('adminFunctions.menus.inputLabel.lastName')}
              value={field.value ?? ''}
              onChange={field.onChange}
              onBlur={field.onBlur}
              data-testid={`${dialogMessages.dialogInputId}-last-name`}
              errorText={errors.lastName?.message}
              invalid={Boolean(errors.lastName)}
              required
            />
          )}
        />
        {isResponsiblePersonDialog && (
          <>
            <Controller
              name="title"
              control={control}
              render={({ field }) => (
                <TextInput
                  id={`${dialogMessages.dialogInputId}-title`}
                  label={t('adminFunctions.menus.inputLabel.title')}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  data-testid={`${dialogMessages.dialogInputId}-title`}
                  errorText={errors.title?.message}
                  invalid={Boolean(errors.title)}
                  required={isResponsiblePersonDialog}
                />
              )}
            />
            <Controller
              name="email"
              control={control}
              render={({ field }) => (
                <TextInput
                  id={`${dialogMessages.dialogInputId}-email`}
                  label={t('adminFunctions.menus.inputLabel.email')}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  data-testid={`${dialogMessages.dialogInputId}-email`}
                  errorText={errors.email?.message}
                  invalid={Boolean(errors.email)}
                  required={isResponsiblePersonDialog}
                />
              )}
            />
            <Controller
              name="phone"
              control={control}
              render={({ field }) => (
                <TextInput
                  id={`${dialogMessages.dialogInputId}-phone-number`}
                  label={t('adminFunctions.menus.inputLabel.phoneNumber')}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  data-testid={`${dialogMessages.dialogInputId}-phone-number`}
                  errorText={errors.phone?.message}
                  invalid={Boolean(errors.phone)}
                  required={isResponsiblePersonDialog}
                />
              )}
            />
          </>
        )}
      </Content>
      <ActionButtons>
        <Button
          onClick={handleSubmit(onSaveMenuItemChange)}
          data-testid="submit-person-type-menu-item-button"
        >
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

const DeleteMenuItemDialog: FC<ModifyMenuItemDialogProps> = ({
  handleClose,
  dialogState,
  dialogMessages,
}) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [deleteMenuListItem] = useDeleteMenuListItemMutation();
  const { Header, ActionButtons, Content } = Dialog;
  const deletableItemId = dialogState.menuItemId;

  const onDeleteMenuItem = useCallback(async () => {
    if (!deletableItemId || !dialogState.listType) return;
    try {
      await deleteMenuListItem({
        path: dialogState.path,
        id: deletableItemId,
        listType: dialogState.listType,
      }).unwrap();
      handleClose();

      dispatch(
        notifySuccess({
          message: dialogMessages.submitSuccessMessage,
          title: dialogMessages.submitSuccessTitle,
          type: 'toast',
          duration: 1500,
        }),
      );
    } catch {
      dispatch(
        notifyError({
          message: 'deleteError',
          title: 'deleteError',
          type: 'toast',
          duration: 1500,
        }),
      );
    }
  }, [
    deletableItemId,
    dialogState.listType,
    dialogState.path,
    dispatch,
    deleteMenuListItem,
    handleClose,
    dialogMessages.submitSuccessMessage,
    dialogMessages.submitSuccessTitle,
  ]);

  return (
    <Dialog
      isOpen={dialogState.open}
      close={handleClose}
      id={dialogMessages.dialogId}
      aria-labelledby={dialogMessages.titleId}
      aria-describedby={dialogMessages.descriptionId}
      closeButtonLabelText={dialogMessages.closeButtonLabelText}
    >
      <Header id={dialogMessages.titleId} title={dialogMessages.dialogHeader} />
      <Content>
        <p>{t('adminFunctions.menus.deleteDialogContent')}</p>
      </Content>
      <ActionButtons>
        <Button onClick={onDeleteMenuItem} data-testid="delete-menu-item-button">
          {t('delete')}
        </Button>
        <Button onClick={handleClose} variant={ButtonVariant.Secondary}>
          {t('cancel')}
        </Button>
      </ActionButtons>
    </Dialog>
  );
};

interface MenuItemDialogProps {
  dialogState: DialogState;
  handleClose: () => void;
}

const MenuItemDialog: FC<MenuItemDialogProps> = ({ handleClose, dialogState }) => {
  const { t } = useTranslation();

  const isDeleteDialog = dialogState.mode === 'delete';
  const isPersonTypeMenu =
    dialogState.listType === 'responsiblePersonsRaw' || dialogState.listType === 'programmersRaw';

  const sharedDialogMessages: MenuItemDialogMessages = {
    submitSuccessTitle: t(`${dialogState.mode}MenuItemSuccess`),
    submitSuccessMessage: t(`${dialogState.mode}MenuItemSuccess`),
    submitError: t(dialogState.mode === 'add' ? 'postError' : 'patchError'),
    dialogId: `${dialogState.mode}-menu-item-dialog`,
    titleId: `${dialogState.mode}-menu-item-title`,
    descriptionId: `${dialogState.mode}-menu-item-content`,
    closeButtonLabelText: t('closeDialog'),
    dialogHeader: t(`adminFunctions.menus.${dialogState.mode}ItemDialogHeader`),
    dialogInputId: `${dialogState.mode}-menu-item-input`,
  };

  let dialogComponent;
  if (isDeleteDialog) {
    dialogComponent = (
      <DeleteMenuItemDialog
        handleClose={handleClose}
        dialogState={dialogState}
        dialogMessages={sharedDialogMessages}
      />
    );
  } else if (isPersonTypeMenu) {
    dialogComponent = (
      <PersonTypeMenuItemDialog
        handleClose={handleClose}
        dialogState={dialogState}
        dialogMessages={sharedDialogMessages}
      />
    );
  } else {
    dialogComponent = (
      <AddOrEditMenuItemDialog
        handleClose={handleClose}
        dialogState={dialogState}
        dialogMessages={sharedDialogMessages}
      />
    );
  }

  return <>{dialogComponent}</>;
};

export default memo(MenuItemDialog);
