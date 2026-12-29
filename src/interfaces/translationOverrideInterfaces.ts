export type TranslationOverrideListType =
  | 'categories'
  | 'types'
  | 'constructionProcurementMethods'
  | 'staraProcurementReasons'
  | 'projectQualityLevels'
  | 'planningPhases'
  | 'constructionPhases'
  | 'responsibleZones'
  | 'budgetOverrunReasons'
  | 'priorities';

export type TranslationOverrideTarget =
  | {
      targetType: 'label' | 'description';
      listType: TranslationOverrideListType;
      itemId: string;
    }
  | {
      targetType: 'tooltip';
      name: 'category' | 'priority';
    };

export interface ITooltipTextSegment {
  type: 'text' | 'bold';
  text: string;
}

export interface ITooltipParagraph {
  type: 'paragraph';
  children: ITooltipTextSegment[];
}

export interface ITranslationOverrides {
  listLabels?: Record<string, Record<string, string>>;
  listDescriptions?: Record<string, Record<string, string>>;
  selectTooltips?: Record<'category' | 'priority', ITooltipParagraph[]>;
}

export interface ITranslationOverrideRequest {
  language: 'fi' | 'sv';
  target: TranslationOverrideTarget;
  content?: string | ITooltipParagraph[];
  reset?: boolean;
}

export interface ITranslationOverrideBatchRequest {
  overrides: ITranslationOverrideRequest[];
}

export type ITranslationOverrideBatchResponse = ITranslationOverrideResponse[];

export interface ITranslationOverrideResponse {
  language: 'fi' | 'sv';
  target: TranslationOverrideTarget;
  content: string | ITooltipParagraph[] | null;
  updatedAt: string;
}

export interface ITranslationLookupCreateRequest {
  language: 'fi' | 'sv';
  listType: TranslationOverrideListType;
  code: string;
  label: string;
}

export interface ITranslationLookupCreateResponse {
  id: string;
  value: string;
  label: string;
  language: 'fi' | 'sv';
  listType: TranslationOverrideListType;
}
