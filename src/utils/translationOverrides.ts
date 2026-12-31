import i18n from 'i18next';
import translationFI from '@/i18n/fi.json';
import translationSV from '@/i18n/sv.json';
import { IListItem } from '@/interfaces/common';
import {
  ITooltipParagraph,
  ITranslationOverrides,
  TranslationOverrideListType,
} from '@/interfaces/translationOverrideInterfaces';
import {
  getListDescriptionTranslationPath,
  LIST_LABEL_OVERRIDE_NAMESPACE,
  supportsListDescription,
} from './optionTranslation';
import type { Language } from '@/i18n/language';
import { IListState } from '@/reducers/listsSlice';

export const tooltipParagraphsToHtml = (paragraphs: ITooltipParagraph[]): string =>
  paragraphs
    .map(
      (paragraph) =>
        `<p>${paragraph.children
          .map((segment) =>
            segment.type === 'bold' ? `<strong>${segment.text}</strong>` : segment.text,
          )
          .join('')}</p>`,
    )
    .join('');

export const tooltipParagraphsToText = (paragraphs: ITooltipParagraph[]): string =>
  paragraphs
    .map((paragraph) =>
      paragraph.children
        .map((segment) => (segment.type === 'bold' ? `**${segment.text}**` : segment.text))
        .join(''),
    )
    .join('\n');

export const textToTooltipParagraphs = (text: string): ITooltipParagraph[] => {
  const parseLine = (line: string): ITooltipParagraph['children'] => {
    const children: ITooltipParagraph['children'] = [];
    const pattern = /\*\*([^*]+)\*\*/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(line)) !== null) {
      if (match.index > lastIndex) {
        children.push({ type: 'text', text: line.slice(lastIndex, match.index) });
      }
      children.push({ type: 'bold', text: match[1] });
      lastIndex = pattern.lastIndex;
    }
    if (lastIndex < line.length) {
      children.push({ type: 'text', text: line.slice(lastIndex) });
    }
    return children;
  };

  return text
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => ({
      type: 'paragraph',
      children: parseLine(line.trim()),
    }));
};

export const getTooltipValidationError = (paragraphs: ITooltipParagraph[]): string | undefined => {
  if (!paragraphs.length) return 'adminFunctions.translations.tooltipRequired';
  if (paragraphs.length > 30) return 'adminFunctions.translations.tooltipTooManyParagraphs';
  if (paragraphs.some((paragraph) => paragraph.children.length > 100)) {
    return 'adminFunctions.translations.tooltipTooManySegments';
  }
  const text = paragraphs.flatMap((paragraph) => paragraph.children.map((segment) => segment.text));
  if (!text.some((segment) => segment.trim())) {
    return 'adminFunctions.translations.tooltipRequired';
  }
  if (text.some((segment) => /[<>]/.test(segment))) {
    return 'adminFunctions.translations.tooltipHtmlNotAllowed';
  }
  if (text.reduce((length, segment) => length + Array.from(segment).length, 0) > 10000) {
    return 'adminFunctions.translations.tooltipTooLong';
  }
  return undefined;
};

export const htmlTooltipToParagraphs = (html: string): ITooltipParagraph[] => {
  const decodeEntities = (text: string) =>
    text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  const stripTags = (text: string) => text.replace(/<[^<>]*>/g, '');

  const paragraphs = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((match) =>
    decodeEntities(match[1]),
  );
  const lines = paragraphs.length ? paragraphs : [decodeEntities(html)];

  return lines
    .map((line) => {
      const children: ITooltipParagraph['children'] = [];
      const pattern = /<strong>([\s\S]*?)<\/strong>/gi;
      let lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = pattern.exec(line)) !== null) {
        if (match.index > lastIndex) {
          children.push({
            type: 'text',
            text: stripTags(line.slice(lastIndex, match.index)),
          });
        }
        children.push({ type: 'bold', text: stripTags(match[1]) });
        lastIndex = pattern.lastIndex;
      }
      if (lastIndex < line.length) {
        children.push({
          type: 'text',
          text: stripTags(line.slice(lastIndex)),
        });
      }
      return { type: 'paragraph' as const, children };
    })
    .filter((paragraph) => paragraph.children.some((segment) => segment.text.trim()));
};

const setNestedResourceValue = (
  resource: Record<string, unknown>,
  path: string[],
  value: string,
) => {
  const lastSegment = path.at(-1);
  if (lastSegment === undefined) return;

  let currentResource = resource;
  for (const segment of path.slice(0, -1)) {
    const nestedResource = currentResource[segment] as Record<string, unknown> | undefined;
    if (nestedResource) {
      currentResource = nestedResource;
    } else {
      const newResource: Record<string, unknown> = {};
      currentResource[segment] = newResource;
      currentResource = newResource;
    }
  }
  currentResource[lastSegment] = value;
};

export const applyTranslationOverrides = (
  overrides: ITranslationOverrides | undefined,
  lists: IListState,
  language: Language,
) => {
  const locale = language;
  // Reset every language to its base translations, so removed overrides do not linger and an
  // override saved for one language never shows in another through the fallback language.
  (
    [
      ['fi', translationFI],
      ['sv', translationSV],
    ] as const
  ).forEach(([lng, translations]) => {
    i18n.removeResourceBundle(lng, 'translation');
    i18n.addResourceBundle(lng, 'translation', translations, true, true);
  });
  if (!overrides) return;

  const resource: Record<string, unknown> = {};
  const labelResource: Record<string, string> = {};

  // Labels are keyed by item ID so that an override never leaks to other items sharing the
  // same value (items in other lists, or hidden historical copies).
  Object.values(overrides.listLabels ?? {}).forEach((labels) => {
    Object.entries(labels).forEach(([itemId, label]) => {
      if (label) labelResource[itemId] = label;
    });
  });

  Object.entries(overrides.listDescriptions ?? {}).forEach(([listType, descriptions]) => {
    const items = lists[listType as keyof IListState];
    if (!Array.isArray(items)) return;

    items.forEach((item) => {
      if (!('value' in item)) return;
      const description = descriptions[String(item.id)];
      if (!description) return;

      if (!supportsListDescription(listType)) return;
      const path = getListDescriptionTranslationPath(listType, item.value);
      if (path) setNestedResourceValue(resource, path, description);
    });
  });

  if (Object.keys(labelResource).length) resource[LIST_LABEL_OVERRIDE_NAMESPACE] = labelResource;

  if (overrides.selectTooltips?.category) {
    resource.projectForm = {
      categoryTooltip: tooltipParagraphsToHtml(overrides.selectTooltips.category),
    };
  }
  if (overrides.selectTooltips?.priority) {
    resource.projectForm = {
      ...(resource.projectForm as Record<string, unknown>),
      priorityTooltip: tooltipParagraphsToHtml(overrides.selectTooltips.priority),
    };
  }

  if (Object.keys(resource).length) {
    i18n.addResourceBundle(locale, 'translation', resource, true, true);
  }
};

export const findListItemById = (
  listType: TranslationOverrideListType,
  itemId: string,
  lists: IListState,
): IListItem | undefined => {
  const items = lists[listType as keyof IListState];
  return Array.isArray(items)
    ? (items.find((item) => 'value' in item && String(item.id) === itemId) as IListItem | undefined)
    : undefined;
};
