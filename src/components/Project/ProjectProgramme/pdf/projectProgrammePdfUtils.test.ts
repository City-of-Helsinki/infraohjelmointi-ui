import {
  EMPTY_PDF_VALUE,
  formatPdfValue,
  getPdfLinks,
  getProjectProgrammePdfFileName,
} from './projectProgrammePdfUtils';
import { getFieldsForSection } from '../sections/projectProgrammeSectionFields';
import { BASIC_INFO_BRIEF_FIELDS, BASIC_INFO_FULL_FIELDS } from '../sections/BasicInfoSection';
import { toSafeUrl } from '@/utils/urlUtils';

describe('projectProgrammePdfUtils', () => {
  it('formats empty values as a dash', () => {
    expect(formatPdfValue(null)).toBe(EMPTY_PDF_VALUE);
    expect(formatPdfValue(undefined)).toBe(EMPTY_PDF_VALUE);
    expect(formatPdfValue('   ')).toBe(EMPTY_PDF_VALUE);
    expect(formatPdfValue({ name: null })).toBe(EMPTY_PDF_VALUE);
  });

  it('formats strings, numbers and named objects', () => {
    expect(formatPdfValue(' Keskinen ')).toBe('Keskinen');
    expect(formatPdfValue(12)).toBe('12');
    expect(formatPdfValue({ name: 'Kallio' })).toBe('Kallio');
  });

  it('returns only non-empty links', () => {
    expect(getPdfLinks([{ value: 'https://a.fi' }, { value: ' ' }, { value: '' }])).toEqual([
      { value: 'https://a.fi' },
    ]);
    expect(getPdfLinks(null)).toEqual([]);
  });

  it('only enables the same safe links as construction handover', () => {
    expect(toSafeUrl('www.news.com')).toBeNull();
    expect(toSafeUrl('ftp://example.com')).toBeNull();
    expect(toSafeUrl('javascript:alert(1)')).toBeNull();
    expect(toSafeUrl('https://example.com')).toBe('https://example.com/');
    expect(toSafeUrl('pw:some-link')).toBe('pw:some-link');
  });

  it('builds a safe file name', () => {
    expect(getProjectProgrammePdfFileName('Hankeohjelma', 'Puisto / Kallio: 2', '2026-10-05')).toBe(
      'Hankeohjelma_Puisto_Kallio_2_2026-10-05.pdf',
    );
    expect(getProjectProgrammePdfFileName('Hankeohjelma', '', '2026-10-05')).toBe(
      'Hankeohjelma_2026-10-05.pdf',
    );
  });
});

describe('getFieldsForSection', () => {
  it('uses brief or full basic info fields depending on programme type', () => {
    const briefFieldNames = BASIC_INFO_BRIEF_FIELDS.map(({ field }) => field);
    expect(getFieldsForSection('basicInfo', { briefProjectProgramme: true })).toEqual(
      briefFieldNames,
    );
    expect(getFieldsForSection('basicInfo', undefined)).toEqual(briefFieldNames);
    expect(getFieldsForSection('basicInfo', { briefProjectProgramme: false })).toEqual(
      BASIC_INFO_FULL_FIELDS.map(({ field }) => field),
    );
  });

  it('returns field names for other sections', () => {
    expect(getFieldsForSection('maintenanceNeeds')).toEqual(['maintenanceNeeds']);
  });
});
