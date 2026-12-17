import { IClass } from '@/interfaces/classInterfaces';
import { ISearchResultListItem, ISearchResultPayloadItem } from '@/interfaces/searchInterfaces';
import { selectAllPlanningClasses } from '@/reducers/classSlice';
import { selectActiveSearchRequest } from '@/reducers/searchSlice';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetSearchResultsQuery } from '@/api/searchApi';
import { useMemo } from 'react';
import { useAppSelector } from './common';
import { ILocation } from '@/interfaces/locationInterfaces';
import { selectPlanningDistricts } from '@/reducers/locationSlice';

const buildBreadCrumbs = (
  path: string,
  classes: Array<IClass>,
  districts: Array<ILocation>,
): Array<string> => {
  const searchParamObject = Object.fromEntries(new URLSearchParams(path).entries());
  const ids = Object.values(searchParamObject).map((v) => v);

  const breadCrumbs = ids.map(
    (p) => classes.find((c) => c.id === p)?.name ?? districts.find((d) => d.id === p)?.name ?? '',
  );

  return breadCrumbs;
};

const buildLinks = (
  r: ISearchResultPayloadItem,
): { defaultLink: string; projectFormLink?: string } => {
  const linkForProgrammedProject = `/planning/?${r.path}&project=${r.id}`;
  const linkForGroup = `/planning?${r.path}&group=${r.id}`;
  const linkToProjectForm = `/project/${r.id}/basics`;
  const fallBackLink = `/planning/?${r.path}`;

  let defaultLink;

  switch (r.type) {
    case 'projects':
      defaultLink = r.programmed ? linkForProgrammedProject : linkToProjectForm;
      break;

    case 'groups':
      defaultLink = linkForGroup;
      break;

    default:
      defaultLink = fallBackLink;
  }

  const projectFormLink = r.type === 'projects' ? linkToProjectForm : undefined;

  return { defaultLink, projectFormLink };
};

const buildSearchResultsList = (
  searchResults: Array<ISearchResultPayloadItem>,
  classes: Array<IClass>,
  districts: Array<ILocation>,
): Array<ISearchResultListItem> => {
  const parsedResults = searchResults.map((r) => {
    return {
      ...r,
      phase: r.phase?.value ?? null,
      breadCrumbs: buildBreadCrumbs(r.path, classes, districts),
      links: buildLinks(r),
    };
  });

  return parsedResults;
};

/**
 * Builds a list of ISearchResultListItems to be used for displayed search results in the
 * SearchResultsView.
 *
 * @returns a list of ISearchResultListItems
 */
const useSearchResultsList = () => {
  const classes = useAppSelector(selectAllPlanningClasses);
  const districts = useAppSelector(selectPlanningDistricts);
  const activeSearchRequest = useAppSelector(selectActiveSearchRequest);
  const { data, isLoading } = useGetSearchResultsQuery(activeSearchRequest ?? skipToken);
  // With skipToken RTK Query still returns the last fetched data, so drop it once the search is cleared
  const { results, next, previous, count } = (activeSearchRequest && data) || {
    results: [],
    next: null,
    previous: null,
    count: 0,
  };
  const searchResultsList = useMemo<Array<ISearchResultListItem>>(
    () => (results ? buildSearchResultsList(results, classes, districts) : []),
    [classes, districts, results],
  );

  return { searchResultsList, next, previous, count, isLoading };
};

export default useSearchResultsList;
