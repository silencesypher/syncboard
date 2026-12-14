'use client';

import { motion } from 'framer-motion';

interface FadeInProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  /** true = animate when scrolled into view; false = animate right away on page load */
  onScroll?: boolean;
}

// A tiny client component that fades + slides its children in.
// Server components can wrap any content in it, so only this file
// (not the whole page) needs to run in the browser.
export default function FadeIn({ children, delay = 0, className, onScroll = true }: FadeInProps) {
  const visible = { opacity: 1, y: 0 };

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      animate={onScroll ? undefined : visible}
      whileInView={onScroll ? visible : undefined}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay }}
    >
      {children}
    </motion.div>
  );
}
