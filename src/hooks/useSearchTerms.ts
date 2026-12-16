import { FreeSearchFormObject, IOption } from '@/interfaces/common';
import { ISearchForm } from '@/interfaces/formInterfaces';
import {
  clearSearchState,
  selectSearchLimit,
  selectSearchOrder,
  initialSearchForm,
  selectSubmittedSearchForm,
  setActiveSearchRequest,
  setLastSearchParams,
  setSubmittedSearchForm,
} from '@/reducers/searchSlice';
import buildSearchParams from '@/utils/buildSearchParams';
import { TFunction } from 'i18next';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from './common';

interface ISearchTerm {
  value: string;
  id: string;
  type: string;
}

const getFreeSearchTerms = (value: FreeSearchFormObject): Array<ISearchTerm> => {
  const searchTerms = [];
  for (const freeSearchValue of Object.values(value)) {
    switch (freeSearchValue.type) {
      case 'groups':
      case 'projects':
      case 'hashtags':
        searchTerms.push({
          value: freeSearchValue.label,
          type: 'freeSearchParams',
          id: freeSearchValue.value,
        });
        break;
      default:
        break;
    }
  }
  return searchTerms;
};

/**
 * Build a search param with all the choices from the search form
 *
 * @param form (ISearchForm)
 * @param translate (i18next translate function)
 * @returns a list of ISearchTerm
 */
const getSearchTerms = (
  form: ISearchForm,
  translate: TFunction<'translation', undefined>,
): Array<ISearchTerm> => {
  const searchTerms = [];
  for (const [key, value] of Object.entries(form)) {
    switch (key) {
      case 'masterClass':
      case 'class':
      case 'subClass':
      case 'district':
      case 'division':
      case 'subDivision':
        value.forEach((v: IOption) => {
          const termLabel = translate(`searchTag.${key}`);
          searchTerms.push({
            value: `${termLabel}: ${v.label}`,
            type: key,
            id: v.value,
          });
        });
        break;
      case 'programmedYes':
      case 'programmedNo':
        value &&
          searchTerms.push({ value: translate(`searchTag.${key}`), type: key, id: value.value });
        break;
      case 'programmedYearMin':
      case 'programmedYearMax':
      case 'phase':
      case 'personPlanning':
      case 'personConstruction':
      case 'category':
        value.value && searchTerms.push({ value: value.label, type: key, id: value.value });
        break;
      case 'freeSearchParams':
        searchTerms.push(...getFreeSearchTerms(value as FreeSearchFormObject));
        break;
      case 'hkrIds':
        for (const hkrId of value) {
          searchTerms.push({ value: hkrId, type: key, id: hkrId });
        }
        break;
      case 'withoutHkrId':
        value &&
          searchTerms.push({ value: translate('searchTag.withoutHkrId'), type: key, id: key });
        break;
      default:
        break;
    }
  }
  return searchTerms;
};

/**
 * Takes a ISearchForm and returns an updated ISearchForm, deleting the given search term.
 *
 * @param searchForm (ISearchForm)
 * @param term
 * @returns ISearchForm
 */
const deleteSearchFormValue = (searchForm: ISearchForm, term: ISearchTerm): ISearchForm => {
  const { type, value, id } = term;
  const form = { ...searchForm };
  const removeFreeSearchParam = (value: string, form: FreeSearchFormObject) => {
    const { [value]: _, ...next } = form;
    return next;
  };

  switch (type) {
    case 'masterClass':
    case 'class':
    case 'subClass':
    case 'district':
    case 'division':
    case 'subDivision':
      form[type] = searchForm[type].filter((v) => v.value !== id);
      break;
    case 'programmedYes':
    case 'programmedNo':
    case 'programmedYearMin':
    case 'programmedYearMax':
    case 'phase':
    case 'personPlanning':
    case 'personConstruction':
    case 'category':
      (form[type] as string | boolean | IOption) = initialSearchForm[type];
      break;
    case 'freeSearchParams':
      form[type] = removeFreeSearchParam(value, form[type] as FreeSearchFormObject);
      break;
    case 'hkrIds':
      form[type] = searchForm[type].filter((v) => v !== value);
      break;
    case 'withoutHkrId':
      form.withoutHkrId = false;
      break;
  }
  return form;
};

/**
 * Listens to search form in redux and returns all chosen terms that the search is filtered by. Also
 * returns functions for deleting a single search term or all at once. Deleting a term will fetch
 * the results again with updated params.
 *
 * @returns searchTerms, deleteTerm, deleteAllTerms
 */
const useSearchTerms = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const submittedForm = useAppSelector(selectSubmittedSearchForm);
  const searchLimit = useAppSelector(selectSearchLimit);
  const searchOrder = useAppSelector(selectSearchOrder);
  const searchTerms = useMemo(() => getSearchTerms(submittedForm, t), [submittedForm, t]);

  const deleteTerm = useCallback(
    async (term: ISearchTerm) => {
      const formAfterDelete = deleteSearchFormValue(submittedForm, term);
      const searchParams = buildSearchParams(formAfterDelete);
      if (searchParams) {
        dispatch(
          setActiveSearchRequest({ params: searchParams, limit: searchLimit, order: searchOrder }),
        );
        dispatch(setSubmittedSearchForm(formAfterDelete));
        dispatch(setLastSearchParams(searchParams));
      } else {
        dispatch(clearSearchState());
      }
    },
    [dispatch, searchLimit, searchOrder, submittedForm],
  );

  const deleteAllTerms = useCallback(() => {
    dispatch(clearSearchState());
  }, [dispatch]);

  return { searchTerms, deleteTerm, deleteAllTerms };
};

export default useSearchTerms;
