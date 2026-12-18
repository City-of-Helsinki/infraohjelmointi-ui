import * as yup from 'yup';
import { IOption } from '@/interfaces/common';
import { requiredMessage } from './yupLocale';

export const requiredText = (label: string) =>
  yup
    .string()
    .label(label)
    .required()
    .test('required', requiredMessage, (value) => Boolean(value?.trim()));

export const requiredOption = (label: string) =>
  yup
    .mixed<IOption>()
    .nullable()
    .label(label)
    .required(requiredMessage)
    .test('required', requiredMessage, (option) => Boolean(option?.value));
