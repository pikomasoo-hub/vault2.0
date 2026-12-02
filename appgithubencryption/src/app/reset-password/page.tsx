import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { updatePassword } from "@/app/auth/actions";
export const metadata: Metadata = { title: "New password" };

export default function Reset({ searchParams }: { searchParams: { error?: string } }) {
  return <AuthForm title="Choose a new password" action={updatePassword} submit="Update password" error={searchParams.error}
    fields={[{ name: "password", label: "New password (10+ characters)", type: "password", autoComplete: "new-password" }, { name: "confirm", label: "Confirm password", type: "password", autoComplete: "new-password" }]} />;
}
