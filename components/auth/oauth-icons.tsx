"use client";

import { X } from "lucide-react";

// Brand icons for the OAuth sign-in buttons, shared by login and register.

export function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
        fill="#1877F2"
      />
    </svg>
  );
}

export function AppleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.08zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </svg>
  );
}

export function ShopComIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="#5A31F4" />
      <path
        d="M8.4 15.15c.45.32 1.12.55 1.88.55.98 0 1.55-.42 1.55-1.02 0-.55-.4-.84-1.46-1.15-1.42-.4-2.32-1.1-2.32-2.34 0-1.35 1.14-2.34 2.89-2.34.86 0 1.55.2 2.04.47l-.45 1.35c-.36-.2-.9-.42-1.59-.42-.85 0-1.34.39-1.34.89 0 .56.45.82 1.56 1.16 1.48.44 2.24 1.15 2.24 2.38 0 1.36-1.08 2.46-3.11 2.46-.96 0-1.85-.24-2.36-.56l.47-1.43z"
        fill="#FFFFFF"
      />
      <circle cx="16.4" cy="15.7" r="1.45" fill="#A5F3FC" />
    </svg>
  );
}

export function OAuthComingSoonPopup({
  provider,
  onClose,
}: {
  provider: string | null;
  onClose: () => void;
}) {
  if (!provider) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${provider} coming soon`}
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4 animate-in fade-in-0 duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xs rounded-2xl border border-border/60 bg-background p-5 text-center shadow-xl animate-in zoom-in-95 duration-150"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-foreground/[0.06] text-muted-foreground transition hover:text-foreground active:scale-95"
        >
          <X className="h-4 w-4" />
        </button>
        <p className="text-base font-bold text-foreground">Coming soon</p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          Continue with {provider} will be available soon. Please use email and password for now.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 inline-flex h-9 w-full items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition active:scale-[0.97]"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
