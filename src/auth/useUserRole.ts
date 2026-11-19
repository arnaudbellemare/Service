import { useEffect, useState } from "react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import type { UserProfile } from "../types/supabase";
import { useCurrentUser } from "./hooks";

type UserRole = UserProfile["role"];
const DEMO_ROLE_STORAGE_KEY = "portal-demo-role";

function readDemoRole(): UserRole {
  if (typeof window === "undefined") {
    return "client";
  }
  const stored = window.localStorage.getItem(DEMO_ROLE_STORAGE_KEY);
  if (stored === "admin" || stored === "agent" || stored === "client") {
    return stored;
  }
  return "client";
}

export function setDemoRole(role: "client" | "admin"): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(DEMO_ROLE_STORAGE_KEY, role);
  window.dispatchEvent(new CustomEvent("portal-demo-role-change"));
}

/**
 * Returns the current user's role from the `profiles` table.
 *
 * In demo mode (Supabase not configured), defaults to "client" so manager
 * features stay protected unless a real owner role exists in Supabase.
 */
export function useUserRole(): { role: UserRole; isLoading: boolean } {
  const user = useCurrentUser();
  const [role, setRole] = useState<UserRole>("client");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      // Demo mode: allow switching between guest(client) and manager(admin).
      const applyDemoRole = () => {
        setRole(readDemoRole());
        setIsLoading(false);
      };
      applyDemoRole();
      window.addEventListener("portal-demo-role-change", applyDemoRole);
      window.addEventListener("storage", applyDemoRole);
      return () => {
        window.removeEventListener("portal-demo-role-change", applyDemoRole);
        window.removeEventListener("storage", applyDemoRole);
      };
    }

    if (!user) {
      setRole("client");
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    void supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single()
      .then(({ data }) => {
        if (cancelled) return;
        setRole(data?.role ?? "client");
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  return { role, isLoading };
}

/** Convenience check — true for admin or agent roles. */
export function isOwnerRole(role: UserRole): boolean {
  return role === "admin" || role === "agent";
}
