import useTalpaForm, { parseTalpaDate } from '@/forms/useTalpaForm';
import { FieldPath, FormProvider, SubmitErrorHandler } from 'react-hook-form';
import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import ProjectIdentifiersSection from './ProjectIdentifiersSection';
import ProjectBudgetItemSection from './ProjectBudgetItemSection';
import { Button, ButtonVariant, LoadingSpinner, Notification } from 'hds-react';
import FormBottomBar from '@/components/shared/FormBottomBar';
import { IProjectTalpaForm } from '@/interfaces/formInterfaces';
import ProjectScheduleSection from './ProjectScheduleSection';
import ProjectContactsSection from './ProjectContactsSection';
import ProjectClassesSection from './ProjectClasses';
import {
  ITalpaProjectOpeningRequest,
  TalpaPriority,
  TalpaReadiness,
  TalpaSubject,
} from '@/interfaces/talpaInterfaces';
import {
  usePatchTalpaProjectOpeningMutation,
  usePostTalpaProjectOpeningMutation,
} from '@/api/talpaApi';
import { downloadExcel } from '@/services/talpaServices';
import { saveAs } from 'file-saver';
import { IProject } from '@/interfaces/projectInterfaces';
import {
  collectErrorElements,
  collectErrorFieldNames,
  scrollToFirstField,
} from '@/utils/formErrorHelpers';

export function getFieldProps(name: FieldPath<IProjectTalpaForm>) {
  return {
    name: name,
    label: `projectTalpaForm.${name}`,
  };
}

const formatDate = (date?: string | null) => {
  if (!date) {
    return null;
  }

  const parsed = parseTalpaDate(date);
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : null;
};

export function mapTalpaFormToRequest(
  formData: IProjectTalpaForm,
  requestType: 'create' | 'update',
  projectId: string | undefined,
): ITalpaProjectOpeningRequest {
  // Infra investment uses a text field (string), pre-construction a select (IOption).
  // Always send the code, never the descriptive option label: the API caps it at 50 chars.
  const templateProject =
    typeof formData.templateProject === 'string'
      ? formData.templateProject
      : (formData.templateProject?.value ?? '');

  return {
    subject: requestType === 'create' ? TalpaSubject.Uusi : TalpaSubject.Muutos,
    budgetAccount: formData.budgetAccount ?? '',
    projectNumberRangeId: formData.projectNumberRange?.value ?? '',
    templateProject: templateProject,
    // Get project type id based on selected priority
    // as project type is selected via priority in the form
    projectTypeId: formData.priority?.value ?? '',
    priority: TalpaPriority.Normaali,
    projectName: formData.projectName ?? '',
    projectStartDate: formatDate(formData.projectStart),
    projectEndDate: formatDate(formData.projectEnd),
    streetAddress: formData.streetAddress ?? '',
    postalCode: formData.postalCode ?? '',
    responsiblePerson: formData.responsiblePerson ?? '',
    responsiblePersonEmail: formData.responsiblePersonEmail ?? '',
    serviceClassId: formData.serviceClass?.value ?? '',
    assetClassId: formData.assetClass?.value ?? '',
    profileName: formData.profileName ?? '',
    investmentProfile: formData.investmentProfile ?? '',
    readiness: formData.readiness?.value as TalpaReadiness,
    project: projectId ?? '',
  };
}

interface IProjectTalpaFormProps {
  project: IProject | null;
}

// The HDS DateInput only forwards a typed date to the form on blur, and Safari doesn't focus
// buttons on click, so the focused field is blurred manually before the form is submitted.
function blurFocusedField() {
  const focusedElement = document.activeElement;
  if (focusedElement instanceof HTMLElement) {
    focusedElement.blur();
  }
}

export default function ProjectTalpaForm({ project }: Readonly<IProjectTalpaFormProps>) {
  const { t } = useTranslation();
  const formRef = useRef<HTMLFormElement>(null);
  const [postTalpaProjectOpening] = usePostTalpaProjectOpeningMutation();
  const [patchTalpaProjectOpening] = usePatchTalpaProjectOpeningMutation();
  const formMethods = useTalpaForm(project);
  const { isSubmitting } = formMethods.formState;
  const { handleSubmit, getValues, reset } = formMethods;

  const talpaProjectLocked = getValues('isLocked');

  const saveButtonDisabled = isSubmitting || talpaProjectLocked;
  const saveButtonIconStart = isSubmitting ? <LoadingSpinner small /> : null;
  const saveButtonVariant = isSubmitting ? ButtonVariant.Clear : ButtonVariant.Primary;

  async function submitForm(data: IProjectTalpaForm) {
    const requestData = mapTalpaFormToRequest(data, data.id ? 'update' : 'create', project?.id);
    let savedTalpaProjectId: string;

    try {
      const savedTalpaProject = data.id
        ? await patchTalpaProjectOpening({ id: data.id, data: requestData }).unwrap()
        : await postTalpaProjectOpening({ data: requestData }).unwrap();
      savedTalpaProjectId = savedTalpaProject.id;
    } catch {
      return;
    }

    // Clears the dirty state so that the saved values from the store can be applied again,
    // as dirty fields are preserved when the form is re-synced with external data.
    // The id from the response is required so that a re-submit patches instead of creating a duplicate.
    reset({ ...data, id: savedTalpaProjectId });

    const excelFile = await downloadExcel(savedTalpaProjectId);

    if (excelFile?.blob) {
      const fileName = excelFile.fileName;
      saveAs(excelFile.blob, fileName);
    }
  }

  const onFormInvalid = useCallback<SubmitErrorHandler<IProjectTalpaForm>>((errors) => {
    scrollToFirstField(
      formRef.current,
      collectErrorElements(errors),
      collectErrorFieldNames(errors),
    );
  }, []);

  return (
    <FormProvider {...formMethods}>
      <form
        ref={formRef}
        className="project-form max-w-xl"
        onSubmit={(event) => handleSubmit(submitForm, onFormInvalid)(event)}
        noValidate
      >
        {talpaProjectLocked && (
          <Notification label={t('projectTalpaForm.projectSentLabel')} className="mb-8">
            {t('projectTalpaForm.projectSentText')}
          </Notification>
        )}

        {/* SECTION 1 - Budget item number selection (hankkeen talousarviokohdan numero) */}
        <ProjectBudgetItemSection />

        {/* SECTION 2 - Project Identifiers (hankkeen tunnisteet) */}
        <ProjectIdentifiersSection />

        {/* SECTION 3 - Project Schedule (hankkeen aikataulu) */}
        <ProjectScheduleSection />

        {/* SECTION 4 - Project address and contacts (hankkeen osoite- ja yhteystiedot) */}
        <ProjectContactsSection />

        {/* SECTION 5 - Project Classes (hankkeen luokat) */}
        <ProjectClassesSection />

        <FormBottomBar>
          <Button
            type="submit"
            variant={saveButtonVariant}
            disabled={saveButtonDisabled}
            iconStart={saveButtonIconStart}
            onMouseDown={blurFocusedField}
          >
            {t('saveInformation')}
          </Button>
        </FormBottomBar>
      </form>
    </FormProvider>
  );
}
