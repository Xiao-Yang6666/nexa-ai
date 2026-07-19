'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { FacadeAccountNav } from '@/features/account';
import styles from './PublicShell.module.css';

type PublicTheme = 'light' | 'dark';

function ThemeIcon({ theme }: { theme: PublicTheme }) {
  return theme === 'dark' ? (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /><circle cx="12" cy="12" r="4" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.2A8 8 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" /></svg>
  );
}

/** 公开站导航项，对齐 06_prototype web-public 各页顶部导航。 */
const NAV_ITEMS: { href: string; label: string }[] = [
  { href: '/models', label: '模型广场' },
  { href: '/pricing', label: '价格' },
  { href: '/docs', label: '文档' },
];

const FOOT_LINKS: { href: string; label: string }[] = [
  { href: '/models', label: '模型广场' },
  { href: '/pricing', label: '价格' },
  { href: '/docs', label: '文档' },
  { href: '/agreement', label: '服务协议' },
  { href: '/privacy', label: '隐私政策' },
];

export interface PublicShellProps {
  /** 当前激活的导航 key（用于高亮），如 'models' | 'pricing' | 'ranking'。 */
  active?: string;
  /** 页脚版权语后缀文案，默认展示当前产品能力。 */
  footNote?: string;
  children: ReactNode;
}

/**
 * PublicShell — 公开站统一外壳：暖黑顶栏 + 移动端汉堡 + 页脚。
 *
 * 从 06_prototype/final/web-public/*.html 的共享导航/页脚 1:1 工程化抽取，
 * 各公开页（models/pricing/ranking/agreement/privacy）共用，保证导航/品牌一致。
 * CTA（登录/创建账号）用 Next <Link> 跳转到 /login /register 真实路由，
 * 不在每页内联重复实现认证抽屉（工程化收敛，避免重复 markup）。
 *
 * @param active 当前页 key，高亮对应导航项
 */
export function PublicShell({
  active,
  footNote = '对话与开发者 API，共用一个模型入口',
  children,
}: PublicShellProps) {
  const [navOpen, setNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [theme, setTheme] = useState<PublicTheme>('light');
  const toggleRef = useRef<HTMLButtonElement>(null);

  /* 滚动越过阈值后给顶栏加 .scrolled：玻璃由"近全透"收紧为"半透+分隔线"，
     顶部时与 hero 极光一体、滚动后才与内容区拉出层次。passive 监听不阻塞滚动。 */
  useEffect(() => {
    const savedTheme = document.documentElement.getAttribute('data-public-theme');
    setTheme(savedTheme === 'dark' ? 'dark' : 'light');
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!navOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setNavOpen(false);
      window.requestAnimationFrame(() => toggleRef.current?.focus());
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [navOpen]);

  function toggleTheme() {
    const nextTheme: PublicTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-public-theme', nextTheme);
    window.localStorage.setItem('nexa-public-theme', nextTheme);
  }

  const keyOf = (href: string) => href.replace('/', '');

  return (
    <div className={navOpen ? `${styles.shellRoot} ${styles.open}` : styles.shellRoot}>
      <header className={scrolled ? `${styles.bar} ${styles.scrolled}` : styles.bar}>
        <div className={styles.shellWrap}>
          <div className={styles.in}>
            <Link className={styles.brand} href="/" aria-label="Nexa AI 首页">
              <span className={styles.brandMark} aria-hidden="true"><i /><i /><i /><i /><i /></span>
              <span>Nexa</span>
            </Link>
            <nav className={styles.links}>
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={active === keyOf(item.href) ? styles.active : undefined}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <button
              type="button"
              className={styles.themeToggle}
              aria-label={theme === 'light' ? '切换为深色模式' : '切换为亮色模式'}
              title={theme === 'light' ? '切换为深色模式' : '切换为亮色模式'}
              onClick={toggleTheme}
            >
              <ThemeIcon theme={theme} />
            </button>
            <div className={styles.cta}>
              <FacadeAccountNav variant="bar" />
            </div>
            <button
              ref={toggleRef}
              type="button"
              className={styles.toggle}
              aria-label={navOpen ? '关闭菜单' : '打开菜单'}
              aria-expanded={navOpen}
              onClick={() => setNavOpen((v) => !v)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
        <div className={styles.mobile} aria-hidden={!navOpen}>
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={active === keyOf(item.href) ? styles.active : undefined}
              onClick={() => setNavOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <div className={styles.mobileCta}>
            <FacadeAccountNav variant="stacked" onNavigate={() => setNavOpen(false)} />
          </div>
        </div>
      </header>

      {children}

      <footer className={styles.foot}>
        <div className={styles.shellWrap}>
          <div className={styles.footIn}>
            <span>© 2026 Nexa AI · {footNote}</span>
            <nav className={styles.footLinks}>
              {FOOT_LINKS.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
