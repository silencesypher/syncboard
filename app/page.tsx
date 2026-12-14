import Link from 'next/link';

// Simple home page for now — step 7 turns this into the full landing page.
export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6">
      <h1 className="text-5xl font-bold text-brand-400">SyncBoard</h1>
      <p className="text-2xl">Real-time collaborative workspace</p>
      <div className="flex gap-3">
        <Link
          href="/auth/signin"
          className="px-5 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 border border-surface-700/50 text-sm font-medium transition-colors"
        >
          Sign in
        </Link>
        <Link
          href="/auth/signup"
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-cyan-600 hover:from-brand-500 hover:to-cyan-500 text-sm font-medium transition-colors"
        >
          Get started
        </Link>
      </div>
    </main>
  );
}
