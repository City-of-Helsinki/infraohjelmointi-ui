import { ISearchForm } from '@/interfaces/formInterfaces';
import { TFunction } from 'i18next';
import * as yup from 'yup';

export interface ISearchFormValidationContext {
  hkrIdSearchWord: string;
}

export const hkrIdSchema = yup.string().max(5);

export const createSearchFormValidationSchema = (t: TFunction) =>
  yup.object({
    hkrIds: yup
      .array()
      .defined()
      .test('hkr-id-search-word-max', function () {
        const form = this.parent as ISearchForm;
        const context = this.options.context as ISearchFormValidationContext | undefined;
        const searchWord = context?.hkrIdSearchWord ?? '';

        return (
          form.withoutHkrId ||
          hkrIdSchema.isValidSync(searchWord) ||
          this.createError({ message: t('validation.maxLength', { value: 5 }) })
        );
      }),
  }) as unknown as yup.ObjectSchema<ISearchForm, yup.AnyObject, ISearchForm, ''>;
