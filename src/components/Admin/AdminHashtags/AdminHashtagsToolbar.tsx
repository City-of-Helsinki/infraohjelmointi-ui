import { Button } from 'hds-react';
import HdsSearchInput from '@/components/shared/HdsSearchInput';
import { FC, memo } from 'react';
import { useTranslation } from 'react-i18next';

interface IAdminHashtagsToolbar {
  onSetSearchWord: (value: string) => void;
  onToggleAddHashtagDialog: () => void;
  isAddDisabled?: boolean;
}

const AdminHashtagsToolbar: FC<IAdminHashtagsToolbar> = ({
  onSetSearchWord,
  onToggleAddHashtagDialog,
  isAddDisabled,
}) => {
  const { t } = useTranslation();
  return (
    <div className="admin-hashtags-toolbar" data-testid="admin-hashtags-toolbar">
      <Button
        className="add-hashtag-button"
        data-testid="add-hashtag-button"
        onClick={onToggleAddHashtagDialog}
        disabled={isAddDisabled}
      >
        {t('addHashTag')}
      </Button>
      <HdsSearchInput
        className="admin-hashtags-search"
        label={t('searchHashtag')}
        searchButtonAriaLabel={t('searchHashtag') ?? ''}
        onChange={onSetSearchWord}
        onSubmit={onSetSearchWord}
      />
    </div>
  );
};

export default memo(AdminHashtagsToolbar);
