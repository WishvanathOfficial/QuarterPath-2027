import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectAuthReady, selectUser } from './auth.selectors';
import { signIn, signInDemo, signOut, signUp } from './auth.thunks';
import type { SessionUser } from './auth.types';

export function useAuth() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const ready = useAppSelector(selectAuthReady);
  return {
    user,
    ready,
    signIn: (details: Parameters<typeof signIn>[0]) => dispatch(signIn(details)).unwrap(),
    signUp: (details: Parameters<typeof signUp>[0]) => dispatch(signUp(details)).unwrap(),
    signInDemo: () => dispatch(signInDemo()).unwrap(),
    signOut: () => dispatch(signOut()).unwrap(),
  };
}

export function useRequiredUser(): SessionUser {
  const user = useAppSelector(selectUser);
  if (!user) throw new Error('A signed-in user is required for this page.');
  return user;
}
