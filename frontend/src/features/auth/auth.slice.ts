import { createSlice } from '@reduxjs/toolkit';
import { authApi } from './auth.api';
import { signIn, signInDemo, signOut, signUp } from './auth.thunks';
import type { SessionUser } from './auth.types';

interface AuthState {
  user: SessionUser | null;
  ready: boolean;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
}

const initialState: AuthState = {
  user: authApi.readSession(),
  ready: true,
  status: 'idle',
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(signIn.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(signUp.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(signIn.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'succeeded';
      })
      .addCase(signUp.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'succeeded';
      })
      .addCase(signInDemo.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'succeeded';
      })
      .addCase(signOut.fulfilled, (state) => {
        state.user = null;
        state.status = 'idle';
      })
      .addCase(signIn.rejected, (state, action) => {
        state.status = 'failed';
        state.error = String(action.payload ?? action.error.message);
      })
      .addCase(signUp.rejected, (state, action) => {
        state.status = 'failed';
        state.error = String(action.payload ?? action.error.message);
      });
  },
});

export default authSlice.reducer;
