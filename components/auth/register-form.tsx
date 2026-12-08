"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, UserRoundPlus } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { registerAction } from "@/app/(auth)/actions";
import { registerSchema } from "@/lib/validation/schemas";
import type { z } from "zod";

type RegisterValues = z.output<typeof registerSchema>;

function passwordScore(value: string) {
  return [value.length >= 8, value.length >= 12, /[A-Z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value)].filter(Boolean).length;
}

export function RegisterForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState("");
  const form = useForm<z.input<typeof registerSchema>, unknown, RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "", acceptedTerms: false },
  });
  const password = useWatch({ control: form.control, name: "password" });
  const strength = passwordScore(password ?? "");
  const strengthLabel = ["Add a password", "Very short", "Could be stronger", "Fair", "Good", "Strong"][strength];

  function onSubmit(values: RegisterValues) {
    setServerError("");
    startTransition(async () => {
      const result = await registerAction(values);
      if (!result.ok) {
        setServerError(result.message ?? "We couldn't create the account.");
        return;
      }
      if (result.message) toast.message(result.message);
      router.push(result.redirectTo ?? "/onboarding");
      router.refresh();
    });
  }

  return (
    <div className="auth-card">
      <div className="auth-heading"><span className="auth-icon"><UserRoundPlus size={19} /></span><p className="eyebrow">START WITH A CLEAR RECORD</p><h1>Create your account.</h1><p>Set up your journal in a few short steps.</p></div>
      <form className="auth-form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <label className="form-field"><span>Name</span><input autoComplete="name" placeholder="Your name" aria-invalid={Boolean(form.formState.errors.name)} {...form.register("name")} />{form.formState.errors.name ? <small className="field-error">{form.formState.errors.name.message}</small> : null}</label>
        <label className="form-field"><span>Email address</span><input type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={Boolean(form.formState.errors.email)} {...form.register("email")} />{form.formState.errors.email ? <small className="field-error">{form.formState.errors.email.message}</small> : null}</label>
        <label className="form-field"><span>Password</span><span className="password-input"><input type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="At least 8 characters" aria-invalid={Boolean(form.formState.errors.password)} {...form.register("password")} /><button type="button" className="password-visibility" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span>{form.formState.errors.password ? <small className="field-error">{form.formState.errors.password.message}</small> : <div className="password-strength" aria-live="polite"><span className={`strength-meter strength-${strength}`}><i /><i /><i /><i /><i /></span><small>{strengthLabel}</small></div>}</label>
        <label className="form-field"><span>Confirm password</span><input type="password" autoComplete="new-password" placeholder="Enter it again" aria-invalid={Boolean(form.formState.errors.confirmPassword)} {...form.register("confirmPassword")} />{form.formState.errors.confirmPassword ? <small className="field-error">{form.formState.errors.confirmPassword.message}</small> : null}</label>
        <label className="check-field terms-check"><input type="checkbox" {...form.register("acceptedTerms")} /><span>I agree to the <Link href="/terms">Terms</Link> and have read the <Link href="/privacy">Privacy notice</Link>.</span></label>
        {form.formState.errors.acceptedTerms ? <small className="field-error">{form.formState.errors.acceptedTerms.message}</small> : null}
        {serverError ? <p className="form-alert" role="alert">{serverError}</p> : null}
        <button type="submit" className="button button-primary auth-submit" disabled={pending}>{pending ? "Creating account…" : "Create account"}<span aria-hidden="true">↗</span></button>
      </form>
      <p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p>
    </div>
  );
}
