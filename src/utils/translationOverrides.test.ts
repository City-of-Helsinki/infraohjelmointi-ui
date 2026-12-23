import { describe, expect, it } from 'vitest';
import i18n from 'i18next';
import { setupStore } from '@/store';
import {
  applyTranslationOverrides,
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
