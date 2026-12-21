import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api/admin";
import { onUnauthorized, session } from "../api/client";

const AuthContext = createContext(null);
const ADMIN_TYPES = ["super_admin", "sub_admin"];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => session.get().user || null);
  const [flash, setFlash] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    onUnauthorized(() => setUser(null));
  }, []);

  // Permissions can change while a session is open, so re-read them from GET /auth/me on load.
  useEffect(() => {
    if (!session.get().accessToken) return;
    api
      .me()
      .then((response) => {
        const account = response.data;
        if (!account) return;
        if (!ADMIN_TYPES.includes(account.roleType)) {
          session.set(null);
          setUser(null);
          return;
        }
        session.set({ ...session.get(), user: account });
        setUser(account);
      })
      .catch(() => {});
  }, []);

  const notify = useCallback((text, tone = "good") => {
    setFlash({ text, tone });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(null), 3500);
  }, []);

  // The API accepts { email, password } or { identifier, password } where identifier is an email or phone.
  const login = useCallback(async (identifier, password) => {
    const value = identifier.trim();
    const response = await api.login(value.includes("@") ? { email: value, password } : { identifier: value, password });
    const data = response.data || {};
    const accessToken = data.accessToken || data.tokens?.accessToken;
    const refreshToken = data.refreshToken || data.tokens?.refreshToken;
    const account = data.user;
    if (!accessToken || !account) throw new Error("Login response is missing the token or user.");
    if (!ADMIN_TYPES.includes(account.roleType)) throw new Error("This account is not an admin.");
    session.set({ accessToken, refreshToken, user: account });
    setUser(account);
  }, []);

  const logout = useCallback(() => {
    session.set(null);
    setUser(null);
  }, []);

  const isSuper = user?.roleType === "super_admin";

  const can = useCallback(
    (module, action = "read") => isSuper || Boolean(user?.permissions?.[module]?.[action]),
    [isSuper, user],
  );

  // Runs a mutation, shows the API message or error, and returns the envelope or null.
  const run = useCallback(
    async (promise, successText) => {
      try {
        const result = await promise;
        notify(successText || result?.message || "Saved.");
        return result || {};
      } catch (error) {
        notify(error.message || "Something went wrong.", "bad");
        return null;
      }
    },
    [notify],
  );

  const value = useMemo(() => ({ user, isSuper, can, login, logout, flash, notify, run }), [user, isSuper, can, login, logout, flash, notify, run]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
