import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api/vendor";
import { onUnauthorized, session } from "../api/client";

const AuthContext = createContext(null);

// Keeps the signed-in vendor ({ ...user, vendor: { _id, storeName, kycStatus, kycRemarks, isStoreActive } }).
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => session.get().user || null);
  const [flash, setFlash] = useState(null);
  const timer = useRef(null);

  const keep = useCallback((account, tokens) => {
    if (!account) {
      session.set(null);
      setUser(null);
      return;
    }
    session.set({ ...session.get(), ...(tokens || {}), user: account });
    setUser(account);
  }, []);

  useEffect(() => {
    onUnauthorized(() => setUser(null));
  }, []);

  // KYC and store status change in the admin panel, so re-read them on load.
  const refresh = useCallback(async () => {
    if (!session.get().accessToken) return null;
    try {
      const { data } = await api.me();
      if (data?.roleType !== "vendor") {
        keep(null);
        return null;
      }
      keep(data);
      return data;
    } catch {
      return null;
    }
  }, [keep]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const notify = useCallback((text, tone = "good") => {
    setFlash({ text, tone });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(null), 3500);
  }, []);

  // Accepts the reply of /auth/login, /auth/otp/verify (login) and /auth/vendor/register.
  const signIn = useCallback(
    (data) => {
      const accessToken = data?.accessToken || data?.tokens?.accessToken;
      const refreshToken = data?.refreshToken || data?.tokens?.refreshToken;
      if (!accessToken) throw new Error("The server did not return a session.");
      if (data.user && data.user.roleType !== "vendor") {
        throw new Error("This login is not a seller account. Customers shop on the GadgetBaba website.");
      }
      session.set({ accessToken, refreshToken, user: data.user || null });
      if (data.user) setUser(data.user);
      else refresh();
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    const { refreshToken } = session.get();
    try {
      if (refreshToken) await api.logout(refreshToken);
    } catch {
      /* the local session ends either way */
    }
    keep(null);
  }, [keep]);

  // Runs a mutation, shows its message or error, and returns the envelope or null.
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

  const vendor = user?.vendor || null;
  const active = Boolean(vendor && vendor.kycStatus === "approved" && vendor.isStoreActive);
  const value = useMemo(
    () => ({ user, vendor, active, signIn, logout, refresh, setUser: keep, flash, notify, run }),
    [user, vendor, active, signIn, logout, refresh, keep, flash, notify, run],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
