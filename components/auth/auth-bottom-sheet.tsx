"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, LogIn, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  LoginFields,
  LoginOAuthButtons,
  TwoFactorFields,
  useLoginForm,
  type OAuthEnabled,
} from "@/components/auth/login-form";
import {
  RegisterFields,
  RegisterOAuthButtons,
  RegisterTermsNotice,
  useRegisterForm,
} from "@/components/auth/register-form";

type AuthSheetView = "choose" | "login" | "register";

export interface OpenAuthSheetDetail {
  mode?: AuthSheetView;
  redirectTo?: string | null;
  reason?: string;
}

/**
 * Global VIP Auth Bottom Sheet (Storify v3.4.1):
 * Triggered anywhere in the storefront via:
 *   window.dispatchEvent(new CustomEvent("storify:open-auth-sheet", { detail: { ... } }))
 * First asks the guest whether they want to Sign In or Create Account,
 * then shows the selected form right inside the smooth bottom popup.
 */
export function AuthBottomSheet({
  locale,
  oauthEnabled,
  emailVerificationRequired,
}: {
  locale: string;
  oauthEnabled: OAuthEnabled;
  emailVerificationRequired: boolean;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<AuthSheetView>("choose");
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  const [reason, setReason] = useState<string | undefined>(undefined);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<OpenAuthSheetDetail>).detail ?? {};
      setView(detail.mode ?? "choose");
      setRedirectTo(detail.redirectTo ?? null);
      setReason(detail.reason);
      setOpen(true);
    };
    window.addEventListener("storify:open-auth-sheet", onOpen);
    return () => window.removeEventListener("storify:open-auth-sheet", onOpen);
  }, []);

  const handleClose = () => setOpen(false);

  const loginState = useLoginForm({
    locale,
    redirectTo,
    onSuccess: handleClose,
  });

  const registerState = useRegisterForm({
    locale,
    emailVerificationRequired,
    redirectTo,
    onSuccess: handleClose,
  });

  const reasonSubtitle =
    reason === "checkout"
      ? "Sign in or create an account to complete your checkout safely."
      : reason === "wishlist"
        ? "Sign in or create an account to save items to your wishlist."
        : reason === "notify"
          ? "Sign in or create an account to get back-in-stock alerts."
          : "Sign in to your existing account or create a new one in seconds.";

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          window.setTimeout(() => setView("choose"), 180);
        }
      }}
    >
      <SheetContent
        side="bottom"
        className="max-h-[90dvh] overflow-y-auto rounded-t-3xl border-t border-border/50 bg-background/95 px-5 pb-7 pt-2 backdrop-blur-md"
      >
        {view === "choose" ? (
          <div className="mx-auto max-w-md space-y-5 py-2">
            <SheetHeader className="space-y-1.5 text-center">
              <SheetTitle className="text-xl font-bold tracking-tight">
                {t("auth.welcomeBack")}
              </SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                {reasonSubtitle}
              </SheetDescription>
            </SheetHeader>

            <div className="grid grid-cols-1 gap-3 pt-1">
              <Button
                type="button"
                size="lg"
                className="h-12 w-full gap-2 rounded-xl text-sm font-bold"
                onClick={() => setView("login")}
              >
                <LogIn className="h-4 w-4" />
                {t("auth.signIn")}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                className="h-12 w-full gap-2 rounded-xl bg-transparent text-sm font-bold"
                onClick={() => setView("register")}
              >
                <UserPlus className="h-4 w-4" />
                {t("auth.createAccount")}
              </Button>
            </div>
          </div>
        ) : view === "login" ? (
          <div className="mx-auto max-w-md space-y-4 py-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setView("choose")}
                aria-label="Back"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground transition active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <SheetHeader className="flex-1 text-left">
                <SheetTitle className="text-lg font-bold">
                  {loginState.requires2FA
                    ? t("auth.twoFactorTitle")
                    : t("auth.signIn")}
                </SheetTitle>
              </SheetHeader>
            </div>

            {loginState.requires2FA ? (
              <TwoFactorFields state={loginState} error={loginState.error} />
            ) : (
              <>
                <LoginOAuthButtons
                  state={loginState}
                  oauthEnabled={oauthEnabled}
                  dividerClassName="bg-background"
                />
                <LoginFields state={loginState} error={loginState.error} />
                <div className="pt-1 text-center text-xs text-muted-foreground">
                  {t("auth.noAccount")}{" "}
                  <button
                    type="button"
                    onClick={() => setView("register")}
                    className="font-semibold text-foreground underline underline-offset-4"
                  >
                    {t("auth.createAccount")}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-md space-y-4 py-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setView("choose")}
                aria-label="Back"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground transition active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <SheetHeader className="flex-1 text-left">
                <SheetTitle className="text-lg font-bold">
                  {t("auth.createAccount")}
                </SheetTitle>
              </SheetHeader>
            </div>

            <RegisterOAuthButtons
              state={registerState}
              oauthEnabled={oauthEnabled}
              dividerClassName="bg-background"
            />
            <RegisterFields state={registerState} />
            <RegisterTermsNotice />
            <div className="pt-1 text-center text-xs text-muted-foreground">
              {t("auth.hasAccount")}{" "}
              <button
                type="button"
                onClick={() => setView("login")}
                className="font-semibold text-foreground underline underline-offset-4"
              >
                {t("auth.signIn")}
              </button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
