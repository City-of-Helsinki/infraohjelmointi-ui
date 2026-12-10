import { HookFormControlType, IProjectForm } from '@/interfaces/formInterfaces';
import { Button, Dialog } from 'hds-react';
import {
  useState,
  MouseEvent,
  FC,
  forwardRef,
  Ref,
  useEffect,
  memo,
  useCallback,
  useMemo,
  Dispatch,
  SetStateAction,
} from 'react';
import { Control, Controller, FieldValues, UseFormWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import FormFieldLabel from '@/components/shared/FormFieldLabel';
import HashTagsContainer from './HashTagsContainer';
import HashTagSearch from './HashTagSearch';
import { IListItem } from '@/interfaces/common';
import { arrayHasValue } from '@/utils/common';
import { useGetHashTagsQuery } from '@/api/hashTagsApi';
import { IHashTagsResponse } from '@/interfaces/hashTagsInterfaces';
import { IProject } from '@/interfaces/projectInterfaces';
import './styles.css';
import { usePatchProjectMutation } from '@/api/projectApi';
import has from 'lodash/has';
import isEqual from 'lodash/isEqual';
import uniqWith from 'lodash/uniqWith';

// Stable fallback so effects depending on the hashtags don't loop while loading
const EMPTY_HASHTAGS: IHashTagsResponse = { hashTags: [], popularHashTags: [] };

export interface IHashTagsObject {
  [key: string]: { value: string; id: string };
}

interface IProjectHashTagsDialogProps {
  label: string;
  projectHashTags: IListItem[];
  onChange: (tags: Array<string>) => void;
  toggleOpenDialog: (e: MouseEvent<HTMLButtonElement>) => void;
  openDialog: boolean;
  projectId?: string;
  projectName?: string;
  projectMode: 'edit' | 'new';
  setHashTagsState: Dispatch<SetStateAction<IProjectHashTagsState>>;
  hashTagsData?: IHashTagsResponse | null;
}

interface IFormState {
  hashTagsForSearch: Array<IListItem>;
  hashTagsForSubmit: Array<IListItem>;
  popularHashTags: Array<IListItem>;
}

const getFormStateForSubmit = (
  hashTagsForSubmit: Array<IListItem>,
  selectableHashTags: Array<IListItem>,
  selectablePopularHashTags: Array<IListItem>,
): IFormState => ({
  hashTagsForSubmit,
  // Remove hashTags from popularHashTags and hashTagsForSearch that are already
  // added to the project for submission
  hashTagsForSearch: selectableHashTags.filter(
    (ah) => !hashTagsForSubmit.some((hfs) => hfs.id === ah.id),
  ),
  popularHashTags: selectablePopularHashTags.filter(
    (ph) => !hashTagsForSubmit.some((hfs) => hfs.id === ph.id),
  ),
});

const ProjectHashTagsDialog: FC<IProjectHashTagsDialogProps> = forwardRef(
  (
    {
      label,
      projectHashTags,
      openDialog,
      onChange,
      toggleOpenDialog,
      projectId,
      projectName,
      projectMode,
      setHashTagsState,
      hashTagsData,
    },
    ref: Ref<HTMLDivElement>,
  ) => {
    const { Header, Content, ActionButtons } = Dialog;
    const allHashTags = hashTagsData ?? EMPTY_HASHTAGS;
    const { t } = useTranslation();
    const [patchProject] = usePatchProjectMutation();

    // Archived hashtags can stay on a project, but they cannot be added to new places
    const selectableHashTags = useMemo(
      () => allHashTags.hashTags.filter(({ archived }) => !archived),
      [allHashTags.hashTags],
    );

    const selectablePopularHashTags = useMemo(
      () => allHashTags.popularHashTags.filter(({ archived }) => !archived),
      [allHashTags.popularHashTags],
    );

    // Create an object from the hashtags to not need to iterate when the user
    // chooses a hashtag from the search form
    const hashTagsObject: IHashTagsObject = useMemo(
      () => Object.fromEntries(allHashTags.hashTags.map(({ value, id }) => [value, { id, value }])),
      [allHashTags.hashTags],
    );

    // Add the existing projectHashTags to hashTagsForSubmit
    const getInitialFormState = useCallback(
      () =>
        getFormStateForSubmit(
          allHashTags.hashTags.filter(({ id }) => arrayHasValue(projectHashTags, id)),
          selectableHashTags,
          selectablePopularHashTags,
        ),
      [allHashTags.hashTags, projectHashTags, selectableHashTags, selectablePopularHashTags],
    );

    const [formState, setFormState] = useState<IFormState>(getInitialFormState);

    useEffect(() => {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- render-phase setState breaks useSelector in React 18.2 (facebook/react#25565)
      setFormState(getInitialFormState());
    }, [getInitialFormState]);

    const { hashTagsForSubmit, hashTagsForSearch, popularHashTags } = formState;

    const onHashTagDelete = useCallback(
      (value: string) => {
        setFormState((current) => {
          const hashTagsForSubmit = current.hashTagsForSubmit.filter((hv) => hv.id !== value);

          if (projectMode === 'new') {
            setHashTagsState((current) => ({
              ...current,
              projectHashTags: hashTagsForSubmit,
            }));
          }

          return {
            ...current,
            hashTagsForSubmit: hashTagsForSubmit,
            hashTagsForSearch: selectableHashTags.filter(
              (ah) => !hashTagsForSubmit.some((hfs) => hfs.id === ah.id),
            ),
            popularHashTags: selectablePopularHashTags.filter(
              (ph) => !hashTagsForSubmit.some((hfs) => hfs.id === ph.id),
            ),
          };
        });
      },
      [selectableHashTags, selectablePopularHashTags, projectMode, setHashTagsState],
    );

    // Set a hashtag to be submitted, make sure that the hashtag exists
    // Make sure the value doesn't already exist in hashTagsForSubmit
    const onHashTagClick = useCallback(
      (value: string) => {
        if (
          has(hashTagsObject, value) &&
          selectableHashTags.some((sht) => sht.value === value) &&
          !hashTagsForSubmit.some((hfs) => hfs.value === value)
        ) {
          setFormState((current) => {
            const hashTagsForSubmit = [...current.hashTagsForSubmit, hashTagsObject[value]];

            return {
              ...current,
              hashTagsForSubmit: uniqWith(hashTagsForSubmit, isEqual),
              hashTagsForSearch: selectableHashTags.filter(
                (ah) => !hashTagsForSubmit.some((hfs) => hfs.id === ah.id),
              ),
              popularHashTags: selectablePopularHashTags.filter(
                (ph) => !hashTagsForSubmit.some((hfs) => hfs.id === ph.id),
              ),
            };
          });
        }
      },
      [hashTagsObject, hashTagsForSubmit, selectableHashTags, selectablePopularHashTags],
    );

    // Submit hashTagsForSubmit and close the dialog
    const onSubmit = useCallback(
      async (event: MouseEvent<HTMLButtonElement>) => {
        // Without the hashtag list the project's hashtags would be saved as empty
        if (!hashTagsData) {
          return;
        }
        try {
          if (projectMode === 'new' && setHashTagsState) {
            setHashTagsState((current) => ({
              ...current,
              projectHashTags: uniqWith(hashTagsForSubmit, isEqual),
            }));
          } else {
            await patchProject({
              id: projectId,
              data: { hashTags: hashTagsForSubmit.map((h) => hashTagsObject[h.value].id) },
            });
          }
          // Hashtags are saved to the form values in the onChange below
          onChange(hashTagsForSubmit.map((h) => hashTagsObject[h.value].id));
          toggleOpenDialog(event);
        } catch (e) {
          console.log('Error patching project hashtags: ', e);
        }
      },
      [
        hashTagsData,
        hashTagsForSubmit,
        projectId,
        toggleOpenDialog,
        onChange,
        hashTagsObject,
        projectMode,
        setHashTagsState,
        patchProject,
      ],
    );

    const handleClose = useCallback(() => {
      setFormState((current) => ({
        ...current,
        hashTagsForSubmit: allHashTags.hashTags.filter(({ id }) =>
          arrayHasValue(projectHashTags, id),
        ),
      }));
      toggleOpenDialog(undefined as unknown as MouseEvent<HTMLButtonElement>);
    }, [allHashTags, toggleOpenDialog, projectHashTags]);

    return (
      <div className="input-wrapper" ref={ref}>
        {/* Dialog */}
        <Dialog
          id="hashtags-dialog"
          aria-labelledby={label}
          isOpen={openDialog}
          close={handleClose}
          closeButtonLabelText={t('closeHashTagsWindow')}
          className="big-dialog"
        >
          {/* Header */}
          <Header id={label} title={`${projectName} - ${t('manageHashTags')}`} />
          <hr />
          {/* Section 1 (Added hashtags ) */}
          <Content>
            <div className="content-container">
              <p className="font-bold">{t('projectHashTags')}</p>
              <HashTagsContainer
                tags={hashTagsForSubmit}
                onDelete={onHashTagDelete}
                id={'project-hashtags'}
              />
            </div>
          </Content>
          <hr />
          {/* Section 2 (Popular hashtags & Existing hashtags & Add new hashtags) */}
          <Content>
            <div className="content-container">
              <div className="dialog-section">
                <p className="font-bold">{t('popularHashTags')}</p>
                <HashTagsContainer
                  tags={popularHashTags}
                  onClick={onHashTagClick}
                  id={'popular-hashtags'}
                />
              </div>
              <HashTagSearch
                onHashTagClick={onHashTagClick}
                availableHashTags={hashTagsForSearch}
                hashTagsForSubmit={formState.hashTagsForSubmit}
              />
            </div>
          </Content>
          <hr />
          {/* Footer (Save button) */}
          <ActionButtons>
            <div className="dialog-footer">
              <div data-testid="save-hash-tags-to-project">
                <Button onClick={onSubmit} disabled={!hashTagsData}>
                  {t('save')}
                </Button>
              </div>
            </div>
          </ActionButtons>
        </Dialog>
      </div>
    );
  },
);

interface IProjectHashTagsProps {
  name: string;
  label: string;
  control: HookFormControlType;
  project: IProject | null;
  projectMode: 'edit' | 'new';
  readOnly?: boolean;
  watch: UseFormWatch<IProjectForm>;
}

interface IProjectHashTagsState {
  openDialog: boolean;
  projectHashTags: IListItem[];
}

const ProjectHashTags: FC<IProjectHashTagsProps> = ({
  name,
  label,
  control,
  project,
  projectMode,
  readOnly,
  watch,
}) => {
  const { t } = useTranslation();
  const { data: hashTagsData } = useGetHashTagsQuery();
  const allHashTags = hashTagsData ?? EMPTY_HASHTAGS;
  const formHashTags = watch('hashTags');
  const [state, setState] = useState<IProjectHashTagsState>(() => ({
    openDialog: false,
    projectHashTags: formHashTags
      ? allHashTags.hashTags.filter(({ id }) => arrayHasValue(formHashTags, id))
      : [],
  }));

  useEffect(() => {
    if (formHashTags) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- render-phase setState breaks useSelector in React 18.2 (facebook/react#25565)
      setState((current) => ({
        ...current,
        projectHashTags: allHashTags.hashTags.filter(({ id }) => arrayHasValue(formHashTags, id)),
      }));
    }
  }, [formHashTags, allHashTags.hashTags]);

  const toggleOpenDialog = useCallback((e: MouseEvent<HTMLButtonElement>) => {
    if (e) {
      e.preventDefault();
    }
    setState((current) => ({ ...current, openDialog: !current.openDialog }));
  }, []);

  const { openDialog, projectHashTags } = state;

  return (
    <div className="input-wrapper" id="hashTags" data-testid="hashTags">
      {openDialog && (
        <Controller
          name={name}
          control={control as Control<FieldValues>}
          render={({ field, fieldState }) => (
            <ProjectHashTagsDialog
              {...field}
              {...fieldState}
              projectHashTags={field.value}
              label={label}
              toggleOpenDialog={toggleOpenDialog}
              openDialog={openDialog}
              projectId={project?.id}
              projectName={project?.name}
              projectMode={projectMode}
              setHashTagsState={setState}
              hashTagsData={hashTagsData}
            />
          )}
        />
      )}
      {/* Displayed on form (Open dialog button) */}
      <FormFieldLabel
        dataTestId="open-hash-tag-dialog-button"
        text={t(`projectForm.${name}`)}
        onClick={!readOnly ? toggleOpenDialog : undefined}
        disabled={readOnly || !hashTagsData}
      />
      {/* Displayed on form (Project hashtags) */}
      <HashTagsContainer tags={projectHashTags} readOnly={readOnly} />
    </div>
  );
};

ProjectHashTagsDialog.displayName = 'ProjectHashTagsDialog';

export default memo(ProjectHashTags);
