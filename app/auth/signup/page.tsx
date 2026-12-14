import AuthLayout from '@/components/AuthLayout';
import SignUpForm from './SignUpForm';

export default function SignUpPage() {
  return (
    <AuthLayout
      heading="Start collaborating today"
      tagline="Create boards, invite your team, and experience real-time project management like never before."
    >
      <SignUpForm />
    </AuthLayout>
  );
}
