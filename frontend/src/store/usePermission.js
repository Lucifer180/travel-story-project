import { useAuthStore } from './useAuthStore';

// true when the logged-in user may do this, e.g. usePermission('deleteStories').
// While the user is still loading everything counts as allowed; the server
// checks again on every request anyway.
export const usePermission = (permission) =>
    useAuthStore((s) => {
        if (!s.user) return true;
        if (s.user.role === 'admin') return true;
        return s.user.permissions?.[permission] !== false;
    });

export const useIsAdmin = () => useAuthStore((s) => s.user?.role === 'admin');
