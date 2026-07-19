'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import styles from './HomeProductScene.module.css';

const CAPABILITIES = [
  {
    index: '01',
    title: '统一协议',
    text: '用熟悉的 OpenAI 与 Anthropic 格式接入，无需为每家模型重写业务。',
    meta: 'OpenAI · Anthropic',
  },
  {
    index: '02',
    title: '智能路由',
    text: '依据模型可用性、响应质量与延迟，在请求抵达时选择更合适的上游。',
    meta: 'Quality · Latency',
  },
  {
    index: '03',
    title: '可量化用量',
    text: '每次调用都有清晰记录，让成本、Token 与模型表现真正可以比较。',
    meta: 'Token · Cost · Trace',
  },
] as const;

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M14 7l5 5-5 5" /></svg>;
}

function clampProgress(value: number) {
  return Math.min(Math.max(value, 0), 1);
}

export function HomeProductScene() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const routingRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (!scene || reducedMotion.matches || !('IntersectionObserver' in window)) {
      return;
    }

    const targets = Array.from(scene.querySelectorAll<HTMLElement>('[data-reveal]'));
    scene.classList.add(styles.motionReady);

    let observer: IntersectionObserver | null = null;
    const frame = window.requestAnimationFrame(() => {
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }

          entry.target.classList.add(styles.isVisible);
          observer?.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.14 });

      targets.forEach((target) => observer?.observe(target));
    });

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      scene.classList.remove(styles.motionReady);
      targets.forEach((target) => target.classList.remove(styles.isVisible));
    };
  }, []);

  useEffect(() => {
    const routing = routingRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktop = window.matchMedia('(min-width: 861px)');

    if (!routing) {
      return;
    }

    let frame = 0;
    let listening = false;

    const updateProgress = () => {
      frame = 0;
      const rect = routing.getBoundingClientRect();
      const stickyViewport = Math.max(window.innerHeight - 56, 1);
      const scrollRange = Math.max(routing.offsetHeight - stickyViewport, 1);
      const progress = clampProgress((56 - rect.top) / scrollRange);
      routing.style.setProperty('--routing-progress', progress.toFixed(4));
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
      routing.style.removeProperty('--routing-progress');
    };

    const start = () => {
      if (listening || reducedMotion.matches || !desktop.matches) {
        return;
      }

      listening = true;
      window.addEventListener('scroll', requestUpdate, { passive: true });
      window.addEventListener('resize', requestUpdate);
      requestUpdate();
    };

    const handlePreferenceChange = () => {
      stop();
      start();
    };

    reducedMotion.addEventListener('change', handlePreferenceChange);
    desktop.addEventListener('change', handlePreferenceChange);
    start();

    return () => {
      reducedMotion.removeEventListener('change', handlePreferenceChange);
      desktop.removeEventListener('change', handlePreferenceChange);
      stop();
    };
  }, []);

  return (
    <div ref={sceneRef} className={styles.scene}>
      <section ref={routingRef} className={styles.routing} id="routing" aria-labelledby="routing-title">
        <div className={styles.routingInner}>
          <header className={styles.copy} data-reveal="left">
            <p className={styles.kicker}>One endpoint / many models</p>
            <h2 id="routing-title">一次请求，抵达更合适的模型。</h2>
            <p className={styles.lead}>
              Nexa 在统一入口后完成协议转换、模型匹配与上游转发。你的应用保持简单，路由过程保持透明。
            </p>
            <div className={styles.endpoint}>
              <span>POST</span>
              <code>/v1/chat/completions</code>
            </div>
            <Link className={styles.textLink} href="/docs">
              阅读接入文档 <ArrowIcon />
            </Link>
          </header>

          <figure className={styles.journey} data-reveal="right">
            <div className={styles.journeyViewport}>
              <Image
                src="/images/marketing/request-journey.webp"
                alt="Nexa 将多路请求汇聚后，再按模型状态分发到不同上游的路由装置"
                width={1600}
                height={1067}
                sizes="(max-width: 860px) 100vw, 62vw"
              />
            </div>
            <figcaption>
              <span><i /> Routing engine active</span>
              <span className={styles.routingProgress} aria-hidden="true"><b /></span>
              <span>实时判断 · 可追踪 · 可切换</span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className={styles.capabilitySection} aria-labelledby="capability-title">
        <div className={styles.sectionHead} data-reveal="up">
          <p className={styles.kicker}>Gateway fundamentals</p>
          <h2 id="capability-title">把复杂留在网关之后。</h2>
        </div>
        <div className={styles.capabilityGrid}>
          {CAPABILITIES.map((item, itemIndex) => (
            <article
              key={item.index}
              className={styles.capability}
              data-reveal="up"
              data-sequence={itemIndex + 1}
            >
              <span className={styles.index}>{item.index}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <code>{item.meta}</code>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.ctaBand}>
        <div data-reveal="left">
          <p className={styles.kicker}>Ready when you are</p>
          <h2>现在，把第一个请求交给 Nexa。</h2>
        </div>
        <nav aria-label="开始使用 Nexa" data-reveal="right" data-sequence="1">
          <Link className={styles.primaryAction} href="/chat">开始对话 <ArrowIcon /></Link>
          <Link className={styles.secondaryAction} href="/models">浏览模型</Link>
        </nav>
      </section>
    </div>
  );
}
