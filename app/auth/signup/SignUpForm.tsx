'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { ArrowRight } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';
import { registerSchema, type RegisterInput } from '@/lib/validations';

type FieldErrors = Partial<Record<keyof RegisterInput, string>>;

export default function SignUpForm() {
  const router = useRouter();
  const [form, setForm] = useState<RegisterInput>({ name: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // One change handler for all three inputs: the input's `name` says which field it is
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setFieldErrors({ ...fieldErrors, [e.target.name]: undefined });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // 1. Check in the browser with the SAME Zod schema the API uses -> instant feedback
    const validation = registerSchema.safeParse(form);
    if (!validation.success) {
      const errors: FieldErrors = {};
      for (const issue of validation.error.errors) {
        const field = issue.path[0] as keyof RegisterInput;
        errors[field] ??= issue.message; // keep the first message per field
      }
      setFieldErrors(errors);
      return;
    }

    setIsLoading(true);

    // 2. Create the account
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validation.data),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Failed to create account');
      setIsLoading(false);
      return;
    }

    // 3. Sign straight in, so the user doesn't have to type everything again
    const result = await signIn('credentials', {
      email: validation.data.email,
      password: validation.data.password,
      redirect: false,
    });

    if (result?.error) {
      router.push('/auth/signin?registered=true');
      return;
    }

    router.push('/dashboard');
    router.refresh();
  };

  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Create your account</h1>
      <p className="text-surface-400 mb-8">
        Already have an account?{' '}
        <Link href="/auth/signin" className="text-brand-400 hover:text-brand-300 transition-colors">
          Sign in
        </Link>
      </p>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <Input
          id="name"
          name="name"
          label="Name"
          autoComplete="name"
          placeholder="Ada Lovelace"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
        />
        <Input
          id="email"
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={handleChange}
          error={fieldErrors.email}
        />
        <Input
          id="password"
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={form.password}
          onChange={handleChange}
          error={fieldErrors.password}
        />
        <p className="text-xs text-surface-500">
          Use 8+ characters with an uppercase letter, a lowercase letter and a number.
        </p>

        <Button type="submit" disabled={isLoading} className="w-full gap-2 py-3">
          {isLoading ? (
            <Spinner size="sm" className="border-white/30 border-t-white" />
          ) : (
            <>
              Create account <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </form>
    </>
  );
}
