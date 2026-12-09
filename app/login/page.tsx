import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { PasswordLogin } from "./password-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-4">
      <Link href="/" aria-label="Celebrate home"><Logo size={34} /></Link>
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="font-display text-3xl font-bold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-sm text-stone-500">Log in with the email and password your Celebrate contact gave you.</p>
        {error && <p className="mt-3 text-sm text-red-700">That login link didn’t work. It may have expired or been used already. Log in with your password, or request a new link.</p>}
        <PasswordLogin next={next ?? "/dashboard"} />
      </div>
      <p className="text-xs text-stone-400">
        By logging in you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
      </p>
    </main>
  );
}
