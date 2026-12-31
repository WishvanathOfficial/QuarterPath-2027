import type { RootState } from '../../app/store';

export const selectUser = (state: RootState) => state.auth.user;
export const selectAuthReady = (state: RootState) => state.auth.ready;
export const selectAuthStatus = (state: RootState) => state.auth.status;
export const selectAuthError = (state: RootState) => state.auth.error;
