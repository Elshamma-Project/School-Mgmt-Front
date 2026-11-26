"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LOGOUT_QUERY } from "@/lib/auth/constants";
import {
  consumeLoggedOutFlag,
  markLogoutHandled,
  wasLogoutHandled,
} from "@/lib/auth/logout-client";
import { clearReturnPath, resolvePostLoginDestination } from "@/lib/auth/navigation";
import { clearLocalAuthState } from "@/lib/auth/session-cache";
import { useRouter } from "@/i18n/navigation";
import { syncAuthCookie, useAuthStore } from "@/stores/auth-store";
import { primaryRole } from "@/types/auth";

/**
 * Sur /login : restaure la session après montage (pas au 1er rendu SSR).
 * Ignore la restauration juste après une déconnexion volontaire.
 * Rejoue l’URL deep-link mémorisée si le rôle y a accès.
 *
 * Important : la purge post-logout ne s’exécute qu’une fois. `history.replaceState`
 * ne met pas à jour `useSearchParams`, donc sans ce garde-fou une nouvelle
 * connexion (setSession) relançait l’effet et effaçait les jetons du nouvel utilisateur.
 */
export function SessionRestorer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const accessToken = useAuthStore((s) => s.accessToken);
  const mustChangePassword = useAuthStore((s) => s.mustChangePassword);
  const user = useAuthStore((s) => s.user);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const finish = () => {
      if (!cancelled) setReady(true);
    };

    if (useAuthStore.persist.hasHydrated()) {
      finish();
      return () => {
        cancelled = true;
      };
    }

    const unsub = useAuthStore.persist.onFinishHydration(finish);
    void useAuthStore.persist.rehydrate().then(finish);
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;

    const hasLogoutQuery = searchParams.get(LOGOUT_QUERY) === "1";
    const alreadyHandled = wasLogoutHandled();

    // Purge au plus une fois par déconnexion (sessionStorage survit aux remounts).
    if (!alreadyHandled && (hasLogoutQuery || consumeLoggedOutFlag())) {
      markLogoutHandled();
      clearLocalAuthState();
      clearReturnPath();
      // router.replace met à jour useSearchParams (contrairement à history.replaceState).
      router.replace("/login");
      return;
    }

    // Signal encore présent (query figée) mais purge déjà faite : ne pas re-wiper.
    if (alreadyHandled && !accessToken) {
      syncAuthCookie(false);
      if (hasLogoutQuery) {
        router.replace("/login");
      }
      return;
    }

    if (!accessToken) {
      syncAuthCookie(false);
      return;
    }

    syncAuthCookie(true);
    const role = primaryRole(user);
    if (!role) return;

    if (mustChangePassword) {
      router.replace("/change-password");
      return;
    }
    router.replace(resolvePostLoginDestination(role));
  }, [accessToken, mustChangePassword, ready, router, searchParams, user]);

  return null;
}
