import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem("forge_token"));
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!token) {
      setUser(null);
      setReady(true);
      return;
    }
    api("/auth/me", { token })
      .then((d) => setUser(d.user))
      .catch(() => {
        localStorage.removeItem("forge_token");
        setToken(null);
      })
      .finally(() => setReady(true));
  }, [token]);
  const login = (value) => {
    localStorage.setItem("forge_token", value);
    setReady(false);
    setToken(value);
  };
  const logout = () => {
    localStorage.removeItem("forge_token");
    setToken(null);
    setUser(null);
  };
  return (
    <AuthContext.Provider value={{ token, user, ready, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
