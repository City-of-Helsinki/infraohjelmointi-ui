import { ReportRow } from '@/components/Report';
import { reportGroups, viewerReports } from '@/interfaces/reportInterfaces';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '@/hooks/common';
import './styles.css';
import { selectIsPlanningLoading } from '@/reducers/planningSlice';
import { setLoading, clearLoading } from '@/reducers/loaderSlice';
import { selectUser } from '@/reducers/authSlice';
import { isUserOnlyViewer } from '@/utils/userRoleHelpers';
import { useEffect, useMemo } from 'react';

const ReportsView = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const isPlanningLoading = useAppSelector(selectIsPlanningLoading);
  const user = useAppSelector(selectUser);
  const LOADING_DATA_ID = 'loading-data';

  const visibleGroups = useMemo(() => {
    if (!isUserOnlyViewer(user)) return reportGroups;
    return reportGroups
      .map((group) => ({
        ...group,
        reports: group.reports.filter((r) => viewerReports.includes(r)),
      }))
      .filter((group) => group.reports.length > 0);
  }, [user]);

  useEffect(() => {
    if (isPlanningLoading) {
      dispatch(setLoading({ text: 'Loading data data', id: LOADING_DATA_ID }));
    } else {
      dispatch(clearLoading(LOADING_DATA_ID));
    }
  }, [isPlanningLoading, dispatch]);

  return (
    <div className="reports-view" data-testid="reports-view">
      <h1 className="heading-xl" data-testid="reports-title">
        {t('reports')}
      </h1>
      {visibleGroups.map((group) => (
        <section key={group.id} className="reports-group" data-testid={`reports-group-${group.id}`}>
          <h2 className="heading-l">{t(`reportGroups.${group.id}`)}</h2>
          {group.reports.map((r) => (
            <ReportRow key={r} type={r} />
          ))}
        </section>
      ))}
    </div>
  );
};

export default ReportsView;
