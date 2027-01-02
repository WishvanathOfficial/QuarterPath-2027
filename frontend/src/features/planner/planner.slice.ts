import { createSlice } from '@reduxjs/toolkit';
import { sessionExpired } from '../auth/auth.slice';
import { signIn, signInDemo, signOut, signUp } from '../auth/auth.thunks';
import { loadPlan, savePlan } from './planner.thunks';
import type { Plan } from './planner.types';

export interface PlannerState {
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
    clearPlanner: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadPlan.pending, (state, action) => {
        if (state.ownerId !== action.meta.arg.id) state.plan = null;
        state.requestId = action.meta.requestId;
        state.ownerId = action.meta.arg.id;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(savePlan.pending, (state, action) => {
        if (state.ownerId !== action.meta.arg.user.id) return;
        state.requestId = action.meta.requestId;
        state.error = null;
        state.status = 'loading';
      })
      .addCase(loadPlan.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId || state.ownerId !== action.payload.ownerId)
          return;
        state.plan = action.payload.plan;
        state.status = 'succeeded';
      })
      .addCase(savePlan.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId || state.ownerId !== action.payload.ownerId)
          return;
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

export const { clearPlanner } = plannerSlice.actions;
export default plannerSlice.reducer;
