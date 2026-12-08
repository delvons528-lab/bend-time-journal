"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { googleSignInAction, loginAction } from "@/app/(auth)/actions";
import { loginSchema } from "@/lib/validation/schemas";
import type { z } from "zod";

type LoginValues = z.output<typeof loginSchema>;

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const form = useForm<z.input<typeof loginSchema>, unknown, LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", rememberMe: false },
  });

  function onSubmit(values: LoginValues) {
    setServerError("");
    startTransition(async () => {
      const result = await loginAction(values);
      if (!result.ok) {
        setServerError(result.message ?? "We couldn't sign you in.");
        return;
      }
      toast.success("Signed in");
      router.replace(result.redirectTo ?? "/app/dashboard");
      router.refresh();
    });
  }

  return (
    <div className="auth-card auth-card-compact">
      <div className="auth-heading"><span className="auth-icon"><KeyRound size={19} /></span><p className="eyebrow">MEMBER ACCESS</p><h1>Welcome back.</h1><p>Sign in to continue your review.</p></div>
      <form className="auth-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <label className="form-field"><span>Email address</span><input type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={Boolean(form.formState.errors.email)} {...form.register("email")} />{form.formState.errors.email ? <small className="field-error">{form.formState.errors.email.message}</small> : null}</label>
        <label className="form-field"><span>Password</span><span className="password-input"><input type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Your password" aria-invalid={Boolean(form.formState.errors.password)} {...form.register("password")} /><button type="button" className="password-visibility" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span>{form.formState.errors.password ? <small className="field-error">{form.formState.errors.password.message}</small> : null}</label>
        <div className="login-options"><label className="check-field"><input type="checkbox" {...form.register("rememberMe")} /><span>Remember me</span></label><Link href="/forgot-password">Forgot password?</Link></div>
        {serverError ? <p className="form-alert" role="alert">{serverError}</p> : null}
        <button type="submit" className="button button-primary auth-submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}<span aria-hidden="true">↗</span></button>
      </form>
      <div className="auth-divider"><span>or continue with</span></div>
      <form action={googleSignInAction}><button className="button google-button" type="submit" disabled={!googleEnabled}><span className="google-g" aria-hidden="true">G</span>{googleEnabled ? "Google" : "Google sign-in (add keys in .env)"}</button></form>
      <p className="auth-switch">New to Bend Time Journal? <Link href="/register">Create an account</Link></p>
    </div>
  );
}
