import type { Locale } from "@orkide/i18n";
import { m } from "@orkide/i18n/messages";
import { Button } from "@orkide/ui/kit/button";
import { Input } from "@orkide/ui/kit/input";
import { Label } from "@orkide/ui/kit/label";
import { Fingerprint } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";

import { authClient } from "./auth-client.ts";

/** The GitHub mark (lucide no longer ships brand icons). */
const GitHubMark = () => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className="size-4"
    fill="currentColor"
  >
    <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.83 1.24 1.83 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3" />
  </svg>
);

/**
 * First sign-in on a site with no owner (ADR-043): an allow-listed email and the `SETUP_TOKEN`
 * secret create the owner, who registers a passkey straight away. Collapsed, since it is used once.
 */
const SetupOwner = ({
  locale,
  callbackPath,
}: {
  readonly locale: Locale;
  readonly callbackPath: string;
}) => {
  const options = { locale };
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setFailed(false);
    const result = await authClient
      .$fetch("/setup/owner", {
        body: { email: form.get("email"), token: form.get("token") },
        method: "POST",
      })
      .catch(() => ({ error: true }));
    if (result.error) {
      setFailed(true);
      setPending(false);
      return;
    }
    // The owner is signed in; without a passkey they could not come back once the token is gone.
    const passkey = await authClient.passkey.addPasskey();
    globalThis.location.assign(
      passkey?.error ? `${callbackPath}/account` : callbackPath
    );
  };

  return (
    <details className="border-t pt-4">
      <summary className="o-label cursor-pointer">
        {m.admin_setup_title({}, options)}
      </summary>
      <form onSubmit={submit} className="mt-4 grid gap-3">
        <p className="m-0 text-sm text-ink-2">
          {m.admin_setup_lead({}, options)}
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="setup-email">
            {m.admin_setup_email({}, options)}
          </Label>
          <Input
            id="setup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="setup-token">
            {m.admin_setup_token({}, options)}
          </Label>
          <Input
            id="setup-token"
            name="token"
            type="password"
            autoComplete="off"
            required
          />
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          {m.admin_setup_submit({}, options)}
        </Button>
        {failed ? (
          <p role="alert" className="o-err">
            {m.admin_setup_failed({}, options)}
          </p>
        ) : null}
      </form>
    </details>
  );
};

/**
 * Sign-in screen: GitHub OAuth (restricted to allow-listed emails by the API), a passkey that
 * was registered from the Account page, or, once, the first owner's setup.
 */
export const SignIn = ({
  locale,
  callbackPath,
}: {
  readonly locale: Locale;
  readonly callbackPath: string;
}) => {
  const options = { locale };
  const [pending, setPending] = useState<"github" | "passkey">();
  const [failed, setFailed] = useState(false);

  const github = async () => {
    setPending("github");
    setFailed(false);
    const result = await authClient.signIn.social({
      callbackURL: callbackPath,
      errorCallbackURL: `${callbackPath}/sign-in?error=1`,
      provider: "github",
    });
    if (result.error) {
      setFailed(true);
      setPending(undefined);
    }
  };

  const passkey = async () => {
    setPending("passkey");
    setFailed(false);
    const result = await authClient.signIn.passkey();
    if (result?.error) {
      setFailed(true);
      setPending(undefined);
      return;
    }
    globalThis.location.assign(callbackPath);
  };

  const errorFromRedirect = new URLSearchParams(globalThis.location.search).has(
    "error"
  );

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="o-card w-full max-w-md">
        <div className="o-appbar">
          <span className="o-brand-word">{m.site_name({}, options)}</span>
          <span className="ml-auto font-mono text-2xs text-mark-ink">
            A-201
          </span>
        </div>
        <div className="grid gap-4 p-6">
          <p className="o-kicker m-0">{m.admin_drafting_table({}, options)}</p>
          <h1 className="o-title text-section">
            {m.admin_sign_in_title({}, options)}
          </h1>
          <p className="m-0 text-ink-2">{m.admin_sign_in_lead({}, options)}</p>
          <div className="mt-2 grid gap-4">
            <Button
              className="w-full"
              disabled={pending !== undefined}
              onClick={github}
            >
              <GitHubMark />
              {m.admin_sign_in_github({}, options)}
            </Button>
            <Button
              variant="outline"
              className="w-full"
              disabled={pending !== undefined}
              onClick={passkey}
            >
              <Fingerprint aria-hidden="true" />
              {m.admin_sign_in_passkey({}, options)}
            </Button>
          </div>
          {failed || errorFromRedirect ? (
            <p role="alert" className="o-err">
              {m.admin_sign_in_failed({}, options)}
            </p>
          ) : null}
          <SetupOwner locale={locale} callbackPath={callbackPath} />
        </div>
      </div>
    </main>
  );
};

export default SignIn;
