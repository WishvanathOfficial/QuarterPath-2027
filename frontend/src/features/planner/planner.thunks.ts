import { createAsyncThunk } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { SessionUser } from '../auth/auth.types';
import { type Edit, plannerApi } from './planner.api';
import type { Plan } from './planner.types';

import { errorMessage as rejection } from '../../lib/errors';

export const loadPlan = createAsyncThunk(
  'planner/load',
  async (user: SessionUser, { rejectWithValue }) => {
    try {
      return { ownerId: user.id, plan: await plannerApi.read(user) };
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
);

export const savePlan = createAsyncThunk(
  'planner/save',
  async (
    { user, plan, edit }: { user: SessionUser; plan: Plan; edit: Edit },
    { rejectWithValue },
  ) => {
    try {
      return { ownerId: user.id, plan: await plannerApi.save(user, plan, edit) };
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
  {
    condition: ({ user }, { getState }) => {
      const { planner, auth } = getState() as RootState;
      return (
        auth.user?.id === user.id && planner.ownerId === user.id && planner.status !== 'loading'
      );
    },
  },
);

export const downloadPlan = createAsyncThunk(
  'planner/download',
  async (user: SessionUser, { rejectWithValue }) => {
    try {
      return await plannerApi.export(user);
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
);
export const previewPlan = createAsyncThunk(
  'planner/preview',
  async (
    { user, version, backup }: { user: SessionUser; version: number; backup: Plan },
    { rejectWithValue },
  ) => {
    try {
      return await plannerApi.preview(user, version, backup);
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
);
