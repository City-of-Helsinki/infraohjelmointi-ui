import { memo } from 'react';
import { FieldPath, FormProvider } from 'react-hook-form';
import NameAndDescriptionSection from './NameAndDescriptionSection';
import { IConstructionHandoverForm } from '@/interfaces/formInterfaces';
import ScheduleSection from './ScheduleSection';
import ContactsSection from './ContactsSection';
import { useTranslation } from 'react-i18next';
import {
  Button,
  ButtonVariant,
  IconLink,
  Notification,
  NotificationSize,
  Tooltip,
} from 'hds-react';
import { useAppDispatch } from '@/hooks/common';
import { notifyError, notifySuccess } from '@/reducers/notificationSlice';
import {
  useDeleteHandoverAttachmentMutation,
  usePatchConstructionHandoverMutation,
  usePostHandoverAttachmentMutation,
  useTransitionConstructionHandoverStatusMutation,
} from '@/api/constructionHandoverApi';
import { IProject } from '@/interfaces/projectInterfaces';
import {
  ConstructionHandoverStatus,
  IConstructionHandover,
  IConstructionHandoverAttachment,
  IConstructionHandoverRequest,
} from '@/interfaces/constructionHandoverInterfaces';
import FinancingSection from './FinancingSection/FinancingSection';
import useConstructionHandoverForm from '@/forms/useConstructionHandoverForm';
import { parseCurrency } from '@/utils/currencyUtils';
import {
  canEditConstructionHandover,
  canReturnToPreviousConstructionHandoverStatus,
  getConstructionHandoverStatusLabelKey,
  getPreviousConstructionHandoverStatus,
  isConstructionHandoverLocked,
} from './constructionHandoverUtils';
import useConstructionHandoverPermissions from './useConstructionHandoverPermissions';
import AttachmentsAndLinksSection from './AttachmentsAndLinksSection';
import usePostAttachments from '@/hooks/usePostAttachments';
import useConfirmDialog from '@/hooks/useConfirmDialog';
import FormBottomBar from '@/components/shared/FormBottomBar';

export function getFieldProps(name: FieldPath<IConstructionHandoverForm>) {
  return {
    name: name,
    label: `constructionHandoverForm.${name}`,
  };
}

function mapFormToRequest(formData: IConstructionHandoverForm): IConstructionHandoverRequest {
  const parsedTotalCost = parseCurrency(formData.totalCost);

  return {
    name: formData.name,
    description: formData.description,
    constructionProcurementMethod: formData.constructionProcurementMethod.value,
    staraProcurementReason: formData.staraProcurementReason?.value ?? null,
    constructionStart: formData.constructionStart || null,
    constructionEnd: formData.constructionEnd || null,
    otherTimelineNotes: formData.otherTimelineNotes,
    personPlanning: formData.personPlanning.value,
    personFinancing: formData.personFinancing.value,
    totalCost: parsedTotalCost,
    linkDesignDrawings: formData.linkDesignDrawings,
    linkCostAllocation: formData.linkCostAllocation,
    linkContractBoundaries: formData.linkContractBoundaries,
  };
}

interface IConstructionHandoverFormProps {
  constructionHandover: IConstructionHandover;
  project?: IProject;
}

function ConstructionHandoverForm({
  constructionHandover,
  project,
}: Readonly<IConstructionHandoverFormProps>) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { isConfirmed } = useConfirmDialog();
  const {
    isProjectManager,
    isPlanner,
    isConstructionManagementLead,
    isResponsiblePersonForProject,
    isConstructionResponsiblePersonForProject,
  } = useConstructionHandoverPermissions(project);

  const isHandoverLocked = isConstructionHandoverLocked(constructionHandover);
  const previousStatus = getPreviousConstructionHandoverStatus(constructionHandover.status);
  const canEditHandover = canEditConstructionHandover(constructionHandover, {
    isPlanner,
    isProjectManager,
    isResponsiblePersonForProject,
  });

  const formMethods = useConstructionHandoverForm(constructionHandover, canEditHandover);
  const {
    getValues,
    handleSubmit,
    reset,
    formState: { isDirty },
  } = formMethods;
  const [patchConstructionHandover] = usePatchConstructionHandoverMutation();
  const [doStatusTransition] = useTransitionConstructionHandoverStatusMutation();

  const [postAttachment, { isLoading: isPostingAttachment }] = usePostHandoverAttachmentMutation();
  const [deleteHandoverAttachment] = useDeleteHandoverAttachmentMutation();
  const { postAttachments } = usePostAttachments((handoverId, formData) =>
    postAttachment({ handoverId, formData }),
  );

  const showSubmitToProgrammerButton =
    constructionHandover.status === ConstructionHandoverStatus.DRAFT &&
    isProjectManager &&
    isResponsiblePersonForProject;
  const showSubmitToConstructionButton =
    constructionHandover.status === ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER && isPlanner;
  const showSaveDraftButton = canEditHandover;
  const showReturnToDraftButton = isHandoverLocked && isPlanner;
  const showReturnToPreviousStatusButton = canReturnToPreviousConstructionHandoverStatus(
    constructionHandover.status,
    {
      isPlanner,
      isProjectManager,
      isConstructionManagementLead,
      isResponsiblePersonForProject,
      isConstructionResponsiblePersonForProject,
    },
  );
  const showNameProjectManagerNotification =
    constructionHandover.status === ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION &&
    isConstructionManagementLead;
  const showSubmitToProgrammerOrConstructionButton =
    showSubmitToProgrammerButton || showSubmitToConstructionButton;

  function handleDeleteAttachment(attachment: IConstructionHandoverAttachment) {
    deleteHandoverAttachment({
      handoverId: constructionHandover.id,
      attachmentId: attachment.id,
    });
  }

  function onCopyLinkClick() {
    navigator.clipboard
      .writeText(globalThis.location.href)
      .then(() => {
        dispatch(
          notifySuccess({
            title: 'linkCopied',
            message: 'linkCopiedToClipboard',
            type: 'toast',
            duration: 3500,
          }),
        );
      })
      .catch(() => {
        dispatch(
          notifyError({
            title: 'undefined',
            message: 'linkCopyFailed',
            type: 'toast',
            duration: 3500,
          }),
        );
      });
  }

  async function submitForm(data: IConstructionHandoverForm) {
    if (data.id) {
      try {
        const requestData = mapFormToRequest(data);
        await patchConstructionHandover({ id: data.id, data: requestData }).unwrap();
        if (data.attachments && data.attachments.length > 0) {
          await postAttachments(data.id, data.attachments);
        }
      } catch (error) {
        return error;
      }
    }
  }

  async function submitFormBeforeStatusTransition(data: IConstructionHandoverForm) {
    if (isDirty) {
      // If there are unsaved changes, save them before doing the status transition
      const error = await submitForm(data);
      if (error) {
        return error;
      }
    }
  }

  function resetTransitionValidation() {
    reset(getValues(), {
      keepValues: true,
      keepDefaultValues: true,
      keepDirty: true,
      keepTouched: true,
    });
  }

  async function saveDraft() {
    resetTransitionValidation();
    if (!(await formMethods.trigger('totalCost'))) {
      return;
    }
    return submitForm(getValues());
  }

  async function submitToProgrammer() {
    const error = await submitFormBeforeStatusTransition(formMethods.getValues());
    if (error) {
      return;
    }

    doStatusTransition({
      id: constructionHandover.id,
      to: ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
    });
  }

  async function submitToConstruction() {
    const error = await submitFormBeforeStatusTransition(formMethods.getValues());
    if (error) {
      return;
    }

    doStatusTransition({
      id: constructionHandover.id,
      to: ConstructionHandoverStatus.SUBMITTED_TO_CONSTRUCTION,
    });
  }

  async function returnToStatus(
    to: ConstructionHandoverStatus,
    dialogProps: { title: string; description: string; confirmButtonText: string },
  ) {
    const confirmed = await isConfirmed(dialogProps);
    if (!confirmed) {
      return;
    }

    resetTransitionValidation();
    if (isDirty && !(await formMethods.trigger('totalCost'))) {
      return;
    }
    const error = await submitFormBeforeStatusTransition(getValues());
    if (error) {
      return;
    }

    doStatusTransition({
      id: constructionHandover.id,
      to,
      from: constructionHandover.status,
    });
  }

  function returnToDraft() {
    return returnToStatus(ConstructionHandoverStatus.DRAFT, {
      title: t('constructionHandoverForm.returnToDraftDialogTitle'),
      description: t('constructionHandoverForm.returnToDraftDialogDescription'),
      confirmButtonText: 'constructionHandoverForm.returnToDraftDialogConfirm',
    });
  }

  function returnToPreviousStatus() {
    if (!previousStatus) {
      return;
    }

    return returnToStatus(previousStatus, {
      title: t('constructionHandoverForm.returnToPreviousStatusDialogTitle'),
      description: t('constructionHandoverForm.returnToPreviousStatusDialogDescription', {
        status: t(getConstructionHandoverStatusLabelKey(previousStatus)),
      }),
      confirmButtonText: 'constructionHandoverForm.returnToPreviousStatusDialogConfirm',
    });
  }

  return (
    <FormProvider {...formMethods}>
      <form>
        <NameAndDescriptionSection
          shouldShowProcurementMethod={[
            ConstructionHandoverStatus.DRAFT,
            ConstructionHandoverStatus.SUBMITTED_TO_PROGRAMMER,
            ConstructionHandoverStatus.MOVED_TO_CONSTRUCTION_PREPARATION,
          ].includes(constructionHandover.status)}
        />
        <ScheduleSection />
        <FinancingSection canEditHandover={canEditHandover} />
        <ContactsSection />
        <AttachmentsAndLinksSection
          isPostingAttachment={isPostingAttachment}
          attachments={constructionHandover.attachments ?? []}
          onDeleteAttachment={handleDeleteAttachment}
          canEditHandover={canEditHandover}
        />

        <FormBottomBar
          containerClassName={`${showSubmitToProgrammerOrConstructionButton || showReturnToDraftButton ? 'items-end' : 'items-center'}`}
        >
          {showSubmitToProgrammerOrConstructionButton && (
            <div>
              {<Tooltip>{t('constructionHandoverForm.submitTooltip')}</Tooltip>}
              {showSubmitToProgrammerButton && (
                <Button type="button" onClick={handleSubmit(submitToProgrammer)}>
                  {t('constructionHandoverForm.submitToProgrammer')}
                </Button>
              )}
              {showSubmitToConstructionButton && (
                <Button type="button" onClick={handleSubmit(submitToConstruction)}>
                  {t('constructionHandoverForm.submitToConstruction')}
                </Button>
              )}
            </div>
          )}
          {showSaveDraftButton && (
            <Button variant={ButtonVariant.Secondary} type="button" onClick={saveDraft}>
              {t('constructionHandoverForm.saveDraft')}
            </Button>
          )}
          {showReturnToDraftButton && (
            <div>
              <Tooltip>{t('constructionHandoverForm.returnToDraftTooltip')}</Tooltip>
              <Button variant={ButtonVariant.Secondary} type="button" onClick={returnToDraft}>
                {t('constructionHandoverForm.returnToDraft')}
              </Button>
            </div>
          )}
          {showReturnToPreviousStatusButton && (
            <Button
              variant={ButtonVariant.Secondary}
              type="button"
              onClick={returnToPreviousStatus}
            >
              {t('constructionHandoverForm.returnToPreviousStatus')}
            </Button>
          )}
          <Button
            variant={ButtonVariant.Secondary}
            iconStart={<IconLink />}
            type="button"
            onClick={onCopyLinkClick}
          >
            {t('copyLink')}
          </Button>
          {showNameProjectManagerNotification && (
            <div>
              <Notification
                label={t('constructionHandoverForm.nameProjectManagerNotification')}
                type="error"
                size={NotificationSize.Small}
              >
                {t('constructionHandoverForm.nameProjectManagerNotification')}
              </Notification>
            </div>
          )}
        </FormBottomBar>
      </form>
    </FormProvider>
  );
}

export default memo(ConstructionHandoverForm);
