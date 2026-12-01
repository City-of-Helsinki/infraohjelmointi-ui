import { IProjectProgrammeLinkFormItem } from '@/interfaces/projectProgrammeInterfaces';

export const EMPTY_PDF_VALUE = '-';

export function formatPdfValue(value: unknown): string {
  if (value === null || value === undefined) {
    return EMPTY_PDF_VALUE;
  }
  if (typeof value === 'string') {
    return value.trim() || EMPTY_PDF_VALUE;
  }
  if (typeof value === 'number') {
    return String(value);
  }
  if (typeof value === 'object' && 'name' in value) {
    return formatPdfValue((value as { name?: unknown }).name);
  }
  return EMPTY_PDF_VALUE;
}

export function getPdfLinks(
  links?: IProjectProgrammeLinkFormItem[] | null,
): IProjectProgrammeLinkFormItem[] {
  return (links ?? [])
    .filter((link) => !!link.value?.trim())
    .map((link) => ({ ...link, value: link.value.trim() }));
}

export function getProjectProgrammePdfFileName(
  baseName: string,
  projectName: string | null | undefined,
  date: string,
): string {
  const parts = [baseName, projectName?.trim(), date].filter(Boolean) as string[];
  const safeName = parts
    .join('_')
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_');
  return `${safeName}.pdf`;
}
