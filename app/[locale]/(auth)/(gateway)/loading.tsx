import { AuthFormSkeleton } from "@/components/auth/auth-form-skeleton";

/** Uniquement la carte formulaire — le shell héros reste monté. */
export default function AuthGatewayLoading() {
  return <AuthFormSkeleton />;
}
