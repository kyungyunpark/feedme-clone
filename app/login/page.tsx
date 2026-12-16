import { AuthForm } from "@/components/auth-form";

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-4 py-10">
      <AuthForm mode="sign-in" />
    </main>
  );
}
