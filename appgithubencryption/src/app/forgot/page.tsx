import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { requestReset } from "@/app/auth/actions";
export const metadata: Metadata = { title: "Reset password" };

export default function Forgot({ searchParams }: { searchParams: { error?: string } }) {
  return <AuthForm title="Reset your password" action={requestReset} submit="Send reset link" error={searchParams.error}
    fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]} footer={[{ text: "Remembered it?", href: "/login", label: "Sign in" }]} />;
}
