"use client";

import {
  ChevronLeft,
  LogIn,
  LogOut,
  MapPin,
  SlidersHorizontal,
  User,
  UserCircle2,
} from "lucide-react";
import Link from "@/components/language/link";
import { useRouter } from "@/hooks/use-locale-navigation";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { openPreferencesDrawer } from "@/components/layout/preferences-drawer";
import { signOutAndReload } from "@/lib/auth/auth-client";

export function CheckoutBackButton() {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.back();
        } else {
          router.push("/cart");
        }
      }}
      aria-label="Go back"
      title="Go back"
      className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-foreground/80 transition-colors hover:bg-accent hover:text-foreground active:scale-95"
    >
      <ChevronLeft className="h-5 w-5" />
    </button>
  );
}

export function CheckoutProfileMenu({ locale }: { locale: string }) {
  const { user, isAuthenticated } = useAuth();
  const displayName = (user?.name || user?.email || "Account").trim();
  const initials = displayName.slice(0, 1).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account & preferences"
          title={isAuthenticated ? displayName : "Account & preferences"}
          className="relative grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border"
        >
          {isAuthenticated && user ? (
            <Avatar className="h-9 w-9 ring-1 ring-border/70 shadow-sm">
              <AvatarImage
                src={user.image || undefined}
                alt={displayName}
                className="object-cover"
              />
              <AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
          ) : (
            <span className="grid h-9 w-9 place-items-center rounded-full border border-border/70 bg-background/75 text-foreground/80 shadow-sm backdrop-blur-md">
              <LogIn className="h-4 w-4" />
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="z-[140] w-60 rounded-2xl border-border/60 bg-popover/95 p-1.5 shadow-xl backdrop-blur-xl"
      >
        {isAuthenticated && user ? (
          <>
            <DropdownMenuLabel className="px-2.5 py-2 font-normal">
              <div className="flex items-center gap-2.5">
                <Avatar className="h-9 w-9 shrink-0 ring-1 ring-border/70">
                  <AvatarImage
                    src={user.image || undefined}
                    alt={displayName}
                    className="object-cover"
                  />
                  <AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user.name || "My Account"}
                  </p>
                  {user.email ? (
                    <p className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </p>
                  ) : null}
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="cursor-pointer rounded-xl">
              <Link href="/account">
                <User className="mr-2 h-4 w-4" />
                <span>Account details</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="cursor-pointer rounded-xl">
              <Link href="/account/profile">
                <UserCircle2 className="mr-2 h-4 w-4" />
                <span>Profile</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="cursor-pointer rounded-xl">
              <Link href="/account/addresses">
                <MapPin className="mr-2 h-4 w-4" />
                <span>Saved addresses</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer rounded-xl"
              onSelect={() => openPreferencesDrawer()}
            >
              <SlidersHorizontal className="mr-2 h-4 w-4" />
              <span>Preferences</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="cursor-pointer rounded-xl text-destructive focus:text-destructive"
              onSelect={() => void signOutAndReload(`/${locale}/checkout`)}
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem asChild className="cursor-pointer rounded-xl">
              <Link href={`/login?redirect=${encodeURIComponent(`/${locale}/checkout`)}`}>
                <LogIn className="mr-2 h-4 w-4" />
                <span>Sign in / Account</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="cursor-pointer rounded-xl"
              onSelect={() => openPreferencesDrawer()}
            >
              <SlidersHorizontal className="mr-2 h-4 w-4" />
              <span>Preferences</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
