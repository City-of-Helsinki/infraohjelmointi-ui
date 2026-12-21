import * as yup from 'yup';
import { IOption } from '@/interfaces/common';
import { requiredMessage } from './yupLocale';

export const requiredText = (label: string, message?: string) =>
  yup
    .string()
    .label(label)
    .required(message ?? requiredMessage)
    .test('required', message ?? requiredMessage, (value) => Boolean(value?.trim()));

export const requiredOption = (label: string) =>
  yup
    .mixed<IOption>()
    .nullable()
    .label(label)
    .required(requiredMessage)
    .test('required', requiredMessage, (option) => Boolean(option?.value));
