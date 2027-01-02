import axios from 'axios';
import { createAsyncThunk } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import type { SessionUser } from '../auth/auth.types';
import { type Edit, plannerApi } from './planner.api';
import type { Plan, ReportPeriod, ReportQuery } from './planner.types';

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

export const savePlan = createAsyncThunk.withTypes<{
  rejectValue: string;
  rejectedMeta: { conflict: boolean };
}>()(
  'planner/save',
  async (
    { user, plan, edit }: { user: SessionUser; plan: Plan; edit: Edit },
    { rejectWithValue },
  ) => {
    try {
      return { ownerId: user.id, plan: await plannerApi.save(user, plan, edit) };
    } catch (error) {
      const conflict =
        axios.isAxiosError(error) &&
        error.response?.status === 409 &&
        error.response.data?.error?.code === 'VERSION_CONFLICT';
      if (edit.kind === 'restore' && axios.isAxiosError(error) && !error.response)
        return rejectWithValue(
          'Could not confirm the replacement. Retry the same preview to check it safely.',
          { conflict: false },
        );
      return rejectWithValue(rejection(error), { conflict });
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

export const downloadCsv = createAsyncThunk(
  'planner/csv',
  async (
    { user, period, version }: { user: SessionUser; period: ReportPeriod; version: number },
    { rejectWithValue },
  ) => {
    try {
      return await plannerApi.csv(user, period, version);
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
  {
    condition: ({ user, version }, { getState }) => {
      const { planner, auth } = getState() as RootState;
      return (
        !user.demo &&
        auth.user?.id === user.id &&
        planner.ownerId === user.id &&
        planner.plan?.version === version &&
        !planner.csvRequest
      );
    },
  },
);

export const loadReport = createAsyncThunk(
  'planner/report',
  async (query: ReportQuery, { rejectWithValue }) => {
    try {
      return await plannerApi.report(query);
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
  {
    condition: (query, { getState }) => {
      const { auth, planner } = getState() as RootState;
      return (
        !auth.user?.demo &&
        auth.user?.id === query.owner &&
        planner.ownerId === query.owner &&
        planner.plan?.version === query.version &&
        !(
          planner.report?.requestId &&
          planner.report.query.period === query.period &&
          planner.report.query.version === query.version &&
          planner.report.query.asOf === query.asOf
        )
      );
    },
  },
);

export const loadList = createAsyncThunk(
  'planner/list',
  async (query: import('./planner.types').ListQuery, { signal, rejectWithValue }) => {
    try {
      return await plannerApi.list(query, signal);
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
  {
    condition: (query, { getState }) => {
      const { auth, planner } = getState() as RootState;
      const cached = planner.list;
      return (
        !auth.user?.demo &&
        auth.user?.id === query.owner &&
        planner.ownerId === query.owner &&
        planner.plan?.version === query.version &&
        !(
          cached?.requestId &&
          cached.query.kind === query.kind &&
          cached.query.period === query.period &&
          cached.query.version === query.version
        )
      );
    },
  },
);
