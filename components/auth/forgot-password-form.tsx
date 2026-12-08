"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordAction } from "@/app/(auth)/actions";
import { forgotPasswordSchema } from "@/lib/validation/schemas";
import type { z } from "zod";

type ForgotValues = z.output<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [serverError, setServerError] = useState("");
  const form = useForm<z.input<typeof forgotPasswordSchema>, unknown, ForgotValues>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });

  function onSubmit(values: ForgotValues) {
    setMessage("");
    setServerError("");
    startTransition(async () => {
      const result = await forgotPasswordAction(values);
      if (result.ok) setMessage(result.message ?? "If an account exists, we've sent a reset link.");
      else setServerError(result.message ?? "Enter a valid email address.");
    });
  }

  return <div className="auth-card auth-card-compact">
    <div className="auth-heading"><span className="auth-icon"><Mail size={19} /></span><p className="eyebrow">ACCOUNT RECOVERY</p><h1>Reset your password.</h1><p>Enter the email address you used to register.</p></div>
    <form className="auth-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <label className="form-field"><span>Email address</span><input type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={Boolean(form.formState.errors.email)} {...form.register("email")} />{form.formState.errors.email ? <small className="field-error">{form.formState.errors.email.message}</small> : null}</label>
      {serverError ? <p className="form-alert" role="alert">{serverError}</p> : null}
      {message ? <p className="form-success" role="status">{message}</p> : null}
      <button type="submit" className="button button-primary auth-submit" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
    </form>
    <Link className="auth-back-link" href="/login"><ArrowLeft size={14} /> Back to sign in</Link>
  </div>;
}
