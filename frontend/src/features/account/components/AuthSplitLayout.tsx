'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import styles from './AuthSplitLayout.module.css';

export interface AuthSplitLayoutProps {
  children: ReactNode;
}

type PublicTheme = 'light' | 'dark';

function ThemeIcon({ theme }: { theme: PublicTheme }) {
  return theme === 'dark' ? (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /><circle cx="12" cy="12" r="4" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.2A8 8 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" /></svg>
  );
}

function BrandMark() {
  return <span className={styles.brandMark} aria-hidden="true"><i /><i /><i /><i /><i /></span>;
}

export function AuthSplitLayout({ children }: AuthSplitLayoutProps) {
  const [theme, setTheme] = useState<PublicTheme>('light');

  useEffect(() => {
    setTheme(document.documentElement.getAttribute('data-public-theme') === 'dark' ? 'dark' : 'light');
  }, []);

  function toggleTheme() {
    const nextTheme: PublicTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-public-theme', nextTheme);
    window.localStorage.setItem('nexa-public-theme', nextTheme);
  }

  return (
    <main className={styles.auth}>
      <section className={styles.artPanel} aria-label="Nexa AI 智能路由">
        <Image
          className={styles.art}
          src="/images/auth/nexa-gateway-art.png"
          alt="连接多个 AI 模型节点的 Nexa 网关装置"
          fill
          priority
          sizes="(max-width: 760px) 100vw, 50vw"
        />
        <div className={styles.artShade} aria-hidden="true" />
        <Link className={styles.artBrand} href="/" aria-label="返回 Nexa AI 首页">
          <BrandMark />
          <span>Nexa AI</span>
        </Link>
        <div className={styles.editorial}>
          <p>Many models.<br />One clear way through.</p>
          <span>让每一次请求，抵达更合适的模型。</span>
        </div>
        <div className={styles.artStatus}><i /> Gateway online</div>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.utility}>
          <Link href="/" aria-label="返回首页">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M10 17l-5-5 5-5" /></svg>
            <span>首页</span>
          </Link>
          <button
            type="button"
            aria-label={theme === 'light' ? '切换为深色模式' : '切换为亮色模式'}
            title={theme === 'light' ? '切换为深色模式' : '切换为亮色模式'}
            onClick={toggleTheme}
          >
            <ThemeIcon theme={theme} />
          </button>
        </div>
        <div className={styles.formColumn}>{children}</div>
        <p className={styles.copyright}>© 2026 Nexa AI</p>
      </section>
    </main>
  );
}

export function Accent({ children }: { children: ReactNode }) {
  return <span className={styles.accent}>{children}</span>;
}
