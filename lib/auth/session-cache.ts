/**
 * Purge des caches liés à une session utilisateur.
 * À appeler à la déconnexion et avant une nouvelle connexion (changement de compte).
 */

import { AUTH_STORAGE_KEY, LOGOUT_FLAG_KEY } from "@/lib/auth/constants";
import { clearAvatarCache } from "@/lib/profile/avatar-cache";
import { clearSchoolLogoCache } from "@/lib/school/logo-cache";
import { useAuthStore } from "@/stores/auth-store";
import { useSchoolBrandStore } from "@/stores/school-brand-store";

/**
 * Vide les caches mémoire / blob / marque école pour un compte (ou tout).
 * Ne touche pas à « se souvenir de moi » (e-mail) ni aux avatars mock en localStorage
 * (déjà clés par userId — les supprimer à la déconnexion effaçait la photo).
 * Laisse bee_sm_logged_out / bee_sm_logout_handled et le flash post-login (gérés à part).
 */
export function purgeSessionCaches(options: {
  userId?: string | null;
  /** Si true, retire aussi les jetons persistés (logout complet). */
  clearAuthPersist?: boolean;
} = {}) {
  const { clearAuthPersist = false } = options;

  // Toujours vider le cache mémoire (ObjectURL), quel que soit le userId.
  clearAvatarCache();

  const schoolId = useSchoolBrandStore.getState().school?.id;
  clearSchoolLogoCache(schoolId);
  useSchoolBrandStore.getState().clear();

  if (clearAuthPersist && typeof window !== "undefined") {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  }
}

/**
 * Avant une nouvelle session : caches du compte précédent + jetons fantômes.
 * Ne retire PAS `bee_sm_logout_handled` : SessionRestorer doit garder le garde-fou
 * tant qu’une éventuelle query `?loggedOut=1` est encore figée dans Next.
 */
export function prepareForNewSession() {
  const previousId = useAuthStore.getState().user?.id;
  purgeSessionCaches({ userId: previousId });

  if (typeof window !== "undefined") {
    // Le flag « vient de se déconnecter » ne doit plus bloquer / re-déclencher une purge.
    window.sessionStorage.removeItem(LOGOUT_FLAG_KEY);
  }

  // Logout incomplet : ne pas envoyer d’ancien Bearer ni mélanger deux comptes.
  if (useAuthStore.getState().accessToken || useAuthStore.getState().refreshToken) {
    useAuthStore.getState().clearSession();
  }
}

/** Déconnexion locale complète (caches + état + storage + cookie). */
export function clearLocalAuthState() {
  const userId = useAuthStore.getState().user?.id;
  purgeSessionCaches({ userId, clearAuthPersist: true });
  // clearSession resync le cookie et purge AUTH_STORAGE_KEY (anti-rehydrate).
  useAuthStore.getState().clearSession();
}

export function withTimeoutSignal(
  ms: number,
  parent?: AbortSignal | null,
): { signal: AbortSignal; cancel: () => void } {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), ms);

  const onParentAbort = () => controller.abort();
  if (parent) {
    if (parent.aborted) controller.abort();
    else parent.addEventListener("abort", onParentAbort, { once: true });
  }

  return {
    signal: controller.signal,
    cancel: () => {
      window.clearTimeout(timer);
      if (parent) parent.removeEventListener("abort", onParentAbort);
    },
  };
}

export function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String((error as { name?: string }).name) : "";
  if (name === "AbortError" || name === "TimeoutError") return true;
  if (error instanceof DOMException && (error.name === "AbortError" || error.name === "TimeoutError")) {
    return true;
  }
  return false;
}
