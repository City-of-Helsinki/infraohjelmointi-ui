import { useAppDispatch, useAppSelector } from '@/hooks/common';
import { IOption } from '@/interfaces/common';
import { SearchLimit } from '@/interfaces/searchInterfaces';
import {
  setActiveSearchRequest,
  selectLastSearchParams,
  selectSearchLimit,
  selectSearchOrder,
  setSearchLimit,
} from '@/reducers/searchSlice';
import { Option, Select } from 'hds-react';
import { FC, memo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

interface ISearchLimitDropdownProps {
  resultLength: number;
}

const SearchLimitDropdown: FC<ISearchLimitDropdownProps> = ({ resultLength }) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const searchLimit = useAppSelector(selectSearchLimit);
  const searchOrder = useAppSelector(selectSearchOrder);
  const lastSearchParams = useAppSelector(selectLastSearchParams);

  const limits: Array<IOption> = [
    { label: '10', value: '10' },
    { label: '20', value: '20' },
    { label: '30', value: '30' },
  ];

  const handleLimitChange = useCallback(
    (_: Option[], clickedOption: Option) => {
      const limit = clickedOption.value as SearchLimit;
      dispatch(setSearchLimit(limit));
      dispatch(setActiveSearchRequest({ params: lastSearchParams, limit, order: searchOrder }));
    },
    [dispatch, lastSearchParams, searchOrder],
  );

  const selectedLimit = limits[limits.findIndex((limit) => limit.value === searchLimit)].value;

  return (
    <div className="limit-dropdown-container">
      <span>
        <b>{`${resultLength} `}</b>
        {t('resultsForSearch')}
      </span>
      {resultLength > 0 && (
        <>
          <Select
            value={selectedLimit}
            options={limits}
            className="custom-select limit-dropdown"
            onChange={handleLimitChange}
            texts={{ label: '' }}
            style={{ width: '100px' }}
          />
          <span>kpl sivulla</span>
        </>
      )}
    </div>
  );
};

export default memo(SearchLimitDropdown);
