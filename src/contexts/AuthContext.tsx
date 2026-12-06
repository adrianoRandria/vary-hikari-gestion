
import { createContext, useContext } from "react";

export type UserRole = "admin" | "accountant" | "associate" | "employee";

type AuthContextType = {
  role: UserRole | null;
  isAdmin: boolean;
};

export const AuthContext = createContext<AuthContextType>({
  role: null,
  isAdmin: false,
});

export function useAuth() {
  return useContext(AuthContext);
}
