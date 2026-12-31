import { FC, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ButtonVariant, TextArea } from 'hds-react';
import { useSaveTranslationOverrideMutation } from '@/api/translationOverrideApi';
import { TranslationOverrideTarget } from '@/interfaces/translationOverrideInterfaces';
import { useAppDispatch } from '@/hooks/common';
import { notifySuccess } from '@/reducers/notificationSlice';
import {
  getTooltipValidationError,
  htmlTooltipToParagraphs,
  textToTooltipParagraphs,
  tooltipParagraphsToText,
} from '@/utils/translationOverrides';
import type { Language } from '@/i18n/language';

export interface TooltipEditorProps {
  name: Extract<TranslationOverrideTarget, { targetType: 'tooltip' }>['name'];
  label: string;
  tooltipHtml: string;
}

const TooltipEditorForm: FC<TooltipEditorProps> = ({ name, label, tooltipHtml }) => {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();
  const translationLanguage = (i18n.resolvedLanguage ?? 'fi') as Language;
  const [saveTranslationOverride, { isLoading: isSavingTooltip }] =
    useSaveTranslationOverrideMutation();
  const [tooltip, setTooltip] = useState(() =>
    tooltipParagraphsToText(htmlTooltipToParagraphs(tooltipHtml)),
  );
  const [error, setError] = useState<string>();

  const saveTooltip = async () => {
    const paragraphs = textToTooltipParagraphs(tooltip);
    const validationError = getTooltipValidationError(paragraphs);
    setError(validationError);
    if (validationError) return;
    try {
      await saveTranslationOverride({
        language: translationLanguage,
        target: { targetType: 'tooltip', name },
        content: paragraphs,
      }).unwrap();
      dispatch(
        notifySuccess({
          message: 'tooltipSaveSuccess',
          title: 'tooltipSaveSuccess',
          type: 'toast',
          duration: 1500,
        }),
      );
    } catch {
      setError('adminFunctions.translations.tooltipSaveError');
    }
  };

  const resetTooltip = async () => {
    setError(undefined);
    try {
      await saveTranslationOverride({
        language: translationLanguage,
        target: { targetType: 'tooltip', name },
        reset: true,
      }).unwrap();
      setTooltip(tooltipParagraphsToText(htmlTooltipToParagraphs(tooltipHtml)));
    } catch {
      setError('adminFunctions.translations.tooltipResetError');
    }
  };

  return (
    <div className="mt-8" data-testid={`admin-menus-${name}-tooltip`}>
      <TextArea
        id={`admin-menus-${name}-tooltip-input`}
        label={label}
        value={tooltip}
        onChange={(event) => {
          setTooltip(event.target.value);
          setError(undefined);
        }}
        helperText={t('adminFunctions.translations.boldTooltipHint')}
        errorText={error ? t(error) : undefined}
        invalid={!!error}
      />
      <div style={{ display: 'flex', gap: 'var(--spacing-s)', marginTop: 'var(--spacing-s)' }}>
        <Button
          disabled={isSavingTooltip}
          onClick={saveTooltip}
          data-testid={`save-${name}-tooltip`}
        >
          {t('save')}
        </Button>
        <Button
          variant={ButtonVariant.Secondary}
          disabled={isSavingTooltip}
          onClick={resetTooltip}
          data-testid={`reset-${name}-tooltip`}
        >
          {t('reset')}
        </Button>
      </div>
    </div>
  );
};

const TooltipEditor: FC<TooltipEditorProps> = (props) => (
  <TooltipEditorForm key={JSON.stringify([props.name, props.tooltipHtml])} {...props} />
);

export default TooltipEditor;
