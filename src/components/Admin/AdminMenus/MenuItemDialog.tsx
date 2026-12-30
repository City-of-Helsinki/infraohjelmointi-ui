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
import { Button, ButtonVariant, Dialog, TextArea, TextInput } from 'hds-react';
import { TFunction } from 'i18next';
import { ChangeEvent, FC, memo, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  translationOverrideApi,
  useCreateTranslationLookupItemMutation,
  useSaveTranslationOverridesMutation,
} from '@/api/translationOverrideApi';
import { getListsThunk } from '@/reducers/listsSlice';
import { supportsListDescription, translateListDescription } from '@/utils/optionTranslation';
import {
  ITranslationOverrideRequest,
  TranslationOverrideListType,
} from '@/interfaces/translationOverrideInterfaces';
import type { Language } from '@/i18n/language';

interface ModifyMenuItemDialogProps {
  dialogState: DialogState;
  handleClose: () => void;
  dialogMessages: MenuItemDialogMessages;
}

const getFieldError = (
  t: TFunction<'translation'>,
  submitAttempted: boolean,
  value: string | undefined,
) => {
  if (!submitAttempted) return undefined;
  if (value) return undefined;
  return t('adminFunctions.menus.requiredField');
};

const AddOrEditMenuItemDialog: FC<ModifyMenuItemDialogProps> = ({
  handleClose,
  dialogState,
  dialogMessages,
}) => {
  const { t, i18n } = useTranslation();
  const translationLanguage = (i18n.resolvedLanguage ?? 'fi') as Language;
  const dispatch = useAppDispatch();
  const [createTranslationLookupItem] = useCreateTranslationLookupItemMutation();
  const [saveTranslationOverrides] = useSaveTranslationOverridesMutation();
  const { Header, Content, ActionButtons } = Dialog;
  const [menuItemName, setMenuItemName] = useState<string>(dialogState.value);
  const [menuItemCode, setMenuItemCode] = useState<string>(dialogState.rawValue ?? '');
  const [description, setDescription] = useState<string>('');
  const [submitAttempted, setSubmitAttempted] = useState<boolean>(false);
  const [prevDialogState, setPrevDialogState] = useState(dialogState);
  const editableItemId = dialogState.menuItemId;

  if (prevDialogState !== dialogState) {
    setPrevDialogState(dialogState);
    setMenuItemName(dialogState.value);
    setMenuItemCode(dialogState.rawValue ?? '');
    setDescription(
      supportsListDescription(dialogState.listType)
        ? translateListDescription(t, dialogState.listType, dialogState.rawValue ?? '')
        : '',
    );
  }

  const onSetMenuItemName = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setMenuItemName(e.target.value),
    [],
  );

  const onSaveMenuItemChange = useCallback(async () => {
    setSubmitAttempted(true);
    if (!menuItemName || !dialogState.listType) return;
    if (dialogState.mode === 'add' && !menuItemCode) return;

    const supportsDescription = supportsListDescription(dialogState.listType);
    const trimmedDescription = description.trim();

    if (supportsDescription && !trimmedDescription) return;

    try {
      if (dialogState.mode === 'edit') {
        const overrides: ITranslationOverrideRequest[] = [
          {
            language: translationLanguage,
            target: {
              targetType: 'label' as const,
              listType: dialogState.listType as TranslationOverrideListType,
              itemId: editableItemId,
            },
            content: menuItemName.trim(),
          },
        ];
        if (supportsDescription) {
          overrides.push({
            language: translationLanguage,
            target: {
              targetType: 'description',
              listType: dialogState.listType as TranslationOverrideListType,
              itemId: editableItemId,
            },
            content: trimmedDescription,
          });
        }
        await saveTranslationOverrides({ overrides }).unwrap();

        const rawValue = dialogState.rawValue;
        if (rawValue) {
          i18n.addResourceBundle(
            translationLanguage,
            'translation',
            { option: { [rawValue]: menuItemName.trim() } },
            true,
            true,
          );
          i18n.emit('languageChanged', translationLanguage);
        }

        dispatch(
          translationOverrideApi.util.updateQueryData(
            'getTranslationOverrides',
            translationLanguage,
            (draft) => {
              const listType = dialogState.listType as TranslationOverrideListType;
              draft.listLabels ??= {};
              draft.listLabels[listType] ??= {};
              if (rawValue) draft.listLabels[listType][editableItemId] = menuItemName.trim();

              if (supportsDescription) {
                draft.listDescriptions ??= {};
                draft.listDescriptions[listType] ??= {};
                draft.listDescriptions[listType][editableItemId] = trimmedDescription;
              }
            },
          ),
        );
      } else {
        await createTranslationLookupItem({
          language: translationLanguage,
          listType: dialogState.listType as TranslationOverrideListType,
          code: menuItemCode.trim(),
          label: menuItemName.trim(),
        }).unwrap();
        await dispatch(getListsThunk());
      }
      setMenuItemName('');
      setSubmitAttempted(false);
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
  }, [
    menuItemName,
    menuItemCode,
    description,
    dispatch,
    createTranslationLookupItem,
    saveTranslationOverrides,
    handleClose,
    dialogMessages.submitError,
    dialogMessages.submitSuccessTitle,
    dialogMessages.submitSuccessMessage,
    dialogState.mode,
    dialogState.listType,
    dialogState.rawValue,
    editableItemId,
    translationLanguage,
    i18n,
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
        {dialogState.mode === 'add' && (
          <TextInput
            id={`${dialogMessages.dialogInputId}-code`}
            className="mb-4"
            label={t('adminFunctions.translations.code')}
            value={menuItemCode}
            onChange={(event) => setMenuItemCode(event.target.value)}
            data-testid={`${dialogMessages.dialogInputId}-code`}
            errorText={getFieldError(t, submitAttempted, menuItemCode)}
            invalid={getFieldError(t, submitAttempted, menuItemCode) !== undefined}
            required
          />
        )}
        {dialogState.mode === 'edit' && dialogState.rawValue && (
          <TextInput
            id={`${dialogMessages.dialogInputId}-raw-value`}
            className="mb-4"
            label={t('adminFunctions.translations.code')}
            value={dialogState.rawValue}
            disabled
          />
        )}
        <TextInput
          id={`${dialogMessages.dialogInputId}-value`}
          className="mb-4"
          label={t('adminFunctions.translations.label')}
          value={menuItemName}
          onChange={onSetMenuItemName}
          data-testid={`${dialogMessages.dialogInputId}-value`}
          errorText={getFieldError(t, submitAttempted, menuItemName)}
          invalid={getFieldError(t, submitAttempted, menuItemName) !== undefined}
          required
        />
        {supportsListDescription(dialogState.listType) && (
          <TextArea
            id={`${dialogMessages.dialogInputId}-description`}
            label={t('adminFunctions.translations.description')}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
            errorText={getFieldError(t, submitAttempted, description)}
            invalid={getFieldError(t, submitAttempted, description) !== undefined}
          />
        )}
      </Content>
      <ActionButtons>
        <Button onClick={onSaveMenuItemChange} data-testid="submit-menu-item-button">
          {t('save')}
        </Button>
        <Button
          onClick={() => {
            handleClose();
            setSubmitAttempted(false);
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
  const [submitAttempted, setSubmitAttempted] = useState<boolean>(false);
  const editableItemId = dialogState.menuItemId;
  const [personTypeDialogValues, setPersonTypeDialogValues] = useState<PersonTypeDialogValues>(() =>
    getPersonTypeDialogValues(dialogState, isResponsiblePersonDialog),
  );
  const [prevDialogState, setPrevDialogState] = useState(dialogState);

  if (prevDialogState !== dialogState) {
    setPrevDialogState(dialogState);
    setPersonTypeDialogValues(getPersonTypeDialogValues(dialogState, isResponsiblePersonDialog));
  }

  const onSetMenuItemName = useCallback(
    (value: keyof PersonTypeDialogValues, e: ChangeEvent<HTMLInputElement>) =>
      setPersonTypeDialogValues((prev) => ({
        ...prev,
        [value]: e.target.value,
      })),
    [],
  );

  const onSaveMenuItemChange = useCallback(async () => {
    setSubmitAttempted(true);
    if (!Object.values(personTypeDialogValues).every(Boolean) || !dialogState.listType) return;

    const baseRequest = {
      firstName: personTypeDialogValues.firstName,
      lastName: personTypeDialogValues.lastName,
    };

    const fullRequest = isResponsiblePersonDialog
      ? {
          ...baseRequest,
          email: personTypeDialogValues.email,
          phone: personTypeDialogValues.phone,
          title: personTypeDialogValues.title,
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
      setPersonTypeDialogValues(emptyPersonTypeDialogValues);
      setSubmitAttempted(false);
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
  }, [
    personTypeDialogValues,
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
        <TextInput
          id={`${dialogMessages.dialogInputId}-first-name`}
          label={t('adminFunctions.menus.inputLabel.firstName')}
          value={personTypeDialogValues.firstName}
          onChange={(e) => onSetMenuItemName('firstName', e)}
          data-testid={`${dialogMessages.dialogInputId}-first-name`}
          errorText={getFieldError(t, submitAttempted, personTypeDialogValues.firstName)}
          invalid={
            getFieldError(t, submitAttempted, personTypeDialogValues.firstName) !== undefined
          }
          required
        />
        <TextInput
          id={`${dialogMessages.dialogInputId}-last-name`}
          label={t('adminFunctions.menus.inputLabel.lastName')}
          value={personTypeDialogValues.lastName}
          onChange={(e) => onSetMenuItemName('lastName', e)}
          data-testid={`${dialogMessages.dialogInputId}-last-name`}
          errorText={getFieldError(t, submitAttempted, personTypeDialogValues.lastName)}
          invalid={getFieldError(t, submitAttempted, personTypeDialogValues.lastName) !== undefined}
          required
        />
        {isResponsiblePersonDialog && (
          <>
            <TextInput
              id={`${dialogMessages.dialogInputId}-title`}
              label={t('adminFunctions.menus.inputLabel.title')}
              value={personTypeDialogValues.title}
              onChange={(e) => onSetMenuItemName('title', e)}
              data-testid={`${dialogMessages.dialogInputId}-title`}
              errorText={getFieldError(t, submitAttempted, personTypeDialogValues.title)}
              invalid={
                getFieldError(t, submitAttempted, personTypeDialogValues.title) !== undefined
              }
              required={isResponsiblePersonDialog}
            />
            <TextInput
              id={`${dialogMessages.dialogInputId}-email`}
              label={t('adminFunctions.menus.inputLabel.email')}
              value={personTypeDialogValues.email}
              onChange={(e) => onSetMenuItemName('email', e)}
              data-testid={`${dialogMessages.dialogInputId}-email`}
              errorText={getFieldError(t, submitAttempted, personTypeDialogValues.email)}
              invalid={
                getFieldError(t, submitAttempted, personTypeDialogValues.email) !== undefined
              }
              required={isResponsiblePersonDialog}
            />
            <TextInput
              id={`${dialogMessages.dialogInputId}-phone-number`}
              label={t('adminFunctions.menus.inputLabel.phoneNumber')}
              value={personTypeDialogValues.phone}
              onChange={(e) => onSetMenuItemName('phone', e)}
              data-testid={`${dialogMessages.dialogInputId}-phone-number`}
              errorText={getFieldError(t, submitAttempted, personTypeDialogValues.phone)}
              invalid={
                getFieldError(t, submitAttempted, personTypeDialogValues.phone) !== undefined
              }
              required={isResponsiblePersonDialog}
            />
          </>
        )}
      </Content>
      <ActionButtons>
        <Button onClick={onSaveMenuItemChange} data-testid="submit-person-type-menu-item-button">
          {t('save')}
        </Button>
        <Button
          onClick={() => {
            handleClose();
            setSubmitAttempted(false);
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
