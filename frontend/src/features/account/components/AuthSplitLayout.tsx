import type { ReactNode } from 'react';
import Link from 'next/link';
import styles from './AuthSplitLayout.module.css';

export interface AuthSplitLayoutProps {
  children: ReactNode;
}

export function AuthSplitLayout({ children }: AuthSplitLayoutProps) {
  return (
    <main className={styles.auth}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="返回 Nexa AI 首页">
          <span className={styles.brandMark} aria-hidden="true"><i /><i /><i /><i /><i /></span>
          <span>Nexa</span>
        </Link>
      </header>
      <section className={styles.panel}>
        <div className={styles.routeDetail} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className={styles.card}>{children}</div>
      </section>
      <footer className={styles.footer}>© 2026 Nexa AI</footer>
    </main>
  );
}

export function Accent({ children }: { children: ReactNode }) {
  return <span className={styles.accent}>{children}</span>;
}
