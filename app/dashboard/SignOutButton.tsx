'use client';

import { signOut } from 'next-auth/react';
import Button from '@/components/ui/Button';

// signOut() runs in the browser (it clears the login cookie), so this needs to be a client component.
export default function SignOutButton() {
  return (
    <Button variant="secondary" onClick={() => signOut({ callbackUrl: '/' })}>
      Sign out
    </Button>
  );
}
