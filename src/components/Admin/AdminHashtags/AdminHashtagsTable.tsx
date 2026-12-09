import { dateStringToMoment } from '@/utils/dates';
import {
  Button,
  ButtonVariant,
  IconCheckCircle,
  IconCheckCircleFill,
  IconCrossCircle,
  IconCrossCircleFill,
  Table,
} from 'hds-react';
import { FC, memo, useCallback } from 'react';
import { IHashTag } from '@/interfaces/hashTagsInterfaces';
import './styles.css';
import { useTranslation } from 'react-i18next';
import { usePatchHashTagMutation } from '@/api/hashTagsApi';
import { TFunction } from 'i18next';

interface IAdminHashtagsTableProps {
  hashtags: Array<IHashTag>;
}

type ArchiveHashtag = (archived: boolean, id: string) => void;

const getArchivedIcon = (archived: boolean, translate: TFunction<'translation', undefined>) => {
  return (
    <div className="archived-icon-container">
      {archived ? (
        <>
          <IconCrossCircleFill color="var(--color-error)" />
          {translate('archived')}
        </>
      ) : (
        <>
          <IconCheckCircleFill color="var(--color-success)" />
          {translate('inUse')}
        </>
      )}
    </div>
  );
};

const getArchiveButton = (
  archived: boolean,
  id: string,
  translate: TFunction<'translation', undefined>,
  archiveHashtag: ArchiveHashtag,
) => {
  return (
    <div className="archived-button-container">
      <Button
        type="button"
        variant={ButtonVariant.Supplementary}
        className="archived-button"
        data-testid={`archive-hashtag-${id}`}
        iconStart={archived ? <IconCheckCircle /> : <IconCrossCircle />}
        onClick={() => archiveHashtag(archived, id)}
      >
        {archived ? translate('restore') : translate('archive')}
      </Button>
    </div>
  );
};

const hashtagColumns = (
  translate: TFunction<'translation', undefined>,
  archiveHashtag: ArchiveHashtag,
) => [
  { key: 'id', headerName: 'id' },
  { key: 'value', headerName: translate('hashtag') },
  {
    key: 'usageCount',
    headerName: translate('projectCount'),
    transform: ({ usageCount }: { usageCount: number }) => {
      return <div className="text-right">{usageCount}</div>;
    },
  },
  {
    key: 'archived',
    headerName: translate('status'),
    transform: ({ archived }: { archived: boolean }) => {
      return getArchivedIcon(archived, translate);
    },
  },
  {
    key: 'createdDate',
    headerName: translate('created'),
    transform: ({ createdDate }: { createdDate: string }) => {
      return <div>{dateStringToMoment(createdDate)}</div>;
    },
  },
  {
    key: 'archive',
    headerName: '',
    transform: ({ archived, id }: { archived: boolean; id: string }) => {
      return getArchiveButton(archived, id, translate, archiveHashtag);
    },
  },
];

const AdminHashtagsTable: FC<IAdminHashtagsTableProps> = ({ hashtags }) => {
  const { t } = useTranslation();
  const [patchHashTag] = usePatchHashTagMutation();

  const archiveHashtag = useCallback<ArchiveHashtag>(
    (archived, id) => {
      patchHashTag({ data: { archived: !archived }, id });
    },
    [patchHashTag],
  );

  return (
    <div className="admin-hashtags-table-container">
      <Table
        cols={hashtagColumns(t, archiveHashtag)}
        rows={hashtags}
        indexKey="id"
        renderIndexCol={false}
        id="admin-hashtags-table"
      />
    </div>
  );
};
export default memo(AdminHashtagsTable);
