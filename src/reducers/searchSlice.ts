import { ISearchForm } from '@/interfaces/formInterfaces';
import { ISearchResultsQuery, SearchLimit, SearchOrder } from '@/interfaces/searchInterfaces';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { RootState } from '@/store';

interface ISearchState {
  open: boolean;
  form: ISearchForm;
  submittedForm: ISearchForm;
  activeSearchRequest: ISearchResultsQuery | null;
  lastSearchParams: string;
  searchLimit: SearchLimit;
  searchOrder: SearchOrder;
}

export const initialSearchForm = {
  freeSearchParams: {},
  masterClass: [],
  class: [],
  subClass: [],
  programmedYes: false,
  programmedNo: false,
  hkrIds: [],
  withoutHkrId: false,
  personPlanning: { value: '', label: '' },
  personConstruction: { value: '', label: '' },
  programmedYearMin: { value: '', label: '' },
  programmedYearMax: { value: '', label: '' },
  phase: { value: '', label: '' },
  responsiblePerson: { value: '', label: '' },
  district: [],
  division: [],
  subDivision: [],
  category: { value: '', label: '' },
};

const initialState: ISearchState = {
  open: false,
  form: initialSearchForm,
  submittedForm: initialSearchForm,
  activeSearchRequest: null,
  lastSearchParams: '',
  searchLimit: '10',
  searchOrder: 'new',
};

export const searchSlice = createSlice({
  name: 'search',
  initialState: initialState,
  reducers: {
    toggleSearch(state) {
      return { ...state, open: !state.open };
    },
    setSearchForm(state, action: PayloadAction<ISearchForm>) {
      return { ...state, form: { ...state.form, ...action.payload } };
    },
    setLastSearchParams(state, action: PayloadAction<string>) {
      return { ...state, lastSearchParams: action.payload };
    },
    setActiveSearchRequest(state, action: PayloadAction<ISearchResultsQuery | null>) {
      return { ...state, activeSearchRequest: action.payload };
    },
    setSearchLimit(state, action: PayloadAction<SearchLimit>) {
      return { ...state, searchLimit: action.payload };
    },
    setSearchOrder(state, action: PayloadAction<SearchOrder>) {
      return { ...state, searchOrder: action.payload };
    },
    clearSearchState(state) {
      return {
        ...state,
        form: initialSearchForm,
        submittedForm: initialSearchForm,
        activeSearchRequest: null,
        lastSearchParams: initialState.lastSearchParams,
      };
    },
    setSubmittedSearchForm(state, action: PayloadAction<ISearchForm>) {
      return {
        ...state,
        form: { ...state.form, ...action.payload },
        submittedForm: { ...state.form, ...action.payload },
      };
    },
  },
});

export const selectOpen = (state: RootState) => state.search.open;
export const selectSearchForm = (state: RootState) => state.search.form;
export const selectSubmittedSearchForm = (state: RootState) => state.search.submittedForm;
export const selectActiveSearchRequest = (state: RootState) => state.search.activeSearchRequest;
export const selectLastSearchParams = (state: RootState) => state.search.lastSearchParams;
export const selectSearchLimit = (state: RootState) => state.search.searchLimit;
export const selectSearchOrder = (state: RootState) => state.search.searchOrder;

export const {
  toggleSearch,
  setSearchForm,
  clearSearchState,
  setSubmittedSearchForm,
  setLastSearchParams,
  setActiveSearchRequest,
  setSearchLimit,
  setSearchOrder,
} = searchSlice.actions;

export default searchSlice.reducer;
