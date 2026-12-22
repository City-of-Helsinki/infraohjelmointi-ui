import { IHashTagPostError, usePostHashTagMutation } from '@/api/hashTagsApi';
import { IError } from '@/interfaces/common';
import { getErrorText } from '@/utils/validation';
import { Button, ButtonVariant, Dialog, TextInput } from 'hds-react';
import { FC, memo, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { requiredText } from '@/utils/yupValidation';
import { yupResolver } from '@hookform/resolvers/yup';
import { Controller, Resolver, useForm } from 'react-hook-form';
import * as yup from 'yup';

const titleId = 'add-hashtag-title';
const descriptionId = 'add-hashtag-content';

interface IAddHashtagFormValues {
  hashtagName: string;
}

interface IAddhashtagDialogProps {
  isOpen: boolean;
  onToggleAddHashtagDialog: () => void;
}

const AddHashtagDialog: FC<IAddhashtagDialogProps> = ({ isOpen, onToggleAddHashtagDialog }) => {
  const { t } = useTranslation();
  const { Header, Content, ActionButtons } = Dialog;
  const [postHashTag, { error, reset }] = usePostHashTagMutation();
  const addHashtagSchema = useMemo(
    () =>
      yup.object({
        hashtagName: requiredText('hashtagName').max(
          100,
          t('validation.maxLength', { value: 100 }),
        ),
      }),
    [t],
  );
  const {
    control,
    handleSubmit,
    clearErrors,
    reset: resetForm,
    formState: { errors },
  } = useForm<IAddHashtagFormValues>({
    defaultValues: { hashtagName: '' },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    resolver: yupResolver(addHashtagSchema, { strict: true }) as Resolver<IAddHashtagFormValues>,
  });

  const fieldError = (error as IHashTagPostError | undefined)?.data as IError;
  const errorText = errors.hashtagName
    ? errors.hashtagName.message || t('validation.required', { field: t('hashtagName') })
    : getErrorText('value', fieldError, t);

  const onClose = useCallback(() => {
    reset();
    clearErrors();
    onToggleAddHashtagDialog();
  }, [clearErrors, reset, onToggleAddHashtagDialog]);

  const onAddHashtag = useCallback(
    async ({ hashtagName }: IAddHashtagFormValues) => {
      try {
        await postHashTag({ value: hashtagName }).unwrap();
        resetForm({ hashtagName: '' });
        onClose();
      } catch {
        // Field errors and toasts are handled by the mutation
      }
    },
    [onClose, postHashTag, resetForm],
  );

  return (
    <>
      <Dialog
        id="add-hashtag-dialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        isOpen={isOpen}
        close={onClose}
        closeButtonLabelText="Close add hashtag dialog"
      >
        <Header id={titleId} title={t('addHashTag')} />
        <Content>
          <Controller
            name="hashtagName"
            control={control}
            render={({ field }) => (
              <TextInput
                id="hashtag-name-input"
                label={t('hashtagName')}
                value={field.value}
                onChange={(event) => {
                  reset();
                  field.onChange(event);
                }}
                onBlur={field.onBlur}
                data-testid="hashtag-name-input"
                errorText={errorText}
                invalid={errorText !== ''}
              />
            )}
          />
        </Content>
        <ActionButtons>
          <Button onClick={handleSubmit(onAddHashtag)} data-testid="submit-hashtag-button">
            {t('save')}
          </Button>
          <Button onClick={onClose} variant={ButtonVariant.Secondary}>
            {t('cancel')}
          </Button>
        </ActionButtons>
      </Dialog>
    </>
  );
};

export default memo(AddHashtagDialog);
