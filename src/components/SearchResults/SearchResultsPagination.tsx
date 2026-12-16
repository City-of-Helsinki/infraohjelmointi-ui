import { useAppDispatch, useAppSelector } from '@/hooks/common';
import {
  setActiveSearchRequest,
  selectLastSearchParams,
  selectSearchLimit,
  selectSearchOrder,
} from '@/reducers/searchSlice';
import { Pagination } from 'hds-react';
import { FC, useCallback, useMemo, MouseEvent, useEffect, useState, memo } from 'react';
import './styles.css';

interface ISearchResultsPagination {
  next: string | null;
  previous: string | null;
  count: number;
}

enum ButtonText {
  next = 'Seuraava',
  previous = 'Edellinen',
}

const SearchResultsPagination: FC<ISearchResultsPagination> = ({ next, previous, count }) => {
  const dispatch = useAppDispatch();
  const [searchPage, setSearchPage] = useState(1);
  const searchLimit = useAppSelector(selectSearchLimit);
  const lastSearchParams = useAppSelector(selectLastSearchParams);
  const searchOrder = useAppSelector(selectSearchOrder);

  const pageIndex = useMemo(() => searchPage - 1, [searchPage]);
  const pageHref = useCallback(() => '#', []);
  const pageCount = useMemo(
    () => Math.floor(count / parseInt(searchLimit)) + 1,
    [count, searchLimit],
  );

  const handlePageChange = useCallback((value: number) => {
    setSearchPage(value);
  }, []);

  // Reset pagination every time a new search is done or the order is changed
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- render-phase setState breaks useSelector in React 18.2 (facebook/react#25565)
    setSearchPage(1);
  }, [pageCount, searchOrder]);

  const handleGetSearchResults = useCallback(
    async (event: MouseEvent<HTMLAnchorElement> | MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      const buttonText = event.currentTarget.textContent;

      // Call next url
      if (buttonText === ButtonText.next && next) {
        dispatch(
          setActiveSearchRequest({ fullPath: next, limit: searchLimit, order: searchOrder }),
        );
        handlePageChange(searchPage + 1);
      }
      // Call previous url
      else if (buttonText === ButtonText.previous && previous) {
        dispatch(
          setActiveSearchRequest({ fullPath: previous, limit: searchLimit, order: searchOrder }),
        );
        handlePageChange(searchPage === 0 ? 0 : searchPage - 1);
      }
      // Call by number clicked
      else if (buttonText) {
        const buttonNumber = parseInt(buttonText);
        handlePageChange(buttonNumber);
        dispatch(
          setActiveSearchRequest({
            params: `${lastSearchParams}&page=${buttonNumber}`,
            limit: searchLimit,
            order: searchOrder,
          }),
        );
      }
    },
    [
      next,
      previous,
      dispatch,
      handlePageChange,
      searchPage,
      lastSearchParams,
      searchLimit,
      searchOrder,
    ],
  );

  return (
    <div className="custom-pagination pt-16 pb-4" data-testid="search-results-pagination-container">
      {pageCount > 1 && (
        <Pagination
          data-testid="search-results-pagination"
          language="fi"
          onChange={handleGetSearchResults}
          pageCount={pageCount}
          pageHref={pageHref}
          pageIndex={pageIndex}
          paginationAriaLabel="Search result pagination"
          siblingCount={2}
        />
      )}
    </div>
  );
};

export default memo(SearchResultsPagination);
