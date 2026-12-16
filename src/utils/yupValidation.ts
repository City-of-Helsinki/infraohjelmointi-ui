import * as yup from 'yup';
import { IOption } from '@/interfaces/common';
import { requiredMessage } from './yupLocale';

export const requiredOption = (label: string) =>
  yup
    .mixed<IOption>()
    .nullable()
    .label(label)
    .required(requiredMessage)
    .test('required', requiredMessage, (option) => Boolean(option?.value));
