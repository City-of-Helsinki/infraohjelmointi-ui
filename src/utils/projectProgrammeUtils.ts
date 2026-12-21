import { IProjectProgrammeForm } from '@/interfaces/projectProgrammeInterfaces';
import { FieldPath } from 'react-hook-form';

export function getFieldPropsForProjectProgrammeForm(name: FieldPath<IProjectProgrammeForm>) {
  const fieldName = name.split('.').at(-1) ?? name;

  return {
    name,
    label: `projectProgrammeForm.${fieldName}`,
  };
}

export function getRequiredFieldNames(
  fields: readonly { field: string; required?: boolean }[],
): string[] {
  return fields.filter((field) => field.required ?? true).map((field) => field.field);
}
