import { HomeProductScene } from './HomeProductScene';
import styles from './HomeHero.module.css';

const STARTERS = [
  '帮我梳理今天的工作重点',
  '把这个想法变成可执行方案',
  '解释一段复杂代码',
] as const;

export function HomeHero() {
  return (
    <main className={styles.main}>
      <section className={styles.workspace} id="chat" aria-label="Nexa 实时对话工作台">
        <aside className={styles.introPane}>
          <div className={styles.introMain}>
            <p className={styles.eyebrow}>
              <span className={styles.onlineDot} aria-hidden="true" />
              Live workspace · 浏览器对话
            </p>
            <h1>
              <span>一个入口，</span>
              <span>遇见更合适的 AI。</span>
            </h1>
            <p className={styles.introCopy}>
              当前目录中的模型，共享一个清晰的对话空间。
            </p>
          </div>

          <div className={styles.promptStarters} aria-label="试试这样问">
            <p className={styles.promptLabel}>试试这样问</p>
            {STARTERS.map((prompt) => (
              <a className={styles.promptStarter} key={prompt} href="/chat">
                <span>{prompt}</span>
                <span className={styles.promptArrow} aria-hidden="true">-&gt;</span>
              </a>
            ))}
          </div>
        </aside>

        <HomeProductScene />
      </section>
      <nav className={styles.supportLine} aria-label="继续探索">
        <span>当前目录 · 统一入口</span>
        <a href="/models">查看模型</a>
        <a href="/docs">阅读文档</a>
      </nav>
    </main>
  );
}
