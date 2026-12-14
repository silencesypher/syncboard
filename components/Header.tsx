'use client';

import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';
import { ChevronRight, LogOut } from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import Logo from '@/components/landing/Logo';
import { useDismiss } from '@/hooks/useDismiss';

interface HeaderProps {
  /** Shown as "SyncBoard > Board title" on board pages */
  boardTitle?: string;
}

export default function Header({ boardTitle }: HeaderProps) {
  const { data: session } = useSession(); // the session, read in the browser
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  useDismiss(menuRef, menuOpen, closeMenu); // click outside or Escape closes it

  return (
    <header className="h-16 border-b border-surface-800/50 bg-surface-950/80 backdrop-blur-xl px-4 flex items-center justify-between sticky top-0 z-40">
      <div className="flex items-center gap-3 min-w-0">
        <Link href="/dashboard" aria-label="Go to dashboard">
          <Logo />
        </Link>
        {boardTitle && (
          <div className="flex items-center gap-2 text-surface-400 min-w-0">
            <ChevronRight className="w-4 h-4 flex-shrink-0" />
            <span className="text-sm font-medium text-white truncate">{boardTitle}</span>
          </div>
        )}
      </div>

      {session?.user && (
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-surface-800/50 transition-colors"
          >
            <Avatar name={session.user.name} image={session.user.image} size="sm" />
            <span className="text-sm font-medium hidden sm:block">{session.user.name}</span>
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 bg-surface-900 border border-surface-700/50 rounded-xl overflow-hidden shadow-xl shadow-black/30"
            >
              <div className="px-4 py-3 border-b border-surface-700/50">
                <p className="text-sm font-medium truncate">{session.user.name}</p>
                <p className="text-xs text-surface-400 truncate">{session.user.email}</p>
              </div>
              <button
                role="menuitem"
                onClick={() => signOut({ callbackUrl: '/' })}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
