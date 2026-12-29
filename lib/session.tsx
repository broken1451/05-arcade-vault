"use client";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { getProfile } from "@/lib/data/profiles";
import { createClient } from "@/lib/supabase/client";
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null; // foto de Google o GitHub
}
export type SessionStatus = "loading" | "guest" | "needs-name" | "ready";
interface SessionContextValue {
  status: SessionStatus;
  user: User | null; // solo con status "ready"
  refresh: () => Promise<void>; // vuelve a leer la sesión tras una Server Action
  signOut: () => Promise<void>;
}
type SessionState = Pick<SessionContextValue, "status" | "user">;
const GUEST: SessionState = { status: "guest", user: null };
const SessionContext = createContext<SessionContextValue | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({
    status: "loading",
    user: null,
  });
  // Cada lectura anula a las anteriores, para que no gane una respuesta vieja.
  const latest = useRef(0);
  // El nombre es fijo: una vez leído, no hace falta volver a pedirlo.
  const known = useRef<User | null>(null);
  const refresh = useCallback(async () => {
    const turn = ++latest.current;
    const apply = (next: SessionState) => {
      if (turn !== latest.current) return;
      known.current = next.user;
      setState(next);
    };
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      const account = data.session?.user;
      if (!account) return apply(GUEST);
      // La foto la da el proveedor y puede cambiar, así que se lee cada vez.
      const photo: unknown = account.user_metadata.avatar_url;
      const avatarUrl =
        typeof photo === "string" && photo.startsWith("https://")
          ? photo
          : null;
      if (known.current?.id === account.id) {
        return apply({
          status: "ready",
          user: { ...known.current, avatarUrl },
        });
      }
      const profile = await getProfile(supabase, account.id);
      apply(
        profile
          ? {
              status: "ready",
              user: { ...profile, email: account.email ?? "", avatarUrl },
            }
          : { status: "needs-name", user: null },
      );
    } catch (error) {
      console.warn("No se pudo leer la sesión", error);
      apply(GUEST);
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.removeItem("av_user"); // del antiguo login simulado
    } catch {}
    const {
      data: { subscription },
    } = createClient().auth.onAuthStateChange(() => {
      // Fuera del callback: llamar a Supabase dentro puede bloquear el cliente.
      setTimeout(refresh, 0);
    });
    return () => subscription.unsubscribe();
  }, [refresh]);
  const signOut = useCallback(async () => {
    const { error } = await createClient().auth.signOut({ scope: "local" });
    if (error) console.warn("No se pudo cerrar la sesión", error);
    await refresh();
  }, [refresh]);
  const value = useMemo(
    () => ({ ...state, refresh, signOut }),
    [state, refresh, signOut],
  );
  return (
    <SessionContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <NameGate />
      </Suspense>
    </SessionContext.Provider>
  );
}
// Una cuenta sin nombre no puede usar la app hasta elegirlo o cerrar sesión.
function NameGate() {
  const { status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (status !== "needs-name" || pathname.startsWith("/auth")) return;
    router.replace(`/auth/nombre?next=${encodeURIComponent(pathname)}`);
  }, [status, pathname, router]);
  return null;
}
export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx)
    throw new Error("useSession debe usarse dentro de <SessionProvider>");
  return ctx;
}
