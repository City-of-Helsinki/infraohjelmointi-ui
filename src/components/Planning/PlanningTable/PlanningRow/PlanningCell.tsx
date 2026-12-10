import { FC, memo, useCallback, useMemo, useRef, useState } from 'react';
import { IPlanningCell, IPlanningRow, PlanningRowType } from '@/interfaces/planningInterfaces';
import moment from 'moment';
import PlanningForecastSums from './PlanningForecastSums';
import { useAppDispatch, useAppSelector } from '@/hooks/common';
import {
  selectForcedToFrame,
  selectNotesModalOpen,
  selectPlanningMode,
  selectSelectedYears,
  selectStartYear,
  setNotesModalData,
  setNotesModalOpen,
} from '@/reducers/planningSlice';
import { removeHoveredClassFromMonth, setHoveredClassToMonth } from '@/utils/common';
import { usePatchCoordinationClassMutation } from '@/api/classApi';
import { IClass, IClassPatchRequest } from '@/interfaces/classInterfaces';
import useOnClickOutsideRef from '@/hooks/useOnClickOutsideRef';
import './styles.css';
import useNumberInput from '@/hooks/useNumberInput';
import { usePatchCoordinationLocationMutation } from '@/api/locationApi';
import { useGetCoordinatorNotesQuery } from '@/api/coordinatorNotesApi';
import { selectUser } from '@/reducers/authSlice';
import { isUserCoordinator } from '@/utils/userRoleHelpers';
import { formattedNumberToNumber } from '@/utils/calculations';
import { getGroupSapCurrentYearByYear } from '@/reducers/sapCostSlice';
import { clearLoading, setLoading } from '@/reducers/loaderSlice';
import {
  updateClass,
  updateCollectiveSubLevel,
  updateMasterClass,
  updateOtherClassification,
  updateOtherClassificationSubLevel,
  updateSubClass,
} from '@/reducers/classSlice';
import { updateDistrict } from '@/reducers/locationSlice';
import { ILocation } from '@/interfaces/locationInterfaces';

import { CoordinatorNotesModal } from '@/components/CoordinatorNotesModal';
import { IconAlertCircle, IconSpeechbubble, IconSpeechbubbleText } from 'hds-react';
import { useLocation } from 'react-router';
import TooltipWrapper from './HoverTooltip/TooltipWrapper';

interface IPlanningCellProps extends IPlanningRow {
  cell: IPlanningCell;
  type: PlanningRowType;
  id: string;
}

const PlanningCell: FC<IPlanningCellProps> = ({ type, id, cell, name }) => {
  const dispatch = useAppDispatch();
  const [patchCoordinationClass] = usePatchCoordinationClassMutation();
  const [patchCoordinationLocation] = usePatchCoordinationLocationMutation();
  const {
    plannedBudget,
    deviation,
    year,
    isCurrentOrPastYear,
    isFrameBudgetOverlap,
    displayFrameBudget,
    budgetChange,
  } = cell;

  const user = useAppSelector(selectUser);
  const { pathname } = useLocation();
  const mode = useAppSelector(selectPlanningMode);
  const [editFrameBudget, setEditFrameBudget] = useState(false);
  const selectedYears = useAppSelector(selectSelectedYears);
  const startYear = useAppSelector(selectStartYear);
  const forcedToFrame = useAppSelector(selectForcedToFrame);
  const groupSapByYear = useAppSelector(getGroupSapCurrentYearByYear);
  const groupSapCurrentYear = groupSapByYear[year] ?? {};

  const { value, onChange, setInputValue } = useNumberInput(displayFrameBudget);
  const UPDATE_CELL_DATA = 'update-cell-data';

  const editFrameBudgetInputRef = useRef<HTMLInputElement>(null);

  const notesModalOpen = useAppSelector(selectNotesModalOpen);

  // Select only a boolean so cells re-render only when their own note status changes
  const { hasNotes } = useGetCoordinatorNotesQuery(undefined, {
    skip: !pathname.includes('coordination'),
    selectFromResult: ({ data }) => ({
      hasNotes: !!data?.some((note) => note.year === year && note.coordinatorClass === id),
    }),
  });

  const toggleCoordinatorNotesModal = useCallback(() => {
    const isCurrentModalOpen =
      notesModalOpen.isOpen && notesModalOpen.id === id && notesModalOpen.selectedYear === year;

    if (isCurrentModalOpen) {
      dispatch(setNotesModalOpen({ isOpen: false, id: '', selectedYear: null }));
      return;
    }

    dispatch(setNotesModalOpen({ isOpen: true, id, selectedYear: year }));
    dispatch(setNotesModalData({ name, id }));
  }, [dispatch, id, name, notesModalOpen, year]);

  const onEditFrameBudget = useCallback(() => {
    setEditFrameBudget((current) => !current);
  }, []);

  useOnClickOutsideRef(editFrameBudgetInputRef, onEditFrameBudget, editFrameBudget);

  const onPatchFrameBudget = () => {
    // Don't patch anything the value is undefined or not changed
    if (
      !value ||
      !displayFrameBudget ||
      formattedNumberToNumber(displayFrameBudget) === parseInt(value)
    ) {
      return;
    }

    // If negative value, do not send request
    if (parseInt(value) < 0) {
      return;
    }

    dispatch(
      setLoading({
        text: 'Update data',
        id: UPDATE_CELL_DATA,
      }),
    );

    const budgetChangeNumber = budgetChange ? formattedNumberToNumber(budgetChange) : 0;
    const valueNumber = formattedNumberToNumber(value);

    // If the budget change is greater than the patched value we will only patch the input value
    // otherwise we patch the value - budget change
    const valueToPatch =
      valueNumber < budgetChangeNumber ? valueNumber : valueNumber - budgetChangeNumber;

    const request: IClassPatchRequest = {
      id,
      data: {
        finances: {
          year: startYear,
          [cell.key]: {
            frameBudget: valueToPatch,
          },
        },
        forcedToFrame: forcedToFrame,
      },
    };

    const reduxViewType = forcedToFrame ? 'forcedToFrame' : 'coordination';

    const updateCellState = (updatedData: IClass | ILocation) => {
      switch (type) {
        case 'masterClass':
          dispatch(updateMasterClass({ data: updatedData as IClass, type: reduxViewType }));
          break;
        case 'class':
          dispatch(updateClass({ data: updatedData as IClass, type: reduxViewType }));
          break;
        case 'subClass':
          dispatch(updateSubClass({ data: updatedData as IClass, type: reduxViewType }));
          break;
        case 'collectiveSubLevel':
          dispatch(updateCollectiveSubLevel({ data: updatedData as IClass, type: reduxViewType }));
          break;
        case 'otherClassification':
          dispatch(updateOtherClassification({ data: updatedData as IClass, type: reduxViewType }));
          break;
        case 'otherClassificationSubLevel':
          dispatch(
            updateOtherClassificationSubLevel({ data: updatedData as IClass, type: reduxViewType }),
          );
          break;
        case 'district':
        case 'districtPreview':
        case 'subLevelDistrict':
          dispatch(updateDistrict({ data: updatedData as ILocation, type: reduxViewType }));
          break;
        default:
          break;
      }
    };

    if (type === 'district' || type === 'districtPreview' || type === 'subLevelDistrict') {
      patchCoordinationLocation(request)
        .unwrap()
        .then((updatedLocation) => {
          if (updatedLocation) {
            updateCellState(updatedLocation);
          }
        })
        .catch((e) => console.log('Error patching coordination location: ', e))
        .finally(() => {
          dispatch(clearLoading(UPDATE_CELL_DATA));
        });
    } else {
      patchCoordinationClass(request)
        .unwrap()
        .then((updatedClass) => {
          if (updatedClass) {
            updateCellState(updatedClass);
          }
        })
        .catch((e) => console.log('Error patching coordination class: ', e))
        .finally(() => {
          dispatch(clearLoading(UPDATE_CELL_DATA));
        });
    }
  };

  const checkValue = () => {
    setInputValue(formattedNumberToNumber(displayFrameBudget));
  };

  const budgetOverlapAlertIcon = useMemo(
    () => isFrameBudgetOverlap && <IconAlertCircle className="budget-overlap-circle" />,
    [isFrameBudgetOverlap],
  );

  const isEditFrameBudgetDisabled = useMemo(
    () => !isUserCoordinator(user) || mode !== 'coordination',
    [mode, user],
  );

  const totalBudgetTooltipType = type === 'group' ? 'group' : 'class';

  return (
    <>
      <td
        className={`planning-cell ${type} ${forcedToFrame ? 'framed' : ''}`}
        data-testid={`cell-${id}-${year}`}
      >
        {!editFrameBudget && (
          <button
            className="h-full w-full"
            disabled={isEditFrameBudgetDisabled}
            aria-label="edit framed budget"
            data-testid={`edit-framed-budget-${id}-${year}`}
            onClick={onEditFrameBudget}
          >
            <TooltipWrapper
              className="planning-cell-container"
              translationKey={`tooltips.totalBudgets.${totalBudgetTooltipType}`}
            >
              <>
                <span data-testid={`planned-budget-${id}-${year}`} className="planning-budget">
                  {plannedBudget}
                </span>
                <span
                  data-testid={`frame-budget-${id}-${year}`}
                  id={`frame-budget-${id}-${year}`}
                  className={isFrameBudgetOverlap ? 'text-engel' : 'text-white'}
                >
                  {budgetOverlapAlertIcon}
                  {displayFrameBudget}
                </span>
                <span
                  data-testid={`deviation-${id}-${year}`}
                  className={`planning-cell-deviation ${forcedToFrame ? 'framed' : ''}`}
                >
                  {deviation}
                </span>
              </>
            </TooltipWrapper>
          </button>
        )}
        {editFrameBudget && (
          // height 0 prevents the table cell from growing
          <div className="frame-budget-container">
            <input
              autoFocus
              id="edit-frame-budget-input"
              className="frame-budget-input"
              type="text"
              inputMode="numeric"
              onBlur={onPatchFrameBudget}
              ref={editFrameBudgetInputRef}
              value={value}
              onChange={onChange}
              onFocus={checkValue}
            />
          </div>
        )}
      </td>
      {/* There will be data generated here (at least for the first year) in future tasks */}
      {selectedYears.includes(year) && (
        <>
          {isCurrentOrPastYear && (
            <PlanningForecastSums cell={cell} id={id} type={type} sapCosts={groupSapCurrentYear} />
          )}
          {moment.months().map((m, monthIndex) => {
            const hoverKey = `${year}-${m}`;
            // Coordinator notes are shown in the first month cell
            if (pathname.includes('coordination') && monthIndex === 0) {
              return (
                <td
                  key={`coordination-${id}-${m}`}
                  className={`monthly-cell ${type} hoverable-${hoverKey} ${
                    forcedToFrame ? 'framed' : ''
                  }`}
                  onMouseOver={() => setHoveredClassToMonth(hoverKey)}
                  onFocus={() => setHoveredClassToMonth(hoverKey)}
                  onMouseLeave={() => removeHoveredClassFromMonth(hoverKey)}
                >
                  <button id="coordinator-note" onClick={toggleCoordinatorNotesModal}>
                    {hasNotes ? (
                      <IconSpeechbubbleText color="white" />
                    ) : (
                      <IconSpeechbubble color="white" />
                    )}
                  </button>
                  <CoordinatorNotesModal id={id} type={type} selectedYear={year} />
                </td>
              );
            }
            return (
              <td
                key={`${year}-${id}-${m}`}
                className={`monthly-cell ${type} hoverable-${hoverKey} ${
                  forcedToFrame ? 'framed' : ''
                }`}
                onMouseOver={() => setHoveredClassToMonth(hoverKey)}
                onFocus={() => setHoveredClassToMonth(hoverKey)}
                onMouseLeave={() => removeHoveredClassFromMonth(hoverKey)}
              />
            );
          })}
        </>
      )}
    </>
  );
};

export default memo(PlanningCell);
