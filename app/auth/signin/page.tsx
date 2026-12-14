import { Suspense } from 'react';
import AuthLayout from '@/components/AuthLayout';
import SignInForm from './SignInForm';

// The page itself is a server component. Only the form needs to run in the browser.
export default function SignInPage() {
  return (
    <AuthLayout
      heading="Welcome back to SyncBoard"
      tagline="Pick up right where you left off. Your boards, your team, your workflow — all synced and ready."
    >
      {/* SignInForm reads the URL (useSearchParams), which needs a Suspense boundary */}
      <Suspense>
        <SignInForm />
      </Suspense>
    </AuthLayout>
  );
}
