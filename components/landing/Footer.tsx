import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="border-t border-surface-800/50 py-8 px-6">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <Logo size="sm" />
        <p className="text-sm text-surface-500">
          © {new Date().getFullYear()} SyncBoard · Based on{' '}
          <a
            href="https://github.com/AmnaKhan1323/syncboard"
            className="underline hover:text-surface-300"
            target="_blank"
            rel="noopener noreferrer"
          >
            SyncBoard by Amna Khan
          </a>{' '}
          (MIT)
        </p>
      </div>
    </footer>
  );
}
