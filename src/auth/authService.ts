import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import type { Database } from "../types/supabase";

type SupabaseAuth = SupabaseClient<Database>["auth"];
type PasswordSignInPayload = Parameters<SupabaseAuth["signInWithPassword"]>[0];
type PasswordSignUpPayload = Parameters<SupabaseAuth["signUp"]>[0];
type OtpSignInPayload = Parameters<SupabaseAuth["signInWithOtp"]>[0];

type Web3SignInPayload = {
  chain: "ethereum" | "solana";
  wallet?: unknown;
  statement?: string;
};

type WebAuthnAuthenticatePayload = {
  factorId?: string;
};

interface AuthWithWeb3 {
  signInWithWeb3?: (payload: Web3SignInPayload) => Promise<unknown>;
}

interface AuthWithMfaWebAuthn {
  mfa?: {
    webauthn?: {
      authenticate?: (payload: WebAuthnAuthenticatePayload) => Promise<unknown>;
    };
  };
}

function assertAuthConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Guest mode is active. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable sign-in."
    );
  }
}

export function signInWithPassword(payload: PasswordSignInPayload) {
  assertAuthConfigured();
  return supabase.auth.signInWithPassword(payload);
}

export function signUpWithPassword(payload: PasswordSignUpPayload) {
  assertAuthConfigured();
  return supabase.auth.signUp(payload);
}

export function signInWithOtp(payload: OtpSignInPayload) {
  assertAuthConfigured();
  return supabase.auth.signInWithOtp(payload);
}

export async function signInWithWebAuthn(
  payload: WebAuthnAuthenticatePayload = {}
): Promise<unknown> {
  assertAuthConfigured();
  const auth = supabase.auth as unknown as AuthWithMfaWebAuthn;
  if (!auth.mfa?.webauthn?.authenticate) {
    throw new Error("WebAuthn auth is not available in the current Supabase client.");
  }
  return auth.mfa.webauthn.authenticate(payload);
}

export async function signInWithWeb3(payload: Web3SignInPayload): Promise<unknown> {
  assertAuthConfigured();
  const auth = supabase.auth as unknown as AuthWithWeb3;
  if (!auth.signInWithWeb3) {
    throw new Error("Web3 auth is not available in the current Supabase client.");
  }
  return auth.signInWithWeb3(payload);
}

export function signOut() {
  return supabase.auth.signOut();
}
