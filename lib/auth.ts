// This file is assumed to exist and is crucial for authentication logic.
// It defines how user data is stored and retrieved from localStorage.

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: 'ADMIN' | 'USER';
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
      // Basic validation and type assertion to ensure data integrity
      if (user && typeof user.id === 'number' && typeof user.fullName === 'string' && typeof user.email === 'string') {
        const authenticatedUser: AuthUser = {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: (authRole === 'ADMIN' || authRole === 'USER') ? authRole : (user.role === 'ADMIN' || user.role === 'USER' ? user.role : 'USER') // Prioritize authRole, then user.role, default to USER
        };
        return authenticatedUser;
      } else {
        console.warn("Incomplete or invalid user data in localStorage, clearing auth.");
        clearAuth();
      }
    }
  } catch (error) {
    console.error("Failed to parse authUser from localStorage, clearing auth.", error);
    clearAuth(); // Clear corrupted data
  }
  return null;
}

export function clearAuth() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUser');
    localStorage.removeItem('authRole');
    // Note: Redirection to login page after clearing auth should typically be handled by the component that calls clearAuth
    // e.g., router.push('/login');
  }
}