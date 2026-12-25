"use client";

import { useTranslations } from "next-intl";
import { Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DemoCredentialsList,
  LoginFields,
  LoginOAuthButtons,
  TwoFactorFields,
  useLoginForm,
  type DemoCredential,
  type OAuthEnabled,
} from "@/components/auth/login-form";
import {
  RegisterFields,
  RegisterOAuthButtons,
  RegisterTermsNotice,
  useRegisterForm,
} from "@/components/auth/register-form";
import { type Locale } from "@/config/i18n.config";

interface AccountDrawerContentProps {
  locale: Locale;
  close: () => void;
  oauthEnabled: OAuthEnabled;
  demoCredentials: DemoCredential[];
  emailVerificationRequired: boolean;
}

/**
 * Guest account drawer body (Storify v3.4.3):
 * Clean header with no cross X icon and no extra box border below the handle,
 * sharing the unified 4-option progressive auth flow.
 */
export function AccountDrawerContent({
  locale,
  close,
  oauthEnabled,
  demoCredentials,
  emailVerificationRequired,
}: AccountDrawerContentProps) {
  const t = useTranslations();

  const loginState = useLoginForm({ locale, onSuccess: close });
  const registerState = useRegisterForm({
    locale,
    emailVerificationRequired,
    onSuccess: close,
  });

  const showDemoCredentials = demoCredentials.length > 0;

  return (
    <div className="flex min-h-full flex-col pb-[env(safe-area-inset-bottom)]">
      <div className="px-5 pt-2 pb-1 text-center">
        <SheetTitle className="truncate text-base font-bold">
          {loginState.requires2FA
            ? t("auth.twoFactorTitle")
            : t("common.account")}
        </SheetTitle>
      </div>

      {loginState.requires2FA ? (
        <div className="px-5 py-4">
          <div className="mb-4 flex flex-col items-center gap-2 text-center">
            <Shield className="h-10 w-10 text-store-link" />
            <p className="text-sm text-muted-foreground">
              {t("auth.twoFactorDescription")}
            </p>
          </div>
          <TwoFactorFields state={loginState} error={loginState.error} />
          <Button
            variant="link"
            className="mt-2 w-full"
            onClick={loginState.cancel2FA}
          >
            {t("auth.backToLogin")}
          </Button>
        </div>
      ) : (
        <Tabs
          defaultValue="signin"
          onValueChange={() => {
            loginState.setStep("options");
            registerState.setStep("options");
          }}
          className="gap-0"
        >
          <div className="px-5 pt-2">
            <TabsList className="w-full">
              <TabsTrigger value="signin">{t("auth.signIn")}</TabsTrigger>
              <TabsTrigger value="register">{t("auth.signUp")}</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="signin" className="px-5 py-4">
            <LoginOAuthButtons
              state={loginState}
              oauthEnabled={oauthEnabled}
            />
            <LoginFields state={loginState} error={loginState.error} />

            {showDemoCredentials && (
              <div className="mt-5">
                <div className="mb-2">
                  <p className="text-sm font-semibold">
                    Demo account login credentials
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Select a role to fill the login form.
                  </p>
                </div>
                <DemoCredentialsList
                  state={loginState}
                  credentials={demoCredentials}
                />
              </div>
            )}
          </TabsContent>

          <TabsContent value="register" className="px-5 py-4">
            <RegisterOAuthButtons
              state={registerState}
              oauthEnabled={oauthEnabled}
            />
            <RegisterFields state={registerState} />
            <div className="pt-4">
              <RegisterTermsNotice />
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
