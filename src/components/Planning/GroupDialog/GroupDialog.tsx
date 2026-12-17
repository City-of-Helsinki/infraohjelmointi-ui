import { useState, MouseEvent, FC, useCallback, useMemo, memo, useEffect } from 'react';
import { Button, ButtonVariant, Dialog, IconAngleUp, IconAngleDown } from 'hds-react';
import { useTranslation } from 'react-i18next';
import { TextField, SelectField } from '@/components/shared';
import { IOption } from '@/interfaces/common';
import GroupProjectSearch from './GroupProjectSearch';
import useGroupForm from '@/forms/useGroupForm';
import { useAppSelector } from '@/hooks/common';
import { IGroupForm } from '@/interfaces/formInterfaces';
import { SubmitErrorHandler } from 'react-hook-form';
import { usePatchGroupMutation, usePostGroupMutation } from '@/api/groupApi';
import { IGroupPatchRequestObject, IGroupRequest } from '@/interfaces/groupInterfaces';
import { useNavigate, createSearchParams } from 'react-router';
import './styles.css';
import { selectPlanningMode } from '@/reducers/planningSlice';
import { selectPlanningDistricts, selectPlanningDivisions } from '@/reducers/locationSlice';
import { ILocation } from '@/interfaces/locationInterfaces';
import { getLocationRelationId } from '@/utils/common';

interface IDialogProps {
  handleClose: () => void;
  isOpen: boolean;
  editMode: boolean;
  id?: string | null;
  projects?: IOption[];
}

const buildRequestPayload = (
  form: IGroupForm,
  id: string | null,
  hierarchyDistricts: ILocation[],
  hierarchyDivisions: ILocation[],
): IGroupRequest | IGroupPatchRequestObject => {
  // submit Class or subclass if present, submit division or district if present, submit a name, submit projects
  const data = {
    name: form.name,
    location: form.subDivision?.value || form.division?.value || form.district?.value || '',
    classRelation: form.subClass?.value || form.class?.value || '',
    locationRelation: getLocationRelationId(form, hierarchyDistricts, hierarchyDivisions),
    projects: form.projectsForSubmit.length > 0 ? form.projectsForSubmit.map((p) => p.value) : [],
  };
  if (id) {
    return {
      id,
      data,
    };
  }
  return data;
};

const DialogContainer: FC<IDialogProps> = memo(
  ({ isOpen, handleClose, editMode, projects, id }) => {
    const mode = useAppSelector(selectPlanningMode);
    const navigate = useNavigate();

    const hierarchyDistricts = useAppSelector(selectPlanningDistricts);
    const hierarchyDivisions = useAppSelector(selectPlanningDivisions);

    const [showAdvanceFields, setShowAdvanceFields] = useState(false);
    const { formMethods, formValues, classOptions, locationOptions } = useGroupForm(projects, id);
    const { handleSubmit, reset, getValues, control, watch } = formMethods;

    const subClassField = watch('subClass');

    useEffect(() => {
      if (formValues.district.value || formValues.division.value) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- render-phase setState breaks useSelector in React 18.2 (facebook/react#25565)
        setShowAdvanceFields(true);
      }
    }, [formValues.district.value, formValues.division.value]);

    const [postGroup] = usePostGroupMutation();
    const [patchGroup] = usePatchGroupMutation();
    const { t } = useTranslation();

    const navigateToGroupLocation = useCallback(
      (form: IGroupForm) => {
        const searchParams = {
          masterClass: form.masterClass.value,
          class: form.class.value,
          subClass: form.subClass.value,
          ...(form.district.value &&
            !form.division.value && {
              district: getLocationRelationId(form, hierarchyDistricts, hierarchyDivisions),
            }),
        };

        navigate({
          pathname: `/${mode}`,
          search: `${createSearchParams(searchParams)}`,
        });
      },
      [mode, navigate, hierarchyDistricts, hierarchyDivisions],
    );

    const handleDialogClose = useCallback(() => {
      reset(formValues);
      setShowAdvanceFields(false);
      handleClose();
    }, [handleClose, formValues, reset]);

    const onSubmit = useCallback(
      async (form: IGroupForm) => {
        if (editMode && id) {
          try {
            await patchGroup(
              buildRequestPayload(
                form,
                id,
                hierarchyDistricts,
                hierarchyDivisions,
              ) as IGroupPatchRequestObject,
            ).unwrap();
            handleDialogClose();
          } catch (e) {
            console.log('Error patching group: ', e);
          }
        } else {
          try {
            await postGroup(
              buildRequestPayload(
                form,
                null,
                hierarchyDistricts,
                hierarchyDivisions,
              ) as IGroupRequest,
            ).unwrap();
            handleDialogClose();
            navigateToGroupLocation(form);
          } catch (e) {
            console.log('Error posting group: ', e);
          }
        }
      },
      [
        postGroup,
        patchGroup,
        handleDialogClose,
        editMode,
        id,
        hierarchyDistricts,
        hierarchyDivisions,
        navigateToGroupLocation,
      ],
    );

    const onFormInvalid = useCallback<SubmitErrorHandler<IGroupForm>>((errors) => {
      if (errors.district) {
        setShowAdvanceFields(true);
      }
    }, []);

    const handleOnSubmitForm = useCallback(
      (e: unknown) => {
        handleSubmit(onSubmit, onFormInvalid).call(e).catch(Promise.reject);
      },
      [handleSubmit, onFormInvalid, onSubmit],
    );

    const toggleAdvanceFields = useCallback((e: MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setShowAdvanceFields((current) => !current);
    }, []);

    const { Header, Content, ActionButtons } = Dialog;

    const formProps = useCallback(
      (name: string) => ({
        name: name,
        label: `groupForm.${name}`,
        control: control,
        shouldTranslate: false,
      }),
      [control],
    );

    const isSpecialSubClass = ['suurpiiri', 'östersundom'].some((keyword) =>
      subClassField.label.includes(keyword),
    );
    const hasHiddenRequiredDistrict = isSpecialSubClass && !showAdvanceFields;
    const hasMissingRequiredSubClass =
      classOptions.subClasses.length > 0 && !formMethods.getValues('subClass.value');
    const advanceFieldIcons = useMemo(
      () => (showAdvanceFields ? <IconAngleUp /> : <IconAngleDown />),
      [showAdvanceFields],
    );

    return (
      <div>
        {/* Dialog */}
        <div>
          <Dialog
            data-testid="summing-group-dialog"
            id="summing-group-dialog"
            aria-labelledby={'group-form-dialog-label'}
            isOpen={isOpen}
            close={handleDialogClose}
            closeButtonLabelText={t('closeGroupFormWindow')}
            className={showAdvanceFields ? 'expanded' : ''}
            scrollable
          >
            {/* Header */}
            <Header
              id={'group-form-dialog-label'}
              title={editMode ? t(`editSummingGroup`) : t(`createSummingGroups`)}
            />

            <Content>
              <div className="dialog-section">
                <br />
                <div>
                  <p className="font-bold">{t(`groupForm.groupCreationDescription1`)}</p>
                  <p className="font-bold">{t(`groupForm.groupCreationDescription2`)}</p>
                </div>
                <div>
                  <form
                    id="summing-group-form"
                    className="search-form"
                    onSubmit={handleOnSubmitForm}
                    data-testid="summing-group-form"
                  >
                    <div>
                      {/* Basic fields */}
                      <div className="search-form-content">
                        <TextField {...formProps('name')} required />
                        <SelectField
                          clearable={!editMode}
                          disabled={editMode}
                          {...formProps('masterClass')}
                          required
                          options={classOptions.masterClasses}
                        />
                        <SelectField
                          clearable={!editMode}
                          disabled={editMode}
                          {...formProps('class')}
                          required
                          options={classOptions.classes}
                        />
                        <SelectField
                          clearable={!editMode}
                          disabled={editMode}
                          {...formProps('subClass')}
                          required={classOptions.subClasses.length > 0}
                          options={classOptions.subClasses}
                        />
                      </div>
                      {/* Advance fields */}
                      {showAdvanceFields && (
                        <div className="search-form-content">
                          <SelectField
                            {...formProps('district')}
                            required={isSpecialSubClass}
                            options={locationOptions.districts}
                          />
                          <SelectField
                            {...formProps('division')}
                            options={locationOptions.divisions}
                          />
                          <SelectField
                            {...formProps('subDivision')}
                            options={locationOptions.subDivisions}
                          />
                        </div>
                      )}

                      {/* Divider to click */}
                      <div className="advance-fields-button">
                        <button type="button" onClick={toggleAdvanceFields}>
                          {!showAdvanceFields
                            ? t(`groupForm.openAdvanceFilters`)
                            : t(`groupForm.closeAdvanceFilters`)}
                        </button>
                        {advanceFieldIcons}
                      </div>
                    </div>
                  </form>
                </div>

                <div>
                  <GroupProjectSearch getValues={getValues} control={control} />
                </div>
              </div>
            </Content>

            <ActionButtons>
              <Button
                onClick={handleOnSubmitForm}
                data-testid={editMode ? 'save-group-button' : 'create-group-button'}
                disabled={
                  (!formMethods.formState.isValid || hasMissingRequiredSubClass) &&
                  !hasHiddenRequiredDistrict
                }
              >
                {editMode ? t('save') : t('groupForm.createGroup')}
              </Button>
              <Button
                onClick={handleDialogClose}
                variant={ButtonVariant.Secondary}
                data-testid="cancel-search"
              >
                {t('cancel')}
              </Button>
            </ActionButtons>
          </Dialog>
        </div>
      </div>
    );
  },
);

DialogContainer.displayName = 'Group Dialog';

const GroupDialog: FC<IDialogProps> = ({ isOpen, handleClose, editMode, id, projects }) => {
  return (
    <div>
      {isOpen && (
        <DialogContainer
          isOpen={isOpen}
          handleClose={handleClose}
          editMode={editMode}
          id={id}
          projects={projects}
        />
      )}
    </div>
  );
};

export default memo(GroupDialog);
