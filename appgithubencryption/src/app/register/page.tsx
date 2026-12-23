import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { signUp } from "@/app/auth/actions";
export const metadata: Metadata = { title: "Create account" };
export default function Register({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <AuthForm title="Create your account" subtitle="Free to start. We send a confirmation link to verify your email." action={signUp} submit="Create account" error={searchParams.error}
      fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }, { name: "password", label: "Password (10+ characters)", type: "password", autoComplete: "new-password" }, { name: "confirm", label: "Confirm password", type: "password", autoComplete: "new-password" }]}
      footer={[{ text: "Already registered?", href: "/login", label: "Sign in" }]} />
  );
}
