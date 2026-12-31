import { FC, memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ButtonVariant, Card, IconPlusCircle, Table } from 'hds-react';
import { RootState } from '@/store';

import './styles.css';
import { useAppSelector } from '@/hooks/common';
import { IListState } from '@/reducers/listsSlice';
import { IListItem } from '@/interfaces/common';
import { DeleteCell, EditCell, OrderCell } from './AdminMenusTableActionButtons';
import { AdminMenusCardProps } from '@/interfaces/menuItemsInterfaces';
import { IPerson } from '@/interfaces/personsInterfaces';
import { getAdminMenuItemDisplayValue, getPersonTypeDialogValues } from '@/utils/adminMenusUtils';
import TooltipEditor, { TooltipEditorProps } from './TooltipEditor';

const AdminMenusCard: FC<AdminMenusCardProps> = ({
  path,
  listType,
  useUntranslatedValues,
  onEditMenuItem,
  onAddMenuItem,
  onDeleteMenuItem,
}) => {
  const { t } = useTranslation(undefined, { bindI18nStore: 'added' });

  const listOfAvailableItemsForListType = useAppSelector(
    (state: RootState) => state.lists[listType as keyof IListState],
  ) as Array<IListItem | IPerson>;

  const availableRowsList = listOfAvailableItemsForListType.map((item, index) => {
    const value = getAdminMenuItemDisplayValue(t, item, useUntranslatedValues);
    const personTypeDialogValues = getPersonTypeDialogValues(item);

    const rowItem = {
      value,
      id: item.id,
      orderCell: (
        <OrderCell
          rowIndex={index}
          listType={listType}
          rowLength={listOfAvailableItemsForListType.length}
          id={item.id}
          path={path}
        />
      ),
      editCell: (
        <EditCell
          onEditMenuItem={onEditMenuItem}
          value={value}
          path={path}
          id={item.id}
          listType={listType}
          personTypeDialogValues={personTypeDialogValues}
          rawValue={'value' in item ? item.value : undefined}
        />
      ),
      deleteCell: (
        <DeleteCell
          onDeleteMenuItem={onDeleteMenuItem}
          value={value}
          path={path}
          id={item.id}
          listType={listType}
        />
      ),
      order: item.order,
    };
    return rowItem;
  });

  const cols = [
    { key: 'value', headerName: t(`adminFunctions.menus.listType.${listType}`) },
    { key: 'orderCell', headerName: t('order') },
    { key: 'editCell', headerName: t('edit') },
    { key: 'deleteCell', headerName: t('delete') },
  ];

  const tooltipEditors: Record<string, TooltipEditorProps> = {
    categories: {
      name: 'category',
      label: t('adminFunctions.translations.categoryTooltip'),
      tooltipHtml: t('projectForm.categoryTooltip'),
    },
  };

  return (
    <Card
      heading={t(`adminFunctions.menus.listType.${listType}`)}
      data-testid={`admin-menus-card-${listType}`}
      id={`menu-card-${listType}`}
      className="admin-menus-card"
    >
      <div className="admin-menus-card-content">
        {availableRowsList && availableRowsList.length > 0 ? (
          <Table cols={cols} rows={availableRowsList} indexKey="id" renderIndexCol={false} />
        ) : (
          <p>{t('adminFunctions.menus.tableEmptyText')}</p>
        )}
      </div>
      <Button
        variant={ButtonVariant.Secondary}
        role="link"
        onClick={() => {
          onAddMenuItem(path, listType);
        }}
        data-testid={`admin-menus-card-add-row-button-${listType}`}
        iconStart={
          <IconPlusCircle aria-label={t('adminFunctions.addRowButton')} aria-hidden={false} />
        }
      >
        {t('adminFunctions.menus.addRowButton')}
      </Button>

      {tooltipEditors[listType] && <TooltipEditor {...tooltipEditors[listType]} />}
    </Card>
  );
};

export default memo(AdminMenusCard);
