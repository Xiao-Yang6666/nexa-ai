'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthField, passwordStrength } from './AuthField';
import { useRegister, useRegistrationCapabilities } from '../model/account.model';
import { buildRegistrationPayload } from '../model/registration.model';

const STRENGTH_LABEL: Record<0 | 1 | 2 | 3, string> = {
  0: '',
  1: '弱',
  2: '中',
  3: '强',
};

export interface RegisterFormProps {
  onSuccess?: () => void;
  loginHref?: string;
}

function safeNextPath(): string {
  if (typeof window === 'undefined') return '/chat';
  const candidate = new URLSearchParams(window.location.search).get('next');
  return candidate?.startsWith('/') && !candidate.startsWith('//') ? candidate : '/chat';
}

function loginPath(base: string): string {
  const next = safeNextPath();
  return next === '/chat' ? base : `${base}?next=${encodeURIComponent(next)}`;
}

export function RegisterForm({ onSuccess, loginHref = '/login' }: RegisterFormProps) {
  const router = useRouter();
  const capabilities = useRegistrationCapabilities();
  const register = useRegister();

  const usernameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const verificationRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const agreeRef = useRef<HTMLInputElement>(null);

  const [usernameError, setUsernameError] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const [verificationError, setVerificationError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [confirmError, setConfirmError] = useState(false);
  const [agreeError, setAgreeError] = useState(false);
  const [strength, setStrength] = useState<0 | 1 | 2 | 3>(0);
  const [done, setDone] = useState(false);

  if (capabilities.isLoading) {
    return (
      <div role="status">
        <h1 className="auth-title">创建账号</h1>
        <p className="auth-sub">正在确认注册状态…</p>
      </div>
    );
  }

  if (capabilities.isError || !capabilities.data) {
    return (
      <div role="alert">
        <h1 className="auth-title">创建账号</h1>
        <p className="auth-sub">暂时无法确认注册是否开放。</p>
        <button className="btn btn-glow" type="button" onClick={() => capabilities.refetch()}>重试</button>
        <p className="foot">已有账号？<a href={loginPath(loginHref)}>去登录</a></p>
      </div>
    );
  }

  if (!capabilities.data.registerEnabled) {
    return (
      <div>
        <h1 className="auth-title">注册暂未开放</h1>
        <p className="auth-sub">当前仅支持已有账号登录。</p>
        <a className="btn btn-glow" href={loginPath(loginHref)}>返回登录</a>
      </div>
    );
  }

  const emailVerification = capabilities.data.emailVerification;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!capabilities.data?.registerEnabled) return;

    const username = usernameRef.current?.value.trim() ?? '';
    const email = emailRef.current?.value.trim() ?? '';
    const verificationCode = verificationRef.current?.value.trim() ?? '';
    const password = passwordRef.current?.value ?? '';
    const confirm = confirmRef.current?.value ?? '';
    const agreed = agreeRef.current?.checked ?? false;

    const invalidUsername = !username || username.length > 20;
    const invalidEmail = emailVerification && !email;
    const invalidVerification = emailVerification && !verificationCode;
    const invalidPassword = password.length < 8 || password.length > 20;
    const invalidConfirm = !confirm || confirm !== password;

    setUsernameError(invalidUsername);
    setEmailError(invalidEmail);
    setVerificationError(invalidVerification);
    setPasswordError(invalidPassword);
    setConfirmError(invalidConfirm);
    setAgreeError(!agreed);
    if (invalidUsername || invalidEmail || invalidVerification || invalidPassword || invalidConfirm || !agreed) return;

    const payload = buildRegistrationPayload(
      { username, password, email, verificationCode },
      capabilities.data,
    );
    register.mutate(payload, {
      onSuccess: () => {
        setDone(true);
        if (onSuccess) onSuccess();
        else window.setTimeout(() => router.push(loginPath(loginHref)), 900);
      },
    });
  }

  return (
    <form id="regForm" onSubmit={handleSubmit} noValidate>
      <h1 className="auth-title">创建账号</h1>
      <p className="auth-sub">创建 Nexa AI 账号</p>

      <AuthField
        ref={usernameRef}
        id="username"
        label="用户名"
        autoComplete="username"
        placeholder="最多 20 个字符"
        invalid={usernameError}
        onInput={() => setUsernameError(false)}
      />

      {emailVerification ? (
        <>
          <AuthField
            ref={emailRef}
            id="email"
            label="邮箱"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            invalid={emailError}
            onInput={() => setEmailError(false)}
          />
          <AuthField
            ref={verificationRef}
            id="verification-code"
            label="邮箱验证码"
            autoComplete="one-time-code"
            placeholder="输入邮箱验证码"
            invalid={verificationError}
            onInput={() => setVerificationError(false)}
          />
        </>
      ) : null}

      <div className="field">
        <AuthField
          ref={passwordRef}
          id="password"
          label="密码"
          password
          autoComplete="new-password"
          placeholder="8 至 20 位"
          invalid={passwordError}
          onInput={(event) => {
            setPasswordError(false);
            setStrength(passwordStrength((event.target as HTMLInputElement).value));
          }}
        />
        <div className="meter" data-lv={strength}>
          <span className="seg" />
          <span className="seg" />
          <span className="seg" />
        </div>
        <div className="meter-label" data-lv={strength}>
          {strength > 0 ? <>密码强度：<b>{STRENGTH_LABEL[strength]}</b></> : null}
        </div>
      </div>

      <AuthField
        ref={confirmRef}
        id="confirm"
        label="确认密码"
        password
        autoComplete="new-password"
        placeholder="再次输入密码"
        invalid={confirmError}
        onInput={() => setConfirmError(false)}
      />

      <div className="agree">
        <label className={agreeError ? 'check err' : 'check'}>
          <input ref={agreeRef} type="checkbox" onChange={() => setAgreeError(false)} />
          <span className="box">
            <svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-11" /></svg>
          </span>
          我已阅读并同意 <a href="/agreement">《服务协议》</a> 与 <a href="/privacy">《隐私政策》</a>
        </label>
      </div>

      {register.isError ? <p className="form-msg err" role="alert">{register.error.message}</p> : null}
      {done ? <p className="form-msg ok" role="status">注册成功，正在前往登录…</p> : null}

      <button className="btn btn-glow" type="submit" disabled={register.isPending || done}>
        {register.isPending ? '创建中…' : '创建账号'}
      </button>
      <p className="foot">已有账号？<a href={loginPath(loginHref)}>去登录</a></p>
    </form>
  );
}
