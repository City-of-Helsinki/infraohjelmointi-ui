import { loadCoordinationData } from '@/App';
import { useGetAppStateValuesQuery, useUpsertAppStateValueMutation } from '@/api/appStateValueApi';
import { usePatchForcedToFrameProjectsMutation } from '@/api/projectApi';
import { useAppDispatch, useAppSelector } from '@/hooks/common';
import useConfirmDialog from '@/hooks/useConfirmDialog';
import { IForcedToFrameDataUpdated, IForcedToFrameState } from '@/interfaces/adminInterfaces';
import { selectStartYear } from '@/reducers/planningSlice';
import { selectUser } from '@/reducers/authSlice';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Fieldset, ToggleButton } from 'hds-react';
import moment from 'moment';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

const EMPTY_FORCED_TO_FRAME_STATE: IForcedToFrameState = {
  id: '',
  isOpen: false,
  lastModified: '',
};
const EMPTY_FORCED_TO_FRAME_DATA_UPDATED: IForcedToFrameDataUpdated = {
  id: '',
  hasBeenMoved: false,
  lastModified: '',
};

const AdminForcedToFrame = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const startYear = useAppSelector(selectStartYear);
  const user = useAppSelector(selectUser);
  // The axios interceptor cancels requests until the user is loaded (e.g. on page refresh).
  const { data, isFetching } = useGetAppStateValuesQuery(user ? undefined : skipToken);
  const [upsertAppStateValue, { isLoading: isUpsertLoading }] = useUpsertAppStateValueMutation();
  const [patchForcedToFrameProjects, { isLoading: isPatchLoading }] =
    usePatchForcedToFrameProjectsMutation();
  const forcedToFrameState = data?.forcedToFrameState ?? EMPTY_FORCED_TO_FRAME_STATE;
  const forcedToFrameDataUpdated =
    data?.forcedToFrameDataUpdated ?? EMPTY_FORCED_TO_FRAME_DATA_UPDATED;
  const isDisabled = !data || isFetching || isUpsertLoading || isPatchLoading;
  const forcedToFrameUpdatedDate = moment(new Date(forcedToFrameState.lastModified)).format(
    'D.M.YYYY HH:mm:ss',
  );
  const forcedToFrameDataUpdatedDate = moment(
    new Date(forcedToFrameDataUpdated.lastModified),
  ).format('D.M.YYYY HH:mm:ss');
  const { isConfirmed } = useConfirmDialog();

  const handleForcedToFrameStatusChange = async () => {
    try {
      await upsertAppStateValue({
        name: 'forcedToFrameStatus',
        value: !forcedToFrameState.isOpen,
        id: forcedToFrameState.id || undefined,
      }).unwrap();
    } catch {
      // Error notification is dispatched by appStateValueApi.
    }
  };

  const handleForcedToFrameDataUpdate = async () => {
    const confirm = await isConfirmed({
      dialogType: 'confirm',
      confirmButtonText: 'adminFunctions.forcedtoframestate.updateData',
      title: t(`adminFunctions.forcedtoframestate.confirmDataUpdateTitle`),
      description: t(`adminFunctions.forcedtoframestate.confirmDataUpdateDescription`),
    });
    if (confirm) {
      try {
        await patchForcedToFrameProjects().unwrap();
      } catch {
        // Error notification is dispatched by projectApi.
        return;
      }
      // Coordination slices are filled via one-off fetches, so tag invalidation doesn't refresh them.
      if (startYear) {
        await loadCoordinationData(dispatch, startYear);
      }
    }
  };

  return (
    <div data-testid="admin-forcedtoframe">
      <Fieldset
        border
        heading={t(`adminFunctions.forcedtoframestate.viewState`) ?? ''}
        style={{ display: 'flex', flexDirection: 'row', gap: '60px' }}
      >
        <div>
          <p style={{ fontWeight: 'bold' }}>{t(`status`)}</p>
          <p>
            {forcedToFrameState.isOpen
              ? t(`adminFunctions.forcedtoframestate.open`)
              : t(`adminFunctions.forcedtoframestate.locked`)}
          </p>
        </div>
        <div>
          <p style={{ fontWeight: 'bold' }}>
            {t(`adminFunctions.forcedtoframestate.lastModified`)}
          </p>
          <p>{forcedToFrameUpdatedDate}</p>
        </div>
        <div>
          <p style={{ fontWeight: 'bold' }}>
            {t(`adminFunctions.forcedtoframestate.changeStatus`)}
          </p>
          <ToggleButton
            id={''}
            label={undefined}
            checked={forcedToFrameState.isOpen}
            disabled={isDisabled}
            onChange={handleForcedToFrameStatusChange}
          ></ToggleButton>
        </div>
      </Fieldset>
      <Fieldset
        border
        heading={t(`adminFunctions.forcedtoframestate.moveData`) ?? ''}
        style={{ display: 'flex', flexDirection: 'row', gap: '60px', marginTop: '30px' }}
      >
        <div>
          <p>{t(`adminFunctions.forcedtoframestate.updateDataInfo`)}</p>
          <p style={{ fontWeight: 'bold' }}>
            {t(`adminFunctions.forcedtoframestate.dataLastUpdated`)}
          </p>
          <p>{forcedToFrameDataUpdatedDate}</p>
        </div>
        <Button
          style={{ height: '50%', marginTop: '14px' }}
          disabled={isDisabled}
          onClick={handleForcedToFrameDataUpdate}
        >
          {t(`adminFunctions.forcedtoframestate.updateData`)}
        </Button>
      </Fieldset>
    </div>
  );
};

export default memo(AdminForcedToFrame);
