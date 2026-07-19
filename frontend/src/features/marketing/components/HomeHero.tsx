'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { HomeProductScene } from './HomeProductScene';
import styles from './HomeHero.module.css';

function ArrowUpIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" />
    </svg>
  );
}

export function HomeHero() {
  const router = useRouter();
  const [prompt, setPrompt] = useState('');
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (!hero) {
      return;
    }

    let frame = 0;
    let listening = false;

    const updateProgress = () => {
      frame = 0;
      const rect = hero.getBoundingClientRect();
      const heroTop = window.scrollY + rect.top;
      const range = Math.max(Math.min(rect.height * 0.82, window.innerHeight * 0.92), 1);
      const progress = Math.min(Math.max((window.scrollY - heroTop) / range, 0), 1);
      hero.style.setProperty('--hero-progress', progress.toFixed(4));
    };

    const requestUpdate = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(updateProgress);
      }
    };

    const stop = () => {
      if (!listening) {
        return;
      }

      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
      window.cancelAnimationFrame(frame);
      frame = 0;
      listening = false;
      hero.style.removeProperty('--hero-progress');
    };

    const start = () => {
      if (listening || reducedMotion.matches) {
        return;
      }

      listening = true;
      window.addEventListener('scroll', requestUpdate, { passive: true });
      window.addEventListener('resize', requestUpdate);
      requestUpdate();
    };

    const handleMotionPreference = () => {
      if (reducedMotion.matches) {
        stop();
      } else {
        start();
      }
    };

    reducedMotion.addEventListener('change', handleMotionPreference);
    start();

    return () => {
      reducedMotion.removeEventListener('change', handleMotionPreference);
      stop();
    };
  }, []);

  function submitPrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = prompt.trim();
    router.push(query ? `/chat?prompt=${encodeURIComponent(query)}` : '/chat');
  }

  return (
    <main className={styles.main}>
      <section ref={heroRef} className={styles.hero} aria-labelledby="home-title">
        <div className={styles.heroCore}>
          <p className={styles.availability}>
            <span aria-hidden="true" />
            AI gateway online
          </p>
          <h1 id="home-title">Nexa AI</h1>
          <p className={styles.statement}>一个入口，连接更合适的模型。</p>

          <form className={styles.command} onSubmit={submitPrompt}>
            <label className={styles.srOnly} htmlFor="home-prompt">向 Nexa AI 发起请求</label>
            <input
              id="home-prompt"
              type="text"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="现在，想让 AI 帮你做什么？"
              autoComplete="off"
            />
            <button type="submit" aria-label="发送并开始对话">
              <ArrowUpIcon />
            </button>
          </form>
        </div>

        <div className={styles.routeRail} aria-label="服务状态">
          <span className={styles.railLabel}><i />实时路由正常</span>
          <span>OpenAI · Anthropic 兼容</span>
          <span>请求按质量与延迟择优转发</span>
          <a href="#routing">查看路由过程 <b aria-hidden="true">↓</b></a>
        </div>
      </section>

      <HomeProductScene />
    </main>
  );
}
