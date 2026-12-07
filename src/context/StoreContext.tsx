"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from "react";
import { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { CartItem, Product, UserProfile } from "@/types";

interface ToastMessage {
  id: number;
  text: string;
  type: "success" | "error" | "info";
}

interface StoreContextType {
  user: User | null;
  profile: UserProfile | null;
  authLoading: boolean;
  cart: CartItem[];
  wishlistIds: string[];
  cartCount: number;
  wishlistCount: number;
  addToCart: (product: Product, size: string, quantity?: number) => Promise<void>;
  updateCartQuantity: (productId: string, size: string, quantity: number) => Promise<void>;
  updateCartSize: (productId: string, oldSize: string, newSize: string) => Promise<void>;
  removeFromCart: (productId: string, size: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (product: Product) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  showToast: (text: string, type?: "success" | "error" | "info") => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const GUEST_CART_KEY = "vastra_guest_cart";
const GUEST_WISHLIST_KEY = "vastra_guest_wishlist";

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback(
    (text: string, type: "success" | "error" | "info" = "success") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, text, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    },
    []
  );

  const loadGuestData = useCallback(() => {
    try {
      const rawCart = localStorage.getItem(GUEST_CART_KEY);
      if (rawCart) {
        setCart(JSON.parse(rawCart));
      } else {
        setCart([]);
      }
      const rawWishlist = localStorage.getItem(GUEST_WISHLIST_KEY);
      if (rawWishlist) {
        setWishlistIds(JSON.parse(rawWishlist));
      } else {
        setWishlistIds([]);
      }
    } catch {
      setCart([]);
      setWishlistIds([]);
    }
  }, []);

  const fetchUserProfile = useCallback(
    async (userId: string) => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();
      if (data) setProfile(data as UserProfile);
    },
    [supabase]
  );

  const syncAndFetchUserData = useCallback(
    async (userId: string) => {
      // 1. Merge guest cart into Supabase cart_items
      try {
        const rawCart = localStorage.getItem(GUEST_CART_KEY);
        if (rawCart) {
          const guestItems: CartItem[] = JSON.parse(rawCart);
          for (const item of guestItems) {
            const { data: existing } = await supabase
              .from("cart_items")
              .select("id, quantity")
              .eq("user_id", userId)
              .eq("product_id", item.product_id)
              .eq("size", item.size)
              .maybeSingle();

            if (existing) {
              await supabase
                .from("cart_items")
                .update({ quantity: Math.min(10, existing.quantity + item.quantity) })
                .eq("id", existing.id);
            } else {
              await supabase.from("cart_items").insert({
                user_id: userId,
                product_id: item.product_id,
                size: item.size,
                quantity: item.quantity,
              });
            }
          }
          localStorage.removeItem(GUEST_CART_KEY);
        }

        // 2. Merge guest wishlist into Supabase wishlist
        const rawWishlist = localStorage.getItem(GUEST_WISHLIST_KEY);
        if (rawWishlist) {
          const guestIds: string[] = JSON.parse(rawWishlist);
          for (const productId of guestIds) {
            await supabase
              .from("wishlist")
              .upsert(
                { user_id: userId, product_id: productId },
                { onConflict: "user_id,product_id" }
              );
          }
          localStorage.removeItem(GUEST_WISHLIST_KEY);
        }
      } catch {
        // Ignore storage errors
      }

      // 3. Fetch authoritative DB cart
      const { data: cartRows } = await supabase
        .from("cart_items")
        .select("id, product_id, size, quantity, product:products(*)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (cartRows) {
        const validCart = cartRows
          .filter((row) => row.product)
          .map((row) => ({
            id: row.id,
            product_id: row.product_id,
            size: row.size,
            quantity: row.quantity,
            product: row.product as unknown as Product,
          }));
        setCart(validCart);
      }

      // 4. Fetch authoritative DB wishlist
      const { data: wishRows } = await supabase
        .from("wishlist")
        .select("product_id")
        .eq("user_id", userId);

      if (wishRows) {
        setWishlistIds(wishRows.map((w) => w.product_id));
      }
    },
    [supabase]
  );

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!mounted) return;

      if (session?.user) {
        setUser(session.user);
        await Promise.all([
          fetchUserProfile(session.user.id),
          syncAndFetchUserData(session.user.id),
        ]);
      } else {
        setUser(null);
        setProfile(null);
        loadGuestData();
      }
      setAuthLoading(false);
    };

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        setUser(session.user);
        await Promise.all([
          fetchUserProfile(session.user.id),
          syncAndFetchUserData(session.user.id),
        ]);
      } else {
        setUser(null);
        setProfile(null);
        loadGuestData();
      }
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, fetchUserProfile, syncAndFetchUserData, loadGuestData]);

  const persistGuestCart = (items: CartItem[]) => {
    setCart(items);
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  };

  const addToCart = async (product: Product, size: string, quantity = 1) => {
    if (user) {
      const existing = cart.find(
        (i) => i.product_id === product.id && i.size === size
      );
      if (existing) {
        const newQty = Math.min(10, existing.quantity + quantity);
        await supabase
          .from("cart_items")
          .update({ quantity: newQty })
          .eq("id", existing.id);
        setCart((prev) =>
          prev.map((i) => (i.id === existing.id ? { ...i, quantity: newQty } : i))
        );
      } else {
        const { data, error } = await supabase
          .from("cart_items")
          .insert({
            user_id: user.id,
            product_id: product.id,
            size,
            quantity,
          })
          .select("id")
          .single();
        if (!error && data) {
          setCart((prev) => [
            { id: data.id, product_id: product.id, size, quantity, product },
            ...prev,
          ]);
        }
      }
    } else {
      const existing = cart.find(
        (i) => i.product_id === product.id && i.size === size
      );
      if (existing) {
        const updated = cart.map((i) =>
          i.product_id === product.id && i.size === size
            ? { ...i, quantity: Math.min(10, i.quantity + quantity) }
            : i
        );
        persistGuestCart(updated);
      } else {
        const newItem: CartItem = {
          id: `guest-${product.id}-${size}`,
          product_id: product.id,
          size,
          quantity,
          product,
        };
        persistGuestCart([newItem, ...cart]);
      }
    }
    showToast(`Added ${product.brand} (${size}) to your bag`);
  };

  const updateCartQuantity = async (
    productId: string,
    size: string,
    quantity: number
  ) => {
    if (quantity < 1 || quantity > 10) return;
    if (user) {
      await supabase
        .from("cart_items")
        .update({ quantity })
        .eq("user_id", user.id)
        .eq("product_id", productId)
        .eq("size", size);
      setCart((prev) =>
        prev.map((i) =>
          i.product_id === productId && i.size === size ? { ...i, quantity } : i
        )
      );
    } else {
      const updated = cart.map((i) =>
        i.product_id === productId && i.size === size ? { ...i, quantity } : i
      );
      persistGuestCart(updated);
    }
  };

  const updateCartSize = async (
    productId: string,
    oldSize: string,
    newSize: string
  ) => {
    if (oldSize === newSize) return;
    const item = cart.find(
      (i) => i.product_id === productId && i.size === oldSize
    );
    if (!item) return;

    const duplicate = cart.find(
      (i) => i.product_id === productId && i.size === newSize
    );

    if (user) {
      if (duplicate) {
        const mergedQty = Math.min(10, duplicate.quantity + item.quantity);
        await supabase
          .from("cart_items")
          .update({ quantity: mergedQty })
          .eq("id", duplicate.id);
        await supabase.from("cart_items").delete().eq("id", item.id);
        setCart((prev) =>
          prev
            .filter((i) => i.id !== item.id)
            .map((i) =>
              i.id === duplicate.id ? { ...i, quantity: mergedQty } : i
            )
        );
      } else {
        await supabase
          .from("cart_items")
          .update({ size: newSize })
          .eq("id", item.id);
        setCart((prev) =>
          prev.map((i) => (i.id === item.id ? { ...i, size: newSize } : i))
        );
      }
    } else {
      let updated: CartItem[];
      if (duplicate) {
        const mergedQty = Math.min(10, duplicate.quantity + item.quantity);
        updated = cart
          .filter((i) => !(i.product_id === productId && i.size === oldSize))
          .map((i) =>
            i.product_id === productId && i.size === newSize
              ? { ...i, quantity: mergedQty }
              : i
          );
      } else {
        updated = cart.map((i) =>
          i.product_id === productId && i.size === oldSize
            ? { ...i, id: `guest-${productId}-${newSize}`, size: newSize }
            : i
        );
      }
      persistGuestCart(updated);
    }
    showToast(`Size updated to ${newSize}`, "info");
  };

  const removeFromCart = async (productId: string, size: string) => {
    if (user) {
      await supabase
        .from("cart_items")
        .delete()
        .eq("user_id", user.id)
        .eq("product_id", productId)
        .eq("size", size);
      setCart((prev) =>
        prev.filter((i) => !(i.product_id === productId && i.size === size))
      );
    } else {
      const updated = cart.filter(
        (i) => !(i.product_id === productId && i.size === size)
      );
      persistGuestCart(updated);
    }
    showToast("Item removed from bag", "info");
  };

  const clearCart = async () => {
    if (user) {
      await supabase.from("cart_items").delete().eq("user_id", user.id);
      setCart([]);
    } else {
      persistGuestCart([]);
    }
  };

  const toggleWishlist = async (product: Product) => {
    const exists = wishlistIds.includes(product.id);
    if (user) {
      if (exists) {
        await supabase
          .from("wishlist")
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", product.id);
        setWishlistIds((prev) => prev.filter((id) => id !== product.id));
        showToast("Removed from Wishlist", "info");
      } else {
        await supabase
          .from("wishlist")
          .insert({ user_id: user.id, product_id: product.id });
        setWishlistIds((prev) => [...prev, product.id]);
        showToast(`Saved ${product.brand} to Wishlist`);
      }
    } else {
      const updated = exists
        ? wishlistIds.filter((id) => id !== product.id)
        : [...wishlistIds, product.id];
      setWishlistIds(updated);
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(updated));
      showToast(
        exists ? "Removed from Wishlist" : `Saved ${product.brand} to Wishlist`,
        exists ? "info" : "success"
      );
    }
  };

  const isInWishlist = (productId: string) => wishlistIds.includes(productId);

  const refreshProfile = async () => {
    if (user) await fetchUserProfile(user.id);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setCart([]);
    setWishlistIds([]);
    showToast("Signed out successfully", "info");
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const wishlistCount = wishlistIds.length;

  return (
    <StoreContext.Provider
      value={{
        user,
        profile,
        authLoading,
        cart,
        wishlistIds,
        cartCount,
        wishlistCount,
        addToCart,
        updateCartQuantity,
        updateCartSize,
        removeFromCart,
        clearCart,
        toggleWishlist,
        isInWishlist,
        refreshProfile,
        signOut,
        showToast,
      }}
    >
      {children}

      {/* Global Toast Stack */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-sm shadow-lg text-sm font-semibold text-white flex items-center justify-between transition-all ${
              toast.type === "error"
                ? "bg-red-600"
                : toast.type === "info"
                ? "bg-[#282C3F]"
                : "bg-[#14958F]"
            }`}
          >
            <span>{toast.text}</span>
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}