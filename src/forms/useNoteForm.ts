import { IProjectNoteForm } from '@/interfaces/formInterfaces';
import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useAppSelector } from '../hooks/common';
import { INote } from '@/interfaces/noteInterfaces';
import { selectUser } from '@/reducers/authSlice';
import { useParams } from 'react-router';
import { requiredText } from '@/utils/yupValidation';

const useNoteValues = (note?: INote) => {
  const userId = useAppSelector(selectUser)?.uuid;
  const { projectId } = useParams<{ projectId: string }>();

  const formValues = useMemo(
    () => ({
      id: note?.id ?? '',
      updatedBy: userId ?? '',
      content: note?.content ?? '',
      project: projectId ?? '',
    }),
    [projectId, userId, note],
  );
  return { formValues, projectId, userId };
};

const useProjectNoteForm = (note?: INote) => {
  const { formValues, projectId, userId } = useNoteValues(note);
  const schema = useMemo(
    () =>
      yup.object({
        id: yup.string().defined(),
        updatedBy: yup.string().defined(),
        content: requiredText('writeNote'),
        project: yup.string().defined(),
      }),
    [],
  );

  const formMethods = useForm<IProjectNoteForm>({
    defaultValues: useMemo(() => formValues, [formValues]),
    mode: 'onBlur',
    resolver: yupResolver(schema, { strict: true }),
  });

  const { reset } = formMethods;

  // Updates
  useEffect(() => {
    if (projectId) {
      reset(formValues);
    }
  }, [projectId, formValues, userId, reset]);

  return { formMethods, formValues };
};

export default useProjectNoteForm;
