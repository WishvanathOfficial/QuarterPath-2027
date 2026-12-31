import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { signIn, signInDemo, signOut, signUp } from '../auth/auth.thunks';
import { loadPlan, savePlan } from './planner.thunks';
import type { Plan } from './planner.types';

export interface PlannerState {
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
    setPlanSnapshot: (state, action: PayloadAction<{ ownerId: string; plan: Plan | null }>) => {
      state.ownerId = action.payload.ownerId;
      state.plan = action.payload.plan;
      state.status = action.payload.plan ? 'succeeded' : 'failed';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadPlan.pending, (state, action) => {
        if (state.ownerId !== action.meta.arg.id) state.plan = null;
        state.ownerId = action.meta.arg.id;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadPlan.fulfilled, (state, action) => {
        if (state.ownerId !== action.payload.ownerId) return;
        state.plan = action.payload.plan;
        state.status = 'succeeded';
      })
      .addCase(savePlan.fulfilled, (state, action) => {
        if (state.ownerId !== action.payload.ownerId) return;
        state.plan = action.payload.plan;
        state.status = 'succeeded';
      })
      .addCase(loadPlan.rejected, (state, action) => {
        state.status = 'failed';
        state.error = String(action.payload ?? action.error.message);
      })
      .addCase(savePlan.rejected, (state, action) => {
        state.status = 'failed';
        state.error = String(action.payload ?? action.error.message);
      })
      .addCase(signOut.fulfilled, () => initialState)
      .addCase(signIn.fulfilled, () => initialState)
      .addCase(signUp.fulfilled, () => initialState)
      .addCase(signInDemo.fulfilled, () => initialState);
  },
});

export const { clearPlanner, setPlanSnapshot } = plannerSlice.actions;
export default plannerSlice.reducer;
