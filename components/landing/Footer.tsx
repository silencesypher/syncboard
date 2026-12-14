import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="border-t border-surface-800/50 py-8 px-6">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <Logo size="sm" />
        <p className="text-sm text-surface-500">
          © {new Date().getFullYear()} SyncBoard
        </p>
      </div>
    </footer>
  );
}
