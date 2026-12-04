export const adminFunctions = [
  'hashtags',
  'menus',
  'auditlog',
  'financialstatements',
  'forcedtoframestate',
  'personaldataretention',
] as const;

export type AdminFunctionType = (typeof adminFunctions)[number];

export interface IAppStateValue {
  id: string;
  name: string;
  value: boolean;
  updatedDate: string;
}

export interface IAppStateValueRequest {
  name: string;
  value: boolean;
  id?: string;
}

export interface IForcedToFrameState {
  id: string;
  isOpen: boolean;
  lastModified: string;
}

export interface IForcedToFrameDataUpdated {
  id: string;
  hasBeenMoved: boolean;
  lastModified: string;
}

export interface IAppStateValues {
  forcedToFrameState: IForcedToFrameState;
  forcedToFrameDataUpdated: IForcedToFrameDataUpdated;
}
