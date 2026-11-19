import { useState } from "react";
import {
  signInWithOtp,
  signInWithPassword,
  signInWithWeb3,
  signInWithWebAuthn,
  signUpWithPassword
} from "../auth/authService";
import { useCurrentUser, useSession } from "../auth/hooks";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { isSupabaseConfigured } from "../lib/supabaseClient";

type FeedbackState = { type: "error" | "success"; message: string } | null;

export function AuthPage(): JSX.Element {
  const isGuestMode = !isSupabaseConfigured;
  const session = useSession();
  const user = useCurrentUser();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const handleError = (error: unknown) => {
    const message = error instanceof Error ? error.message : "Unexpected auth error";
    setFeedback({ type: "error", message });
  };

  return (
    <section className="stack">
      <div>
        <h2>Authentication</h2>
        <p>
          Supabase auth wrappers with typed payloads for password, OTP, WebAuthn,
          and Web3 flows.
        </p>
      </div>

      <Card className="stack">
        <h3>Current Session</h3>
        {isGuestMode ? (
          <p className="guest-note">
            Guest mode is enabled. You can browse the app and demo tickets without
            logging in.
          </p>
        ) : null}
        <p>Session id: {session?.access_token.slice(0, 16) ?? "No active session"}</p>
        <p>User: {user?.email ?? "Not signed in"}</p>
      </Card>

      <Card className="stack">
        <h3>Email + Password</h3>
        <Input
          type="email"
          placeholder="you@company.com"
          value={email}
          disabled={isGuestMode}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          type="password"
          placeholder="Password"
          value={password}
          disabled={isGuestMode}
          onChange={(event) => setPassword(event.target.value)}
        />
        <div className="row">
          <Button
            disabled={isGuestMode}
            onClick={() =>
              void signInWithPassword({ email, password })
                .then(() =>
                  setFeedback({
                    type: "success",
                    message: "Signed in with password."
                  })
                )
                .catch(handleError)
            }
          >
            Sign In
          </Button>
          <Button
            variant="secondary"
            disabled={isGuestMode}
            onClick={() =>
              void signUpWithPassword({ email, password })
                .then(() =>
                  setFeedback({
                    type: "success",
                    message: "Sign-up request completed."
                  })
                )
                .catch(handleError)
            }
          >
            Sign Up
          </Button>
        </div>
      </Card>

      <Card className="stack">
        <h3>Passwordless OTP</h3>
        <Button
          variant="secondary"
          disabled={isGuestMode}
          onClick={() =>
            void signInWithOtp({ email })
              .then(() =>
                setFeedback({
                  type: "success",
                  message: "OTP sent if account exists."
                })
              )
              .catch(handleError)
          }
        >
          Send OTP
        </Button>
      </Card>

      <Card className="stack">
        <h3>WebAuthn and Web3</h3>
        <div className="row">
          <Button
            variant="secondary"
            disabled={isGuestMode}
            onClick={() =>
              void signInWithWebAuthn()
                .then(() =>
                  setFeedback({
                    type: "success",
                    message: "WebAuthn auth attempt completed."
                  })
                )
                .catch(handleError)
            }
          >
            Sign in with WebAuthn
          </Button>
          <Button
            variant="ghost"
            disabled={isGuestMode}
            onClick={() =>
              void signInWithWeb3({
                chain: "ethereum",
                statement: "Sign in to Service Control"
              })
                .then(() =>
                  setFeedback({
                    type: "success",
                    message: "Web3 auth attempt completed."
                  })
                )
                .catch(handleError)
            }
          >
            Sign in with Web3
          </Button>
        </div>
      </Card>

      {feedback ? (
        <p className={feedback.type === "error" ? "feedback-error" : "feedback-ok"}>
          {feedback.message}
        </p>
      ) : null}
    </section>
  );
}
