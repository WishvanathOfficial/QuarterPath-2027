import { createSlice } from '@reduxjs/toolkit';
import { authApi } from './auth.api';
import { restoreSession, signIn, signInDemo, signOut, signUp } from './auth.thunks';
import type { SessionUser } from './auth.types';

interface AuthState {
  user: SessionUser | null;
  ready: boolean;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
}

const initialState: AuthState = {
  user: authApi.readSession(),
  ready: Boolean(authApi.readSession()) || !window.sessionStorage.getItem('quarterpath.owner'),
  status: 'idle',
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionExpired(state) {
      if (state.user?.demo) return;
      state.user = null;
      state.ready = true;
      state.status = 'idle';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        if (!state.ready) {
          state.status = 'idle';
          state.ready = true;
          state.user = action.payload;
        }
      })
      .addCase(restoreSession.rejected, (state) => {
        state.status = 'failed';
        state.ready = true;
      })
      .addCase(signOut.pending, (state) => {
        state.user = null;
        state.ready = false;
        state.status = 'idle';
      })
      .addCase(signOut.fulfilled, (state) => {
        state.ready = true;
      })
      .addCase(signOut.rejected, (state) => {
        state.ready = true;
        state.error = 'Local session cleared. Server logout failed.';
      })
      .addCase(signIn.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(signUp.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(signIn.fulfilled, (state, action) => {
        state.ready = true;
        state.user = action.payload;
        state.status = 'succeeded';
      })
      .addCase(signUp.fulfilled, (state, action) => {
        state.ready = true;
        state.user = action.payload;
        state.status = 'succeeded';
      })
      .addCase(signInDemo.fulfilled, (state, action) => {
        state.ready = true;
        state.user = action.payload;
        state.status = 'succeeded';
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

export const { sessionExpired } = authSlice.actions;
export default authSlice.reducer;
