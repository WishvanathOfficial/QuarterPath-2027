import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import App from './app/App';
import { store } from './app/store';
import { PlannerSync } from './app/PlannerSync';
import './styles/global.scss';

import { restoreSession } from './features/auth/auth.thunks';
import { sessionExpired } from './features/auth/auth.slice';
window.addEventListener('quarterpath:session-expired', () => store.dispatch(sessionExpired()));
if (!store.getState().auth.ready) void store.dispatch(restoreSession());
const root = document.getElementById('root');
if (!root) throw new Error('QuarterPath root element is missing.');
createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <PlannerSync />
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
