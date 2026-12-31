import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';

export const selectPlanner = (state: RootState) => state.planner.plan;
export const selectPlannerStatus = (state: RootState) => state.planner.status;
export const selectPlannerError = (state: RootState) => state.planner.error;
export const selectTasks = createSelector(selectPlanner, (plan) => plan?.tasks ?? []);
export const selectGoals = createSelector(selectPlanner, (plan) => plan?.goals ?? []);
