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
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail, User } from "lucide-react";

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
import { signInWithFacebook, signInWithGoogle, signUp } from "@/lib/auth/auth-client";
import {
  describeAuthError,
  type AuthErrorPayload,
  type Translate,
} from "@/lib/auth/auth-error-message";
import { RegisterSchema, type RegisterInput } from "@/lib/validations/auth";
import {
  AppleIcon,
  FacebookIcon,
  GoogleIcon,
  OAuthComingSoonPopup,
} from "@/components/auth/oauth-icons";
import { PasswordStrengthMeter } from "@/components/auth/password-strength-meter";
import type { AuthFlowStep, OAuthEnabled } from "@/components/auth/login-form";

interface UseRegisterFormOptions {
  locale: string;
  emailVerificationRequired: boolean;
  redirectTo?: string | null;
  onAttempt?: () => void;
  onSuccess?: () => void;
}

export function useRegisterForm({
  locale,
  emailVerificationRequired,
  redirectTo = null,
  onAttempt,
  onSuccess,
}: UseRegisterFormOptions) {
  const t = useTranslations();
  const router = useRouter();

  const [step, setStep] = useState<AuthFlowStep>("options");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isFacebookLoading, setIsFacebookLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<RegisterInput>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: RegisterInput) => {
    if (confirmPassword !== data.password) {
      setConfirmError("Passwords do not match");
      return;
    }
    setConfirmError(null);
    setIsLoading(true);
    setError(null);
    onAttempt?.();

    try {
      const result = await signUp.email({
        name: data.name,
        email: data.email,
        password: data.password,
        callbackURL: localeHref(`/${locale}/email-verified`),
      });

      if (result.error) {
        setError(
          result.error.status === 429
            ? describeAuthError(
                result.error as unknown as AuthErrorPayload,
                t as unknown as Translate,
              )
            : result.error.message || t("common.error"),
        );
        return;
      }

      const signUpData = result.data as unknown as {
        token?: string | null;
        user?: { id?: string };
      };
      const verificationRequired =
        emailVerificationRequired || signUpData?.token === null;

      if (signUpData?.user?.id) {
        posthogClient.identify(signUpData.user.id, {
          name: data.name,
          email: data.email,
        });
      }
      posthogClient.capture("user_registered", {
        verification_required: verificationRequired,
      });

      onSuccess?.();
      router.push(
        verificationRequired
          ? `/${locale}/verify-email?email=${encodeURIComponent(data.email)}`
          : (redirectTo ?? `/${locale}/role-redirect`),
      );
      if (!verificationRequired) router.refresh();
    } catch {
      setError(t("common.error"));
    } finally {
      setIsLoading(false);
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

  return {
    locale,
    redirectTo,
    step,
    setStep,
    confirmPassword,
    setConfirmPassword,
    confirmError,
    setConfirmError,
    showPassword,
    setShowPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    form,
    error,
    setError,
    isLoading,
    isGoogleLoading,
    isFacebookLoading,
    busy: isLoading || isGoogleLoading || isFacebookLoading,
    onSubmit,
    handleGoogleSignIn,
    handleFacebookSignIn,
  };
}

type RegisterFormState = ReturnType<typeof useRegisterForm>;

/**
 * Unified 4-option auth launcher: Google, Facebook, Apple, Continue with Email.
 */
export function RegisterOAuthButtons({
  state,
  oauthEnabled,
}: {
  state: RegisterFormState;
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
 * Progressive Email -> Name + Password + Confirm Password + Animated Strength Meter.
 */
export function RegisterFields({
  state,
  hideBackOptionsText = false,
}: {
  state: RegisterFormState;
  hideBackOptionsText?: boolean;
}) {
  const t = useTranslations();
  const { form, isLoading, step, setStep } = state;

  if (step === "options") {
    return state.error ? (
      <div className="mt-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
        {state.error}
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
  const currentPassword = form.watch("password") || "";

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(state.onSubmit)} className="space-y-4">
        {state.error && (
          <div className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            {state.error}
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          {step === "email" ? (
            <motion.div
              key="register-step-email"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="space-y-4"
            >
              {!hideBackOptionsText ? (
                <button
                  type="button"
                  onClick={() => setStep("options")}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>All sign-up options</span>
                </button>
              ) : null}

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
              key="register-step-password"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="space-y-3.5"
            >
              <button
                type="button"
                onClick={() => setStep("email")}
                className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{currentEmail || "Change email"}</span>
              </button>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.fullName")}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          {...field}
                          autoFocus
                          placeholder="John Doe"
                          className="border-0 bg-foreground/[0.05] shadow-none dark:bg-white/[0.07] h-11 rounded-xl pl-10"
                          disabled={isLoading}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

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
                          autoComplete="new-password"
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
                            state.showPassword ? "Hide password" : "Show password"
                          }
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
                    <PasswordStrengthMeter password={currentPassword} />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-1.5">
                <label className="text-sm font-medium leading-none">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type={state.showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={state.confirmPassword}
                    onChange={(e) => {
                      state.setConfirmPassword(e.target.value);
                      if (state.confirmError) state.setConfirmError(null);
                    }}
                    placeholder="Re-enter password"
                    className="h-11 rounded-xl pl-10 pr-10"
                    disabled={isLoading}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full hover:bg-transparent"
                    aria-label={
                      state.showConfirmPassword ? "Hide password" : "Show password"
                    }
                    disabled={isLoading}
                    onClick={() =>
                      state.setShowConfirmPassword(!state.showConfirmPassword)
                    }
                  >
                    {state.showConfirmPassword ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
                {state.confirmError ? (
                  <p className="text-xs font-medium text-destructive">
                    {state.confirmError}
                  </p>
                ) : null}
              </div>

              <Button type="submit" className="h-11 w-full rounded-xl" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("common.loading")}
                  </>
                ) : (
                  t("auth.signUp")
                )}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </Form>
  );
}

/** Terms + privacy line. Legally part of the form, so both hosts show it. */
export function RegisterTermsNotice() {
  const t = useTranslations();

  return (
    <p className="text-center text-sm text-muted-foreground">
      {t("auth.termsAgreement")}{" "}
      <Link href="/terms" className="text-store-link hover:underline">
        {t("auth.termsOfService")}
      </Link>{" "}
      {t("auth.and")}{" "}
      <Link href="/privacy" className="text-store-link hover:underline">
        {t("auth.privacyPolicy")}
      </Link>
    </p>
  );
}
