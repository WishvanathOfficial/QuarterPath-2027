import { combineReducers, configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/auth.slice';
import plannerReducer from '../features/planner/planner.slice';

const rootReducer = combineReducers({ auth: authReducer, planner: plannerReducer });

export const store = configureStore({ reducer: rootReducer });
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
