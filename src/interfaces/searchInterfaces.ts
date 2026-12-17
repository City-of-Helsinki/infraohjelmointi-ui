import { IListItem } from './common';
import { IProject } from './projectInterfaces';

export type ISearchResultsType = 'groups' | 'classes' | 'locations' | 'projects';

export interface ISearchResultPayloadItem {
  id: string;
  name: string;
  path: string;
  type: ISearchResultsType;
  hashTags: Array<IListItem>;
  phase: IListItem | null;
  programmed: boolean | null;
}

export interface IProgrammedProjectSuggestions {
  value: string;
  label: string;
  breadCrumbs: Array<string>;
}

export interface ISearchResultListItem extends Omit<ISearchResultPayloadItem, 'phase'> {
  breadCrumbs: Array<string>;
  phase: string | null;
}

export interface ISearchResultsProject {
  project: IProject;
  path: string;
}

export interface ISearchResultLink {
  defaultLink: string;
  projectFormLink?: string;
}

export interface ISearchResultListItem extends Omit<ISearchResultPayloadItem, 'phase' | 'path'> {
  breadCrumbs: Array<string>;
  phase: string | null;
  links: ISearchResultLink;
}

export interface ISearchResults {
  next: string | null;
  previous: string | null;
  count: number;
  results: Array<ISearchResultPayloadItem>;
}

export interface ISearchRequest {
  params?: string;
  fullPath?: string;
  limit?: string;
  order?: string;
}

export interface ISearchResultsQuery {
  params?: string;
  fullPath?: string;
  limit: SearchLimit;
  order: SearchOrder;
}

export interface IProjectSearchRequest extends Omit<
  ISearchRequest,
  'fullPath' | 'limit' | 'order'
> {
  direct?: boolean;
  programmed?: boolean;
  forcedToFrame?: boolean;
  year?: number;
  fullPath?: string;
}

export type SearchLimit = '10' | '20' | '30';
export type SearchOrder =
  'new' | 'old' | 'project' | 'group' | 'phase' | 'alphabetical' | 'alphabetical_desc';
