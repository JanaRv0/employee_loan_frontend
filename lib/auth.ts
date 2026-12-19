export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: 'ADMIN' | 'USER';
  mustChangePassword?: boolean;
}

export function getAuthUser(): AuthUser | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const userString = localStorage.getItem('authUser');
    const authRole = localStorage.getItem('authRole');

    if (userString) {
      const user = JSON.parse(userString);
      if (user && typeof user.id === 'number' && typeof user.fullName === 'string' && typeof user.email === 'string') {
        const authenticatedUser: AuthUser = {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role:
            authRole === 'ADMIN' || authRole === 'USER'
              ? authRole
              : user.role === 'ADMIN' || user.role === 'USER'
                ? user.role
                : 'USER',
          mustChangePassword: Boolean(user.mustChangePassword),
        };
        return authenticatedUser;
      } else {
        console.warn('Incomplete or invalid user data in localStorage, clearing auth.');
        clearAuth();
      }
    }
  } catch (error) {
    console.error('Failed to parse authUser from localStorage, clearing auth.', error);
    clearAuth();
  }
  return null;
}

export function updateStoredUser(partial: Partial<AuthUser>) {
  if (typeof window === 'undefined') return;
  const current = getAuthUser();
  if (!current) return;
  const updated: AuthUser = { ...current, ...partial };
  localStorage.setItem('authUser', JSON.stringify(updated));
  if (updated.role) {
    localStorage.setItem('authRole', updated.role);
  }
}

export function clearAuth() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUser');
    localStorage.removeItem('authRole');
  }
}
