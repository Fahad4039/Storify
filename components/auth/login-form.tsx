"use client";

import { useLocaleHref } from "@/hooks/use-locale-navigation";
import { posthogClient } from "@/lib/analytics/posthog-client";
import Link from "@/components/language/link";
import { useState } from "react";
import { useRouter } from "@/hooks/use-locale-navigation";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  authClient,
  getSession,
  signIn,
  signInWithFacebook,
  signInWithGoogle,
} from "@/lib/auth/auth-client";
import { LoginSchema, type LoginInput } from "@/lib/validations/auth";
import {
  describeAuthError,
  type AuthErrorPayload,
  type Translate,
} from "@/lib/auth/auth-error-message";
import {
  AppleIcon,
  FacebookIcon,
  GoogleIcon,
  OAuthComingSoonPopup,
} from "@/components/auth/oauth-icons";

export interface OAuthEnabled {
  google: boolean;
  facebook: boolean;
}

export interface DemoCredential {
  role: string;
  label: string;
  email: string;
  password: string;
}

export type AuthFlowStep = "options" | "email" | "password";

interface UseLoginFormOptions {
  locale: string;
  redirectTo?: string | null;
  onAttempt?: () => void;
  onSuccess?: () => void;
}

export function useLoginForm({
  locale,
  redirectTo = null,
  onAttempt,
  onSuccess,
}: UseLoginFormOptions) {
  const t = useTranslations();
  const router = useRouter();

  const [step, setStep] = useState<AuthFlowStep>("options");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isFacebookLoading, setIsFacebookLoading] = useState(false);
  const [activeDemoRole, setActiveDemoRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 2FA state
  const [requires2FA, setRequires2FA] = useState(false);
  const [is2FALoading, setIs2FALoading] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(false);

  const resolveRoleAfterLogin = async (userRole?: string) => {
    if (userRole) return userRole;

    const sessionResult = await getSession();
    const sessionUser = sessionResult.data?.user as
      | { role?: string; roles?: string[] }
      | undefined;

    if (sessionUser?.role) return sessionUser.role;
    if (sessionUser?.roles?.includes("admin")) return "admin";
    if (sessionUser?.roles?.includes("vendor")) return "vendor";
    if (sessionUser?.roles?.includes("staff")) return "staff";
    if (sessionUser?.roles?.includes("seller")) return "seller";

    return undefined;
  };

  const redirectAfterLogin = async (userRole?: string) => {
    if (redirectTo) {
      onSuccess?.();
      router.push(redirectTo);
      router.refresh();
      return;
    }

    const resolvedRole = await resolveRoleAfterLogin(userRole);

    let redirectPath = `/${locale}/account`;
    if (resolvedRole === "admin") {
      redirectPath = `/${locale}/admin/dashboard`;
    } else if (resolvedRole === "vendor") {
      redirectPath = `/${locale}/vendor/dashboard`;
    } else if (resolvedRole === "staff" || resolvedRole === "seller") {
      redirectPath = `/${locale}/staff/dashboard`;
    }
    onSuccess?.();
    router.push(redirectPath);
    router.refresh();
  };

  const form = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginInput) => {
    setIsLoading(true);
    setError(null);
    onAttempt?.();

    try {
      const result = await signIn.email({
        email: data.email,
        password: data.password,
      });

      if (result.error) {
        if (result.error.code === "EMAIL_NOT_VERIFIED") {
          onSuccess?.();
          router.push(
            `/verify-email?email=${encodeURIComponent(data.email)}`,
          );
          return;
        }
        setError(
          describeAuthError(
            result.error as unknown as AuthErrorPayload,
            t as unknown as Translate,
          ),
        );
        return;
      }

      const signInData = result.data as unknown as {
        user?: { id?: string; email?: string; role?: string };
        twoFactorRedirect?: boolean;
      };
      if (signInData?.twoFactorRedirect) {
        setRequires2FA(true);
        return;
      }

      if (signInData?.user?.id) {
        posthogClient.identify(signInData.user.id, { email: data.email });
      }
      posthogClient.capture("user_signed_in", {
        method: "email",
        role: signInData?.user?.role,
      });

      await redirectAfterLogin(signInData?.user?.role);
    } catch {
      setError(t("common.error"));
    } finally {
      setIsLoading(false);
    }
  };

  const quickLogin = async (credential: DemoCredential) => {
    setActiveDemoRole(credential.role);
    form.setValue("email", credential.email, { shouldDirty: true });
    form.setValue("password", credential.password, { shouldDirty: true });

    try {
      await onSubmit({
        email: credential.email,
        password: credential.password,
      });
    } finally {
      setActiveDemoRole(null);
    }
  };

  const localeHref = useLocaleHref();
  const oauthCallbackUrl = () =>
    localeHref(
      `/${locale}/role-redirect${
        redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : ""
      }`,
    );

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    setError(null);
    onAttempt?.();
    try {
      const callbackURL = oauthCallbackUrl();
      await signInWithGoogle({
        callbackURL,
        newUserCallbackURL: callbackURL,
        errorCallbackURL: localeHref(`/${locale}/login`),
      });
    } catch {
      setError("Failed to sign in with Google");
      setIsGoogleLoading(false);
    }
  };

  const handleFacebookSignIn = async () => {
    setIsFacebookLoading(true);
    setError(null);
    onAttempt?.();
    try {
      const callbackURL = oauthCallbackUrl();
      await signInWithFacebook({
        callbackURL,
        newUserCallbackURL: callbackURL,
        errorCallbackURL: localeHref(`/${locale}/login`),
      });
    } catch {
      setError("Failed to sign in with Facebook");
      setIsFacebookLoading(false);
    }
  };

  const handle2FAVerify = async () => {
    if (twoFactorCode.length !== 6) return;

    setIs2FALoading(true);
    setError(null);

    try {
      const verifyResult = await authClient.twoFactor.verifyTotp({
        code: twoFactorCode,
        trustDevice,
      });
      if (verifyResult.error) {
        setError(
          verifyResult.error.status === 429
            ? describeAuthError(
                verifyResult.error as unknown as AuthErrorPayload,
                t as unknown as Translate,
              )
            : verifyResult.error.message || "Invalid 2FA code",
        );
        return;
      }

      const session = await getSession();
      const userRole = (
        session.data?.user as { role?: string } | undefined
      )?.role;
      await redirectAfterLogin(userRole);
    } catch {
      setError("An error occurred. Please try again.");
    } finally {
      setIs2FALoading(false);
    }
  };

  const cancel2FA = () => {
    setRequires2FA(false);
    setTwoFactorCode("");
    setError(null);
  };

  return {
    locale,
    redirectTo,
    step,
    setStep,
    form,
    error,
    setError,
    isLoading,
    isGoogleLoading,
    isFacebookLoading,
    busy: isLoading || isGoogleLoading || isFacebookLoading,
    showPassword,
    setShowPassword,
    activeDemoRole,
    requires2FA,
    is2FALoading,
    twoFactorCode,
    setTwoFactorCode,
    trustDevice,
    setTrustDevice,
    onSubmit,
    quickLogin,
    handleGoogleSignIn,
    handleFacebookSignIn,
    handle2FAVerify,
    cancel2FA,
  };
}

type LoginFormState = ReturnType<typeof useLoginForm>;

/**
 * Unified 4-option auth launcher: Google, Facebook, Apple, Continue with Email.
 * Hidden automatically once the user enters the Email / Password steps.
 */
export function LoginOAuthButtons({
  state,
  oauthEnabled,
}: {
  state: LoginFormState;
  oauthEnabled: OAuthEnabled;
  dividerClassName?: string;
}) {
  const [comingSoonProvider, setComingSoonProvider] = useState<string | null>(null);

  if (state.step !== "options") return null;

  return (
    <>
      <div className="space-y-2.5">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full justify-center gap-2.5 rounded-xl border-0 bg-foreground/[0.06] text-foreground shadow-none hover:bg-foreground/[0.1] dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/[0.14]"
          onClick={() => {
            if (oauthEnabled.google) {
              void state.handleGoogleSignIn();
            } else {
              setComingSoonProvider("Google");
            }
          }}
          disabled={state.busy}
        >
          {state.isGoogleLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <GoogleIcon className="h-4 w-4 shrink-0" />
          )}
          <span>Continue with Google</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          className="h-11 w-full justify-center gap-2.5 rounded-xl border-0 bg-foreground/[0.06] text-foreground shadow-none hover:bg-foreground/[0.1] dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/[0.14]"
          onClick={() => {
            if (oauthEnabled.facebook) {
              void state.handleFacebookSignIn();
            } else {
              setComingSoonProvider("Facebook");
            }
          }}
          disabled={state.busy}
        >
          {state.isFacebookLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FacebookIcon className="h-4 w-4 shrink-0" />
          )}
          <span>Continue with Facebook</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          className="h-11 w-full justify-center gap-2.5 rounded-xl border-0 bg-foreground/[0.06] text-foreground shadow-none hover:bg-foreground/[0.1] dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/[0.14]"
          onClick={() => setComingSoonProvider("Apple")}
          disabled={state.busy}
        >
          <AppleIcon className="h-4 w-4 shrink-0" />
          <span>Continue with Apple</span>
        </Button>

        <Button
          type="button"
          variant="default"
          className="h-11 w-full justify-center gap-2.5 rounded-xl"
          onClick={() => {
            state.setError(null);
            state.setStep("email");
          }}
          disabled={state.busy}
        >
          <Mail className="h-4 w-4 shrink-0" />
          <span>Continue with Email</span>
        </Button>
      </div>

      <OAuthComingSoonPopup
        provider={comingSoonProvider}
        onClose={() => setComingSoonProvider(null)}
      />
    </>
  );
}

/**
 * Progressive Email -> Password login flow.
 */
export function LoginFields({
  state,
  error,
}: {
  state: LoginFormState;
  error?: string | null;
}) {
  const t = useTranslations();
  const { form, isLoading, step, setStep } = state;

  if (step === "options") {
    return error ? (
      <div className="mt-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
        {error}
      </div>
    ) : null;
  }

  const handleContinueEmail = async () => {
    state.setError(null);
    const valid = await form.trigger("email");
    if (valid) {
      setStep("password");
    }
  };

  const currentEmail = form.watch("email");

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(state.onSubmit)}
        className="space-y-4"
      >
        {error && (
          <div className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          {step === "email" ? (
            <motion.div
              key="login-step-email"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="space-y-4"
            >
              <button
                type="button"
                onClick={() => setStep("options")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>All sign-in options</span>
              </button>

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.email")}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          {...field}
                          type="text"
                          inputMode="email"
                          autoComplete="email"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          autoFocus
                          placeholder="name@example.com"
                          className="h-11 rounded-xl pl-10"
                          disabled={isLoading}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleContinueEmail();
                            }
                          }}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="button"
                className="h-11 w-full rounded-xl"
                onClick={() => void handleContinueEmail()}
                disabled={isLoading}
              >
                Continue
              </Button>
            </motion.div>
          ) : (
            <motion.div
              key="login-step-password"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStep("email")}
                  className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{currentEmail || "Change email"}</span>
                </button>
              </div>

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.password")}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          {...field}
                          type={state.showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          autoFocus
                          placeholder="••••••••"
                          className="border-0 bg-foreground/[0.05] shadow-none dark:bg-white/[0.07] h-11 rounded-xl pl-10 pr-10"
                          disabled={isLoading}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0 h-full hover:bg-transparent"
                          aria-label={
                            state.showPassword
                              ? t("auth.hidePassword")
                              : t("auth.showPassword")
                          }
                          aria-pressed={state.showPassword}
                          disabled={isLoading}
                          onClick={() => state.setShowPassword(!state.showPassword)}
                        >
                          {state.showPassword ? (
                            <EyeOff className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <Eye className="h-4 w-4 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex items-center justify-end">
                <Link
                  href={`/${state.locale}/forgot-password`}
                  className="text-sm text-store-link underline underline-offset-4"
                >
                  {t("auth.forgotPassword")}
                </Link>
              </div>

              <Button type="submit" className="h-11 w-full rounded-xl" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("common.loading")}
                  </>
                ) : (
                  t("auth.signIn")
                )}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </Form>
  );
}

/** The code entry that replaces the form once a 2FA-enrolled account signs in. */
export function TwoFactorFields({
  state,
  error,
}: {
  state: LoginFormState;
  error?: string | null;
}) {
  const t = useTranslations();

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}
      <Input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={6}
        value={state.twoFactorCode}
        onChange={(e) => state.setTwoFactorCode(e.target.value.replace(/\D/g, ""))}
        placeholder="000000"
        className="text-center text-2xl tracking-widest font-mono"
        disabled={state.is2FALoading}
      />
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <input
          type="checkbox"
          className="size-4 rounded border-input accent-primary"
          checked={state.trustDevice}
          onChange={(event) => state.setTrustDevice(event.target.checked)}
          disabled={state.is2FALoading}
        />
        {t("auth.trustThisDevice")}
      </label>
      <Button
        className="h-11 w-full rounded-xl"
        onClick={state.handle2FAVerify}
        disabled={state.is2FALoading || state.twoFactorCode.length !== 6}
      >
        {state.is2FALoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t("common.loading")}
          </>
        ) : (
          t("auth.verify")
        )}
      </Button>
    </div>
  );
}

/** Demo account rows. */
export function DemoCredentialsList({
  state,
  credentials,
}: {
  state: LoginFormState;
  credentials: DemoCredential[];
}) {
  return (
    <div className="grid gap-2">
      {credentials.map((item) => {
        const isActive = state.activeDemoRole === item.role;
        return (
          <div
            key={`${item.role}-${item.email}`}
            className="rounded-xl bg-muted/40 p-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{item.label}</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="shrink-0 whitespace-nowrap border-0 bg-foreground/[0.08] text-xs text-foreground shadow-none hover:bg-foreground/[0.13] dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                disabled={state.busy}
                onClick={() => state.quickLogin(item)}
              >
                {isActive ? (
                  <>
                    <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                    Logging in
                  </>
                ) : (
                  "Fill & quick login"
                )}
              </Button>
            </div>
            <div className="mt-1 grid text-xs">
              <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-start gap-2">
                <span className="pt-1 text-muted-foreground">Email</span>
                <span className="min-w-0 break-all rounded-md bg-background/60 px-2 py-1 font-mono leading-relaxed text-foreground">
                  {item.email}
                </span>
              </div>
              <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-start gap-2">
                <span className="pt-1 text-muted-foreground">Password</span>
                <span className="min-w-0 break-all rounded-md bg-background/60 px-2 py-1 font-mono leading-relaxed text-foreground">
                  {item.password}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
