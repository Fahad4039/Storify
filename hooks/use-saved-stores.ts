"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface SavedStoreItem {
  id: string;
  slug: string;
  storeName: string;
  logo?: string;
  banner?: string;
  verified?: boolean;
  rating?: number;
  unitsSold?: number;
  totalSalesRevenue?: number;
  tags?: string[];
  savedAt: string;
}

interface SavedStoresState {
  stores: SavedStoreItem[];
  isSynced: boolean;
  isLoading: boolean;
  isSaved: (slugOrId: string) => boolean;
  syncFromServer: () => Promise<void>;
  toggleStore: (
    store: Omit<SavedStoreItem, "savedAt">,
    isAuthenticated: boolean,
  ) => Promise<{ saved: boolean }>;
  removeStore: (slugOrId: string, isAuthenticated: boolean) => Promise<void>;
}

export const useSavedStores = create<SavedStoresState>()(
  persist(
    (set, get) => ({
      stores: [],
      isSynced: false,
      isLoading: false,

      isSaved: (slugOrId: string) => {
        const key = slugOrId.toLowerCase();
        return get().stores.some(
          (s) => s.slug.toLowerCase() === key || s.id === slugOrId,
        );
      },

      syncFromServer: async () => {
        if (get().isLoading) return;
        set({ isLoading: true });
        try {
          const res = await fetch("/api/user/saved-stores", {
            credentials: "same-origin",
          });
          if (!res.ok) {
            set({ isSynced: true, isLoading: false });
            return;
          }
          const json = await res.json().catch(() => null);
          if (json?.success && Array.isArray(json.data)) {
            set({
              stores: json.data as SavedStoreItem[],
              isSynced: true,
              isLoading: false,
            });
            return;
          }
        } catch {
          // Keep local persisted stores when offline or guest
        }
        set({ isSynced: true, isLoading: false });
      },

      toggleStore: async (store, isAuthenticated) => {
        const existing = get().stores.some(
          (s) =>
            s.slug.toLowerCase() === store.slug.toLowerCase() ||
            s.id === store.id,
        );
        const nextSaved = !existing;

        // Optimistic update for instant UI feedback
        set((state) => ({
          stores: nextSaved
            ? [
                {
                  ...store,
                  savedAt: new Date().toISOString(),
                },
                ...state.stores.filter(
                  (s) =>
                    s.slug.toLowerCase() !== store.slug.toLowerCase() &&
                    s.id !== store.id,
                ),
              ]
            : state.stores.filter(
                (s) =>
                  s.slug.toLowerCase() !== store.slug.toLowerCase() &&
                  s.id !== store.id,
              ),
        }));

        if (isAuthenticated && store.slug) {
          try {
            await fetch(
              `/api/vendors/${encodeURIComponent(store.slug)}/follow`,
              {
                method: nextSaved ? "POST" : "DELETE",
                credentials: "same-origin",
              },
            );
          } catch {
            // Retain optimistic local state on transient network error
          }
        }

        return { saved: nextSaved };
      },

      removeStore: async (slugOrId, isAuthenticated) => {
        const target = get().stores.find(
          (s) =>
            s.slug.toLowerCase() === slugOrId.toLowerCase() ||
            s.id === slugOrId,
        );
        set((state) => ({
          stores: state.stores.filter(
            (s) =>
              s.slug.toLowerCase() !== slugOrId.toLowerCase() &&
              s.id !== slugOrId,
          ),
        }));

        if (isAuthenticated && target?.slug) {
          try {
            await fetch(
              `/api/vendors/${encodeURIComponent(target.slug)}/follow`,
              {
                method: "DELETE",
                credentials: "same-origin",
              },
            );
          } catch {
            // Ignore transient network errors
          }
        }
      },
    }),
    {
      name: "storify-saved-stores-v1",
      partialize: (state) => ({ stores: state.stores }),
    },
  ),
);
