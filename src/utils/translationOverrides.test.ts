import { describe, expect, it } from 'vitest';
import i18n from 'i18next';
import { setupStore } from '@/store';
import { translateListItem } from './optionTranslation';
import {
  applyTranslationOverrides,
  getTooltipValidationError,
  htmlTooltipToParagraphs,
  textToTooltipParagraphs,
  tooltipParagraphsToText,
} from './translationOverrides';

beforeAll(async () => {
  await i18n.init({ fallbackLng: 'fi', resources: {} });
});

describe('translation tooltip formatting', () => {
  it('converts HTML strong text to markdown for editing', () => {
    const paragraphs = htmlTooltipToParagraphs(
      '<p><strong>K1</strong> = Essential project</p><p><strong>K2</strong> = Critical project</p>',
    );

    expect(tooltipParagraphsToText(paragraphs)).toBe(
      '**K1** = Essential project\n**K2** = Critical project',
    );
  });

  it('converts markdown bold text to backend bold segments', () => {
    const paragraphs = textToTooltipParagraphs('**K1** = Essential project\nNormal text');

    expect(paragraphs).toEqual([
      {
        type: 'paragraph',
        children: [
          { type: 'bold', text: 'K1' },
          { type: 'text', text: ' = Essential project' },
        ],
      },
      {
        type: 'paragraph',
        children: [{ type: 'text', text: 'Normal text' }],
      },
    ]);
  });

  it.each([
    ['', 'adminFunctions.translations.tooltipRequired'],
    ['\n  \n', 'adminFunctions.translations.tooltipRequired'],
    ['** **', 'adminFunctions.translations.tooltipRequired'],
    [Array(31).fill('text').join('\n'), 'adminFunctions.translations.tooltipTooManyParagraphs'],
    ['**x**y'.repeat(50) + '**x**', 'adminFunctions.translations.tooltipTooManySegments'],
    ['Text <tag>', 'adminFunctions.translations.tooltipHtmlNotAllowed'],
    ['x'.repeat(10001), 'adminFunctions.translations.tooltipTooLong'],
  ])('validates tooltip content before saving', (text, error) => {
    expect(getTooltipValidationError(textToTooltipParagraphs(text))).toBe(error);
  });

  it('accepts content at the API limits, counting Unicode characters like the backend', () => {
    expect(
      getTooltipValidationError(textToTooltipParagraphs(Array(30).fill('text').join('\n'))),
    ).toBeUndefined();
    expect(getTooltipValidationError(textToTooltipParagraphs('**x**y'.repeat(50)))).toBeUndefined();
    expect(getTooltipValidationError(textToTooltipParagraphs('a'.repeat(10000)))).toBeUndefined();
    expect(getTooltipValidationError(textToTooltipParagraphs('a'.repeat(10001)))).toBe(
      'adminFunctions.translations.tooltipTooLong',
    );
  });
});

describe('translation description overrides', () => {
  it('applies priority descriptions to the priority tooltip translations', () => {
    const lists = {
      ...setupStore().getState().lists,
      priorities: [{ id: 'priority-high', value: 'high' }],
    };

    applyTranslationOverrides(
      { listDescriptions: { priorities: { 'priority-high': 'Custom high priority description' } } },
      lists,
      'fi',
    );

    expect(i18n.getResource('fi', 'translation', 'tooltips.priority.high')).toBe(
      'Custom high priority description',
    );
  });
});

describe('translation label overrides', () => {
  const lists = {
    ...setupStore().getState().lists,
    constructionPhases: [{ id: 'construction-phase-id', value: 'construction' }],
    phases: [{ id: 'phase-id', value: 'construction' }],
  };
  const tFi = i18n.getFixedT('fi');
  const tSv = i18n.getFixedT('sv');

  it('applies a label only to the overridden item, not to other items with the same value', () => {
    applyTranslationOverrides(
      { listLabels: { constructionPhases: { 'construction-phase-id': 'Custom label' } } },
      lists,
      'fi',
    );

    expect(translateListItem(tFi, lists.constructionPhases[0])).toBe('Custom label');
    expect(translateListItem(tFi, lists.phases[0])).toBe('Rakentaminen');
    expect(translateListItem(tFi, { id: 'hidden-copy-id', value: 'construction' })).toBe(
      'Rakentaminen',
    );
  });

  it('does not show an override in another language', () => {
    applyTranslationOverrides(
      { listLabels: { constructionPhases: { 'construction-phase-id': 'Custom label' } } },
      lists,
      'fi',
    );
    applyTranslationOverrides(undefined, lists, 'sv');

    expect(translateListItem(tSv, lists.constructionPhases[0])).not.toBe('Custom label');
  });

  it('removes a label override when it is no longer returned', () => {
    applyTranslationOverrides(
      { listLabels: { constructionPhases: { 'construction-phase-id': 'Custom label' } } },
      lists,
      'fi',
    );
    applyTranslationOverrides({}, lists, 'fi');

    expect(translateListItem(tFi, lists.constructionPhases[0])).toBe('Rakentaminen');
  });
});
