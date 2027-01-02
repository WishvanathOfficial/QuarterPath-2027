import { createAsyncThunk } from '@reduxjs/toolkit';
import { authApi } from './auth.api';
import type { Credentials, SignUpDetails } from './auth.types';

import { errorMessage as rejection } from '../../lib/errors';
import type { SessionUser } from './auth.types';
export const restoreSession = createAsyncThunk('auth/restore', () => authApi.restore());

export const signUp = createAsyncThunk(
  'auth/signUp',
  async (details: SignUpDetails, { rejectWithValue }) => {
    try {
      return await authApi.signUp(details);
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
);

export const signIn = createAsyncThunk(
  'auth/signIn',
  async (credentials: Credentials, { rejectWithValue }) => {
    try {
      return await authApi.signIn(credentials);
    } catch (error) {
      return rejectWithValue(rejection(error));
    }
  },
);

export const signInDemo = createAsyncThunk('auth/signInDemo', async () => authApi.signInDemo());
export const signOut = createAsyncThunk('auth/signOut', async (user: SessionUser | null) =>
  authApi.signOut(user),
);
