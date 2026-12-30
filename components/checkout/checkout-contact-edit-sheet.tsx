"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, Mail, Phone, Plus, User, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast-notification";

export interface CheckoutContactDraft {
  name: string;
  email: string;
  phone: string;
  image: string;
  secondaryPhone: string;
  secondaryEmail: string;
}

interface CheckoutContactEditSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAuthenticated: boolean;
  initialValues: CheckoutContactDraft;
  onSave: (next: CheckoutContactDraft) => Promise<void> | void;
}

/**
 * Bottom-sheet Contact & Profile Editor on Step 0 (Storify v3.4.9).
 * Allows editing Profile Photo, Name, Email, Primary Phone, plus a "+" toggle
 * for optional Secondary Phone and Secondary Email.
 */
export function CheckoutContactEditSheet({
  open,
  onOpenChange,
  isAuthenticated,
  initialValues,
  onSave,
}: CheckoutContactEditSheetProps) {
  const [name, setName] = useState(initialValues.name);
  const [email, setEmail] = useState(initialValues.email);
  const [phone, setPhone] = useState(initialValues.phone);
  const [image, setImage] = useState(initialValues.image);
  const [secondaryPhone, setSecondaryPhone] = useState(initialValues.secondaryPhone);
  const [secondaryEmail, setSecondaryEmail] = useState(initialValues.secondaryEmail);
  const [showSecondary, setShowSecondary] = useState(
    Boolean(initialValues.secondaryPhone || initialValues.secondaryEmail),
  );
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initialValues.name);
    setEmail(initialValues.email);
    setPhone(initialValues.phone);
    setImage(initialValues.image);
    setSecondaryPhone(initialValues.secondaryPhone);
    setSecondaryEmail(initialValues.secondaryEmail);
    setShowSecondary(Boolean(initialValues.secondaryPhone || initialValues.secondaryEmail));
  }, [open, initialValues]);

  const handlePhotoPick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }
    if (!isAuthenticated) {
      toast.error("Please sign in to save a profile photo.");
      return;
    }
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "avatars");
      const res = await fetch("/api/upload", {
        method: "POST",
        credentials: "same-origin",
        body: formData,
      });
      const json = await res.json().catch(() => null);
      const uploadedUrl =
        json?.data?.url ??
        json?.data?.files?.[0]?.url ??
        json?.url ??
        "";
      if (!res.ok || !uploadedUrl) {
        throw new Error(json?.message || "Failed to upload photo to storage.");
      }
      setImage(String(uploadedUrl));
      toast.success("Profile photo uploaded to store storage.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not upload profile photo.",
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const normalizePhoneDigits = (raw: string): string => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return "";
    // Compare last 10 digits when >= 10 digits so +923010387638 and 03010387638 match cleanly
    return digits.length >= 10 ? digits.slice(-10) : digits.replace(/^0+/, "");
  };

  const handleSubmit = async () => {
    const next: CheckoutContactDraft = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      image: image.trim(),
      secondaryPhone: showSecondary ? secondaryPhone.trim() : "",
      secondaryEmail: showSecondary ? secondaryEmail.trim() : "",
    };

    if (
      next.secondaryEmail &&
      next.email &&
      next.secondaryEmail.toLowerCase() === next.email.toLowerCase()
    ) {
      toast.error("This email is already added as your primary email.");
      return;
    }

    const primaryPhoneNorm = normalizePhoneDigits(next.phone);
    const secondaryPhoneNorm = normalizePhoneDigits(next.secondaryPhone);
    if (secondaryPhoneNorm && primaryPhoneNorm && secondaryPhoneNorm === primaryPhoneNorm) {
      toast.error("This phone number is already added as your primary phone.");
      return;
    }

    setSaving(true);
    try {

      if (isAuthenticated) {
        try {
          const payload: Record<string, string> = {};
          if (next.name) payload.name = next.name;
          if (next.phone) payload.phone = next.phone;
          if (next.image && next.image.startsWith("http")) {
            payload.image = next.image;
          }
          if (Object.keys(payload).length > 0) {
            await fetch("/api/user/profile", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
          }
        } catch {
          // Keep checkout contact updated even if profile sync is offline
        }
      }

      await onSave(next);
      toast.success("Contact details updated!");
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const initials = (name || email || "C").slice(0, 1).toUpperCase();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[88dvh] w-full max-w-xl overflow-hidden rounded-t-3xl border-t border-border/60 bg-background/95 p-0 backdrop-blur-xl"
      >
        <div className="flex max-h-[88dvh] flex-col">
          <SheetHeader className="border-b border-border/50 px-5 pb-3.5 pt-4 text-left">
            <SheetTitle className="text-base font-bold">Edit Contact Details</SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Update your profile photo, name, email, phone, or add a secondary contact for this order.
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
            {/* Profile Photo Editor */}
            <div className="flex flex-col items-center gap-2">
              <div className="relative">
                <Avatar className="h-20 w-20 ring-1 ring-border/70 shadow-sm">
                  <AvatarImage src={image || undefined} alt={name || "Profile"} className="object-cover" />
                  <AvatarFallback className="bg-muted text-xl font-bold text-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Change profile photo"
                  className="absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm transition-transform hover:scale-105 active:scale-95 disabled:opacity-60"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoPick(e.target.files?.[0])}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">Tap camera icon to change photo</p>
            </div>

            {/* Primary Fields */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-contact-name" className="text-xs font-medium">
                  Full Name
                </Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="edit-contact-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="h-11 rounded-xl pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-contact-email" className="text-xs font-medium">
                  Email Address
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="edit-contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-11 rounded-xl pl-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-contact-phone" className="text-xs font-medium">
                  Phone Number
                </Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="edit-contact-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+92 300 0000000"
                    className="h-11 rounded-xl pl-9"
                  />
                </div>
              </div>
            </div>

            {/* Optional Secondary Contact (+ Toggle) */}
            {!showSecondary ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowSecondary(true)}
                className="h-10 w-full gap-2 rounded-xl border-dashed border-border/80 bg-transparent text-xs font-semibold text-foreground hover:bg-muted/50"
              >
                <Plus className="h-4 w-4" />
                <span>Add Secondary Phone or Email (Optional)</span>
              </Button>
            ) : (
              <div className="space-y-3 rounded-2xl border border-border/60 bg-muted/20 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    Secondary Contact (Optional)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSecondary(false);
                      setSecondaryPhone("");
                      setSecondaryEmail("");
                    }}
                    aria-label="Remove secondary contact"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-secondary-phone" className="text-xs font-medium">
                    Secondary Phone Number
                  </Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="edit-secondary-phone"
                      type="tel"
                      value={secondaryPhone}
                      onChange={(e) => setSecondaryPhone(e.target.value)}
                      placeholder="Backup phone number"
                      className="h-10 rounded-xl pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-secondary-email" className="text-xs font-medium">
                    Secondary Email
                  </Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="edit-secondary-email"
                      type="email"
                      value={secondaryEmail}
                      onChange={(e) => setSecondaryEmail(e.target.value)}
                      placeholder="Backup email address"
                      className="h-10 rounded-xl pl-9"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 border-t border-border/50 bg-background/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-11 flex-1 rounded-2xl font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit()}
              className="h-11 flex-1 rounded-2xl font-semibold"
            >
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              Save Changes
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
