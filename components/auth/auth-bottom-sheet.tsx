"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Lock, LogIn, UserPlus } from "lucide-react";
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
 * Global Auth Bottom Sheet (Storify v3.4.4):
 * Unified real Auth Popup shared by Checkout, Bottom Navigation Bar, Wishlist,
 * and Notify flows — clean border-free bottom sheet without close X icon,
 * solid high-contrast buttons in both light and dark modes, and no
 * "All sign-up options" clutter inside the popup.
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

  const chooseTitle =
    reason === "checkout"
      ? "Sign in to check out"
      : t("auth.welcomeBack");

  const reasonSubtitle =
    reason === "checkout"
      ? "Sign in or create an account to complete your order and track delivery easily."
      : reason === "wishlist"
        ? "Sign in or create an account to save items to your wishlist."
        : reason === "notify"
          ? "Sign in or create an account to get back-in-stock alerts."
          : "Sign in or create an account to manage your orders, track deliveries, and more.";

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          window.setTimeout(() => {
            setView("choose");
            loginState.setStep("options");
            registerState.setStep("options");
          }, 180);
        }
      }}
    >
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="max-h-[90dvh] w-full max-w-[100vw] overflow-x-hidden overflow-y-auto overscroll-contain rounded-t-3xl border-0 px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-3"
      >
        {view === "choose" ? (
          <div className="mx-auto max-w-md space-y-5 py-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Lock className="h-5 w-5" />
            </div>
            <SheetHeader className="space-y-1.5 p-0 text-center">
              <SheetTitle className="text-xl font-bold tracking-tight">
                {chooseTitle}
              </SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                {reasonSubtitle}
              </SheetDescription>
            </SheetHeader>

            <div className="grid grid-cols-1 gap-3 pt-1">
              <Button
                type="button"
                size="lg"
                className="h-12 w-full gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary/90"
                onClick={() => {
                  loginState.setStep("options");
                  setView("login");
                }}
              >
                <LogIn className="h-4 w-4" />
                {t("auth.signIn")}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="secondary"
                className="h-12 w-full gap-2 rounded-xl border-0 bg-foreground/[0.08] text-sm font-bold text-foreground hover:bg-foreground/[0.14]"
                onClick={() => {
                  registerState.setStep("options");
                  setView("register");
                }}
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
                onClick={() => {
                  if (loginState.step !== "options") {
                    loginState.setStep("options");
                  } else {
                    setView("choose");
                  }
                }}
                aria-label="Back"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground transition active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <SheetHeader className="flex-1 p-0 text-left">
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
                />
                <LoginFields state={loginState} error={loginState.error} />
                <div className="pt-1 text-center text-xs text-muted-foreground">
                  {t("auth.noAccount")}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      registerState.setStep("options");
                      setView("register");
                    }}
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
                onClick={() => {
                  if (registerState.step !== "options") {
                    registerState.setStep("options");
                  } else {
                    setView("choose");
                  }
                }}
                aria-label="Back"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground transition active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <SheetHeader className="flex-1 p-0 text-left">
                <SheetTitle className="text-lg font-bold">
                  {t("auth.createAccount")}
                </SheetTitle>
              </SheetHeader>
            </div>

            <RegisterOAuthButtons
              state={registerState}
              oauthEnabled={oauthEnabled}
            />
            <RegisterFields state={registerState} hideBackToOptions />
            <RegisterTermsNotice />
            <div className="pt-1 text-center text-xs text-muted-foreground">
              {t("auth.hasAccount")}{" "}
              <button
                type="button"
                onClick={() => {
                  loginState.setStep("options");
                  setView("login");
                }}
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
