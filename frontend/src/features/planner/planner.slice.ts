import { createSlice } from '@reduxjs/toolkit';
import { sessionExpired } from '../auth/auth.slice';
import { signIn, signInDemo, signOut, signUp } from '../auth/auth.thunks';
import { loadList, loadReport, downloadCsv, loadPlan, savePlan } from './planner.thunks';
import type { ListQuery, ListData, Plan, ReportQuery, ReportMetrics } from './planner.types';

export interface PlannerState {
  list?: { query: ListQuery; requestId?: string; data?: Partial<ListData>; error?: string };
  report?: { query: ReportQuery; requestId?: string; metrics?: ReportMetrics; error?: string };
  conflict?: boolean;
  operation?: 'load' | 'save';
  csvRequest?: string;
  requestId?: string;
  ownerId: string | null;
  plan: Plan | null;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
}

const initialState: PlannerState = { ownerId: null, plan: null, status: 'idle', error: null };

const plannerSlice = createSlice({
  name: 'planner',
  initialState,
  reducers: {
    dismissConflict(state) {
      state.conflict = false;
    },
    clearPlanner: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadList.pending, (state, action) => {
        state.list = { query: action.meta.arg, requestId: action.meta.requestId };
      })
      .addCase(loadList.fulfilled, (state, action) => {
        if (
          state.list?.requestId === action.meta.requestId &&
          state.plan?.version === action.meta.arg.version
        )
          state.list = { query: action.meta.arg, data: action.payload };
      })
      .addCase(loadList.rejected, (state, action) => {
        if (state.list?.requestId === action.meta.requestId)
          state.list = {
            query: action.meta.arg,
            error: String(action.payload ?? action.error.message),
          };
      })
      .addCase(loadReport.pending, (state, action) => {
        state.report = { query: action.meta.arg, requestId: action.meta.requestId };
      })
      .addCase(loadReport.fulfilled, (state, action) => {
        if (
          state.report?.requestId === action.meta.requestId &&
          state.plan?.version === action.meta.arg.version
        )
          state.report = { query: action.meta.arg, metrics: action.payload };
      })
      .addCase(loadReport.rejected, (state, action) => {
        if (state.report?.requestId === action.meta.requestId)
          state.report = {
            query: action.meta.arg,
            error: String(action.payload ?? action.error.message),
          };
      })
      .addCase(downloadCsv.pending, (state, action) => {
        state.csvRequest = action.meta.requestId;
      })
      .addCase(downloadCsv.fulfilled, (state, action) => {
        if (state.csvRequest === action.meta.requestId) delete state.csvRequest;
      })
      .addCase(downloadCsv.rejected, (state, action) => {
        if (state.csvRequest === action.meta.requestId) delete state.csvRequest;
      })
      .addCase(loadPlan.pending, (state, action) => {
        state.operation = 'load';
        if (state.ownerId !== action.meta.arg.id) state.plan = null;
        state.requestId = action.meta.requestId;
        state.ownerId = action.meta.arg.id;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(savePlan.pending, (state, action) => {
        state.operation = 'save';
        if (state.ownerId !== action.meta.arg.user.id) return;
        state.requestId = action.meta.requestId;
        state.error = null;
        state.status = 'loading';
      })
      .addCase(loadPlan.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId || state.ownerId !== action.payload.ownerId)
          return;
        state.conflict = false;
        state.plan = action.payload.plan;
        state.status = 'succeeded';
      })
      .addCase(savePlan.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId || state.ownerId !== action.payload.ownerId)
          return;
        state.conflict = false;
        state.plan = action.payload.plan;
        state.status = 'succeeded';
      })
      .addCase(loadPlan.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = 'failed';
        state.error = String(action.payload ?? action.error.message);
      })
      .addCase(savePlan.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.conflict = action.meta.rejectedWithValue && action.meta.conflict;
        state.status = 'failed';
        state.error = String(action.payload ?? action.error.message);
      })
      .addCase(sessionExpired, () => initialState)
      .addCase(signOut.pending, () => initialState)
      .addCase(signIn.fulfilled, () => initialState)
      .addCase(signUp.fulfilled, () => initialState)
      .addCase(signInDemo.fulfilled, () => initialState);
  },
});

export const { clearPlanner, dismissConflict } = plannerSlice.actions;
export default plannerSlice.reducer;
