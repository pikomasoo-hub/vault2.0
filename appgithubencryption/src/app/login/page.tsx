import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { signIn } from "@/app/auth/actions";
export const metadata: Metadata = { title: "Sign in" };

export default function Login({ searchParams }: { searchParams: { error?: string; notice?: string; next?: string } }) {
  return <AuthForm title="Sign in" action={signIn} submit="Sign in" error={searchParams.error} notice={searchParams.notice} next={searchParams.next}
    fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }, { name: "password", label: "Password", type: "password", autoComplete: "current-password" }]}
    footer={[{ text: "New here?", href: "/register", label: "Create an account" }, { text: "Forgot your password?", href: "/forgot", label: "Reset it" }]} />;
}
