import { createAsyncThunk } from '@reduxjs/toolkit';
import type { SessionUser } from '../auth/auth.types';
import { plannerApi } from './planner.api';
import type { Plan } from './planner.types';

const rejection = (error: unknown) =>
  error instanceof Error ? error.message : 'Unable to read planner data.';

export const loadPlan = createAsyncThunk(
  'planner/load',
  async (user: SessionUser, { rejectWithValue }) => {
    try {
      return { ownerId: user.id, plan: plannerApi.read(user) };
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
);

export const savePlan = createAsyncThunk(
  'planner/save',
  async ({ user, plan }: { user: SessionUser; plan: Plan }, { rejectWithValue }) => {
    try {
      return { ownerId: user.id, plan: plannerApi.save(user, plan) };
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
);
