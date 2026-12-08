"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetPasswordAction } from "@/app/(auth)/actions";
import { resetPasswordSchema } from "@/lib/validation/schemas";
import type { z } from "zod";

type ResetValues = z.output<typeof resetPasswordSchema>;

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState("");
  const form = useForm<z.input<typeof resetPasswordSchema>, unknown, ResetValues>({ resolver: zodResolver(resetPasswordSchema), defaultValues: { password: "", confirmPassword: "" } });

  function onSubmit(values: ResetValues) {
    setServerError("");
    startTransition(async () => {
      const result = await resetPasswordAction(token, values);
      if (!result.ok) {
        setServerError(result.message ?? "We couldn't update your password.");
        return;
      }
      router.replace(result.redirectTo ?? "/login");
      router.refresh();
    });
  }

  return <div className="auth-card auth-card-compact">
    <div className="auth-heading"><span className="auth-icon"><KeyRound size={19} /></span><p className="eyebrow">SECURE YOUR ACCOUNT</p><h1>Choose a new password.</h1><p>Use at least 8 characters. This reset link expires after one hour.</p></div>
    <form className="auth-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <label className="form-field"><span>New password</span><input type="password" autoComplete="new-password" aria-invalid={Boolean(form.formState.errors.password)} {...form.register("password")} />{form.formState.errors.password ? <small className="field-error">{form.formState.errors.password.message}</small> : null}</label>
      <label className="form-field"><span>Confirm new password</span><input type="password" autoComplete="new-password" aria-invalid={Boolean(form.formState.errors.confirmPassword)} {...form.register("confirmPassword")} />{form.formState.errors.confirmPassword ? <small className="field-error">{form.formState.errors.confirmPassword.message}</small> : null}</label>
      {serverError ? <p className="form-alert" role="alert">{serverError}</p> : null}
      <button type="submit" className="button button-primary auth-submit" disabled={pending}>{pending ? "Updating…" : "Update password"}</button>
    </form>
  </div>;
}
