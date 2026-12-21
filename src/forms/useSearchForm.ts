import { ISearchForm } from '@/interfaces/formInterfaces';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Resolver, useForm } from 'react-hook-form';
import { useAppDispatch, useAppSelector } from '../hooks/common';
import { initialSearchForm, selectSearchForm, setSearchForm } from '@/reducers/searchSlice';
import useMultiClassOptions from '@/hooks/useMultiClassOptions';
import useMultiLocationOptions from '@/hooks/useMultiLocationOptions';
import isEqual from 'lodash/isEqual';
import { IOption } from '@/interfaces/common';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useTranslation } from 'react-i18next';
import {
  createSearchFormValidationSchema,
  ISearchFormValidationContext,
} from './searchFormValidationSchema';

const useSearchForm = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const storeFormValues = useAppSelector(selectSearchForm);
  const [submitDisabled, setSubmitDisabled] = useState(true);
  const validationContext = useMemo<ISearchFormValidationContext>(
    () => ({ hkrIdSearchWord: '' }),
    [],
  );
  const schema = useMemo(() => createSearchFormValidationSchema(t), [t]);
  const formMethods = useForm<ISearchForm, ISearchFormValidationContext>({
    defaultValues: useMemo(() => storeFormValues, [storeFormValues]),
    mode: 'onBlur',
    context: validationContext,
    resolver: yupResolver<ISearchForm, ISearchFormValidationContext, ISearchForm>(
      schema as yup.ObjectSchema<ISearchForm, yup.AnyObject, ISearchForm, ''>,
    ) as Resolver<ISearchForm, ISearchFormValidationContext>,
  });

  const [multiListsState, setMultiListsState] = useState({
    masterClass: [],
    class: [],
    subClass: [],
    district: [],
    division: [],
    subDivision: [],
    otherClassification: [],
  });

  const locationOptions = useMultiLocationOptions(
    multiListsState.district,
    multiListsState.division,
    multiListsState.subDivision,
  );

  const classOptions = useMultiClassOptions(
    multiListsState.masterClass,
    multiListsState.class,
    multiListsState.subClass,
  );

  const { reset, watch, getValues } = formMethods;

  const setHkrIdSearchWord = useCallback(
    (value: string) => {
      validationContext.hkrIdSearchWord = value;
    },
    [validationContext],
  );

  const setMultiListOption = useCallback((key: string, value: IOption) => {
    switch (key) {
      case 'class':
      case 'masterClass':
      case 'subClass':
      case 'district':
      case 'division':
      case 'subDivision':
      case 'otherClassification':
        setMultiListsState((current) => ({ ...current, [key]: value }));
        break;
      default:
        break;
    }
  }, []);

  /**
   * Listens to form changes and checks if form has any added values and sets submitDisabled
   */
  useEffect(() => {
    const subscription = watch((form) => {
      const formHasChanged = !isEqual(form, initialSearchForm);
      setSubmitDisabled(!formHasChanged);
    });
    return () => subscription.unsubscribe();
  }, [watch]);

  // Set form values to the store when the user chnages any values on the form
  useEffect(() => {
    const subscription = watch(() => {
      dispatch(setSearchForm(getValues()));
    });
    return () => subscription.unsubscribe();
  }, [dispatch, getValues, watch]);

  // Set the form and the multi-selections to match the values in redux storeFormValues
  useEffect(() => {
    Object.entries(storeFormValues).forEach(([key, value]) => {
      setMultiListOption(key, value);
    });
    reset(storeFormValues);
  }, [storeFormValues, reset, setMultiListOption]);

  return {
    formMethods,
    submitDisabled,
    classOptions,
    locationOptions,
    setHkrIdSearchWord,
  };
};

export default useSearchForm;
