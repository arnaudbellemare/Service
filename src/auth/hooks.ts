import type { Session, User } from "@supabase/supabase-js";
import { useAuthContext } from "./AuthProvider";

export function useSession(): Session | null {
  return useAuthContext().session;
}

export function useCurrentUser(): User | null {
  return useAuthContext().user;
}

export function useAuthLoading(): boolean {
  return useAuthContext().isLoading;
}
