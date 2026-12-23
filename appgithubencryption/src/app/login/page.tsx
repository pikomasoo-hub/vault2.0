import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { signIn, resendConfirmation } from "@/app/auth/actions";
export const metadata: Metadata = { title: "Sign in" };
export default function Login({ searchParams }: { searchParams: { error?: string; notice?: string; next?: string } }) {
  const needsConfirm = !!searchParams.error && /confirm/i.test(searchParams.error);
  return (
    <>
      <AuthForm title="Welcome back" subtitle="Sign in to manage your encrypted files, plan and support tickets." action={signIn} submit="Sign in" error={searchParams.error} notice={searchParams.notice} next={searchParams.next}
        fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }, { name: "password", label: "Password", type: "password", autoComplete: "current-password" }]}
        footer={[{ text: "New to YungAdz Vault?", href: "/register", label: "Create an account" }, { text: "Forgot your password?", href: "/forgot", label: "Reset it" }]} />
      {needsConfirm && (
        <form action={resendConfirmation} className="mx-auto -mt-10 max-w-sm space-y-2">
          <input name="email" type="email" required placeholder="Your email" aria-label="Email for a new confirmation link" className="input" />
          <button className="btn-outline w-full">Resend confirmation email</button>
        </form>
      )}
    </>
  );
}
