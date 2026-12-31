import { createAsyncThunk } from '@reduxjs/toolkit';
import { authApi } from './auth.api';
import type { Credentials, SignUpDetails } from './auth.types';

const rejection = (error: unknown) =>
  error instanceof Error ? error.message : 'Unable to complete this request.';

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
export const signOut = createAsyncThunk('auth/signOut', async () => authApi.signOut());
