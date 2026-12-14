'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { getProviders, signIn } from 'next-auth/react';
import { ArrowRight, Github } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';

// Only allow redirects to our own pages, e.g. "/board/123",
// never to another website ("https://evil.com" or "//evil.com").
function safeCallbackUrl(url: string | null): string {
  if (url && url.startsWith('/') && !url.startsWith('//')) return url;
  return '/dashboard';
}

export default function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackUrl(searchParams.get('callbackUrl'));
  const justRegistered = searchParams.get('registered') === 'true';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(searchParams.get('error') ? 'Sign-in failed. Please try again.' : '');
  const [isLoading, setIsLoading] = useState(false);
  const [oauthProviders, setOauthProviders] = useState<{ id: string; name: string }[]>([]);

  // Ask NextAuth which providers are switched on, and show buttons only for those
  useEffect(() => {
    getProviders().then((providers) => {
      if (!providers) return;
      setOauthProviders(Object.values(providers).filter((p) => p.type === 'oauth'));
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); // stop the browser from reloading the page
    setIsLoading(true);
    setError('');

    // redirect: false -> we get the result back and decide what to do ourselves
    const result = await signIn('credentials', { email, password, redirect: false });

    if (result?.error) {
      setError(result.error);
      setIsLoading(false);
      return;
    }

    router.push(callbackUrl);
    router.refresh(); // re-run server components so they see the new session
  };

  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Sign in to your account</h1>
      <p className="text-surface-400 mb-8">
        Don&apos;t have an account?{' '}
        <Link href="/auth/signup" className="text-brand-400 hover:text-brand-300 transition-colors">
          Sign up
        </Link>
      </p>

      {oauthProviders.length > 0 && (
        <>
          <div className="space-y-3 mb-6">
            {oauthProviders.map((provider) => (
              <Button
                key={provider.id}
                type="button"
                variant="secondary"
                className="w-full gap-3 py-3"
                onClick={() => signIn(provider.id, { callbackUrl })}
              >
                {provider.id === 'github' && <Github className="w-5 h-5" />}
                Continue with {provider.name}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-4 mb-6">
            <div className="flex-1 h-px bg-surface-700/50" />
            <span className="text-sm text-surface-500">or</span>
            <div className="flex-1 h-px bg-surface-700/50" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {justRegistered && !error && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-3 text-sm text-green-400">
            Account created — you can sign in now.
          </div>
        )}
        {error && (
          <div role="alert" className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <Input
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Input
          id="password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <label className="flex items-center gap-2 text-sm text-surface-400 select-none">
          <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
          Show password
        </label>

        <Button type="submit" disabled={isLoading} className="w-full gap-2 py-3">
          {isLoading ? (
            <Spinner size="sm" className="border-white/30 border-t-white" />
          ) : (
            <>
              Sign in <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </form>
    </>
  );
}
