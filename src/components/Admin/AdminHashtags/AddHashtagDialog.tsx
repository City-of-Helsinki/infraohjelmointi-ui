import { IHashTagPostError, usePostHashTagMutation } from '@/api/hashTagsApi';
import { IError } from '@/interfaces/common';
import { getErrorText } from '@/utils/validation';
import { Button, ButtonVariant, Dialog, TextInput } from 'hds-react';
import { ChangeEvent, FC, memo, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

const titleId = 'add-hashtag-title';
const descriptionId = 'add-hashtag-content';

interface IAddhashtagDialogProps {
  isOpen: boolean;
  onToggleAddHashtagDialog: () => void;
}

const AddHashtagDialog: FC<IAddhashtagDialogProps> = ({ isOpen, onToggleAddHashtagDialog }) => {
  const { t } = useTranslation();
  const { Header, Content, ActionButtons } = Dialog;
  const [hashtagName, setHashtagName] = useState('');
  const [postHashTag, { error, reset }] = usePostHashTagMutation();

  const fieldError = (error as IHashTagPostError | undefined)?.data as IError;

  const onSetHashtagName = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      reset();
      setHashtagName(e.target.value);
    },
    [reset],
  );

  const onClose = useCallback(() => {
    reset();
    onToggleAddHashtagDialog();
  }, [reset, onToggleAddHashtagDialog]);

  const onAddHashtag = useCallback(async () => {
    if (!hashtagName) {
      return;
    }
    try {
      await postHashTag({ value: hashtagName }).unwrap();
      setHashtagName('');
      onClose();
    } catch {
      // Field errors and toasts are handled by the mutation
    }
  }, [hashtagName, postHashTag, onClose]);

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
          <TextInput
            id="hashtag-name-input"
            label={t('hashtagName')}
            value={hashtagName}
            onChange={onSetHashtagName}
            data-testid="hashtag-name-input"
            errorText={getErrorText('value', fieldError, t)}
            invalid={getErrorText('value', fieldError, t) !== ''}
          />
        </Content>
        <ActionButtons>
          <Button onClick={onAddHashtag} data-testid="submit-hashtag-button">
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
