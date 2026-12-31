import { TFunction } from 'i18next';
import type { TranslationOverrideListType } from '@/interfaces/translationOverrideInterfaces';

const missingTranslation = '\u0000';

const translateOrOriginal = (t: TFunction, key: string, original: string): string => {
  const translation = t(key, { defaultValue: missingTranslation, nsSeparator: false });
  return translation === missingTranslation ? original : translation;
};

const categoryDescriptionKey = (name: string) => {
  const match = /^K5\.(\d)$/.exec(name);
  return match ? `K5${match[1]}` : name;
};

const listDescriptionTranslationPaths: Partial<
  Record<TranslationOverrideListType, (name: string) => string[]>
> = {
  categories: (name) => ['projectData', 'category', categoryDescriptionKey(name)],
  priorities: (name) => ['tooltips', 'priority', name.toLowerCase()],
};

export const getListDescriptionTranslationPath = (
  listType: TranslationOverrideListType,
  name: string,
): string[] | undefined => {
  if (!Object.hasOwn(listDescriptionTranslationPaths, listType)) {
    return undefined;
  }
  return listDescriptionTranslationPaths[listType]?.(name);
};

export const supportsListDescription = (
  listType?: string,
): listType is TranslationOverrideListType =>
  !!listType && Object.hasOwn(listDescriptionTranslationPaths, listType);

export const translateListDescription = (
  t: TFunction,
  listType: TranslationOverrideListType,
  name: string,
  fallback = name,
): string => {
  const path = getListDescriptionTranslationPath(listType, name);
  return path ? translateOrOriginal(t, path.join('.'), fallback) : fallback;
};

export const translateOption = (t: TFunction, value: string): string =>
  translateOrOriginal(t, `option.${value}`, value);

export const LIST_LABEL_OVERRIDE_NAMESPACE = 'listLabelOverride';

export const getListLabelOverrideKey = (itemId: string) =>
  `${LIST_LABEL_OVERRIDE_NAMESPACE}.${itemId}`;

export const translateListItem = (
  t: TFunction,
  item: { id?: string | null; value: string },
): string => {
  if (item.id) {
    const key = getListLabelOverrideKey(item.id);
    const override = t(key, { defaultValue: missingTranslation, nsSeparator: false });
    if (override !== missingTranslation && override !== key) return override;
  }
  return translateOption(t, item.value);
};

export const translateCategoryDescription = (t: TFunction, name: string, fallback = name): string =>
  translateListDescription(t, 'categories', name, fallback);
