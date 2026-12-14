import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import SignOutButton from './SignOutButton';

// TEMPORARY dashboard — step 9 replaces it with the real board list.
// It's a server component, so it reads the session directly on the server.
export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4">
      <h1 className="text-3xl font-bold">Dashboard</h1>
      <p className="text-surface-400">
        Signed in as <span className="text-white">{session?.user.name}</span> ({session?.user.email})
      </p>
      <p className="text-xs text-surface-500">User id: {session?.user.id}</p>
      <SignOutButton />
    </main>
  );
}
