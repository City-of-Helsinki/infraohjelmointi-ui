import { IProjectHeaderForm } from '@/interfaces/formInterfaces';
import { useEffect, useMemo } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useAppSelector } from '../hooks/common';
import { listItemToOption } from '@/utils/common';
import { selectUser } from '@/reducers/authSlice';
import { usePostalCode } from '@/hooks/usePostalCode';
import { IProject } from '@/interfaces/projectInterfaces';
import { requiredText } from '@/utils/yupValidation';

/**
 * Creates the memoized initial values for react-hook-form useForm()-hook.
 *
 * @returns formValues, project
 */
const useProjectHeaderValues = (selectedProject: IProject | null) => {
  const user = useAppSelector(selectUser);

  const formValues = useMemo(
    () => ({
      favourite: (user && selectedProject?.favPersons?.includes(user.uuid)) ?? false,
      phase: listItemToOption(selectedProject?.phase) ?? [],
      name: selectedProject?.name ?? '',
      address: selectedProject?.address ?? '',
      postalCode: selectedProject?.postalCode ?? '',
      city: selectedProject?.city ?? '',
    }),
    [selectedProject, user],
  );

  return formValues;
};

/**
 * This hook initializes a react-hook-form control for a project header form. It returns
 * all needed functions to handle the form.
 *
 * @returns handleSubmit, control, dirtyFields
 */
const useProjectHeaderForm = (project: IProject | null) => {
  const formValues = useProjectHeaderValues(project);
  const schema = useMemo(
    () =>
      yup.object({
        favourite: yup.boolean().defined(),
        phase: yup.mixed().defined(),
        name: project ? requiredText('validation.name') : yup.string().defined(),
        address: yup.string().defined(),
        postalCode: yup.string().defined(),
        city: yup.string().defined(),
      }),
    [project],
  );

  const formMethods = useForm<IProjectHeaderForm>({
    defaultValues: useMemo(() => formValues, [formValues]),
    mode: 'onBlur',
    resolver: yupResolver<IProjectHeaderForm, yup.AnyObject, IProjectHeaderForm>(
      schema as unknown as yup.ObjectSchema<
        IProjectHeaderForm,
        yup.AnyObject,
        IProjectHeaderForm,
        ''
      >,
      { strict: true },
    ) as Resolver<IProjectHeaderForm>,
  });

  const { control, reset, watch, setValue } = formMethods;

  // Updates form when the project changes
  useEffect(() => {
    if (project) {
      reset(formValues);
    }
  }, [project, formValues, reset]);

  const address = watch('address');
  const { postalCode, city } = usePostalCode(address || '');
  useEffect(() => {
    const shouldDirtyPostalCode = postalCode !== formValues.postalCode;
    const shouldDirtyCity = city !== formValues.city;

    setValue('postalCode', postalCode, {
      shouldDirty: shouldDirtyPostalCode,
      shouldTouch: false,
    });
    setValue('city', city, {
      shouldDirty: shouldDirtyCity,
      shouldTouch: false,
    });
  }, [postalCode, city, formValues.postalCode, formValues.city, setValue]);

  return { formMethods, control };
};

export default useProjectHeaderForm;
