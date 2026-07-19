import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

/**
 * 卡片 / 表面容器。token 化样式来自 tokens.css 的 .card。
 *
 * @example
 * <Card>内容</Card>
 */
export function Card({ children, className, ...rest }: CardProps) {
  return (
    <div
      className={['card', className].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}
