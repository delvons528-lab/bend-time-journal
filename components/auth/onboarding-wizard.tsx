"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CircleHelp, ListChecks, SlidersHorizontal } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { createFirstAccount, createFirstSetup, finishOnboarding, saveOnboardingProfile } from "@/app/(auth)/onboarding-actions";
import { onboardingProfileSchema, playbookSetupSchema, tradingAccountSchema } from "@/lib/validation/schemas";
import { ACCOUNT_TYPES } from "@/types";
import type { z } from "zod";

type ProfileValues = z.output<typeof onboardingProfileSchema>;
type AccountValues = z.output<typeof tradingAccountSchema>;
type SetupValues = z.output<typeof playbookSetupSchema>;

const zones = ["Africa/Nairobi", "UTC", "Europe/London", "America/New_York", "Asia/Tokyo", "Australia/Sydney"];

export function OnboardingWizard({ name, timezone, baseCurrency }: { name: string; timezone: string; baseCurrency: string }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState("");

  const profileForm = useForm<z.input<typeof onboardingProfileSchema>, unknown, ProfileValues>({
    resolver: zodResolver(onboardingProfileSchema),
    defaultValues: { timezone, baseCurrency },
  });
  const accountForm = useForm<z.input<typeof tradingAccountSchema>, unknown, AccountValues>({
    resolver: zodResolver(tradingAccountSchema),
    defaultValues: {
      name: "Main account",
      type: "Personal",
      broker: "",
      startingBalance: 10000,
      dailyDrawdownLimit: 500,
      maxDrawdownLimit: 1000,
      monthlyProfitTarget: 1000,
      currency: baseCurrency,
    },
  });
  const setupForm = useForm<z.input<typeof playbookSetupSchema>, unknown, SetupValues>({
    resolver: zodResolver(playbookSetupSchema),
    defaultValues: {
      name: "London Breakout Retest",
      description: "Trade a clear break of the London range after price returns to test the level.",
      entryCriteria: ["Higher-timeframe direction is clear", "Price retested a planned level", "Risk and target fit the setup"],
    },
  });

  function advance(result: { ok: boolean; message?: string }) {
    if (!result.ok) {
      setFormError(result.message ?? "We couldn't save that step.");
      return false;
    }
    setFormError("");
    return true;
  }

  function saveProfile(values: ProfileValues) {
    startTransition(async () => {
      const result = await saveOnboardingProfile(values);
      if (advance(result)) setStep(2);
    });
  }

  function saveAccount(values: AccountValues) {
    startTransition(async () => {
      const result = await createFirstAccount(values);
      if (advance(result)) setStep(3);
    });
  }

  function saveSetup(values: SetupValues) {
    startTransition(async () => {
      const result = await createFirstSetup(values);
      if (!advance(result)) return;
      toast.success("Your workspace is ready");
      router.replace(result.redirectTo ?? "/app/dashboard");
      router.refresh();
    });
  }

  function skipSetup() {
    startTransition(async () => {
      const result = await finishOnboarding();
      if (!advance(result)) return;
      toast.success("Your workspace is ready");
      router.replace(result.redirectTo ?? "/app/dashboard");
      router.refresh();
    });
  }

  return <div className="onboarding-card">
    <div className="onboarding-heading"><p className="eyebrow">A GOOD PLACE TO START</p><h1>Welcome, {name}.</h1><p>Set up the context you want beside your trade reviews.</p></div>
    <div className="onboarding-progress" aria-label={`Step ${step} of 3`}>
      {["Preferences", "Account", "Playbook"].map((label, index) => {
        const number = index + 1;
        return <div className={`onboarding-step${step === number ? " current" : ""}${step > number ? " completed" : ""}`} key={label}><span>{step > number ? <Check size={13} /> : number}</span><small>{label}</small></div>;
      })}
    </div>

    {step === 1 ? <form className="wizard-form" onSubmit={profileForm.handleSubmit(saveProfile)} noValidate>
      <div className="wizard-section-title"><span><SlidersHorizontal size={17} /></span><div><h2>Trading preferences</h2><p>Set a starting timezone and reporting currency.</p></div></div>
      <label className="form-field"><span>Timezone</span><select {...profileForm.register("timezone")} aria-invalid={Boolean(profileForm.formState.errors.timezone)}>{zones.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}{!zones.includes(timezone) ? <option value={timezone}>{timezone}</option> : null}</select>{profileForm.formState.errors.timezone ? <small className="field-error">{profileForm.formState.errors.timezone.message}</small> : null}</label>
      <label className="form-field"><span>Base currency</span><select {...profileForm.register("baseCurrency")}><option>USD</option><option>EUR</option><option>GBP</option><option>KES</option><option>JPY</option><option>AUD</option><option>CAD</option><option>CHF</option></select><small className="field-hint">Used to summarize accounts that report in other currencies.</small></label>
      {formError ? <p className="form-alert" role="alert">{formError}</p> : null}
      <button className="button button-primary wizard-next" type="submit" disabled={pending}>{pending ? "Saving…" : "Continue"}<ArrowRight size={15} /></button>
    </form> : null}

    {step === 2 ? <form className="wizard-form" onSubmit={accountForm.handleSubmit(saveAccount)} noValidate>
      <div className="wizard-section-title"><span><SlidersHorizontal size={17} /></span><div><h2>Your first account</h2><p>Limits are private to you and can be adjusted later.</p></div></div>
      <div className="form-grid-two">
        <label className="form-field"><span>Account name</span><input {...accountForm.register("name")} placeholder="Main account" />{accountForm.formState.errors.name ? <small className="field-error">{accountForm.formState.errors.name.message}</small> : null}</label>
        <label className="form-field"><span>Account type</span><select {...accountForm.register("type")}>{ACCOUNT_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
        <label className="form-field"><span>Broker <small>(optional)</small></span><input {...accountForm.register("broker")} placeholder="Broker name" /></label>
        <label className="form-field"><span>Currency</span><select {...accountForm.register("currency")}><option>USD</option><option>EUR</option><option>GBP</option><option>KES</option><option>JPY</option><option>AUD</option><option>CAD</option><option>CHF</option></select></label>
        <label className="form-field"><span>Starting balance</span><input type="number" min="0" step="0.01" {...accountForm.register("startingBalance", { valueAsNumber: true })} />{accountForm.formState.errors.startingBalance ? <small className="field-error">{accountForm.formState.errors.startingBalance.message}</small> : null}</label>
        <label className="form-field"><span>Daily drawdown limit</span><input type="number" min="0" step="0.01" {...accountForm.register("dailyDrawdownLimit", { valueAsNumber: true })} />{accountForm.formState.errors.dailyDrawdownLimit ? <small className="field-error">{accountForm.formState.errors.dailyDrawdownLimit.message}</small> : null}</label>
        <label className="form-field"><span>Maximum drawdown limit</span><input type="number" min="0" step="0.01" {...accountForm.register("maxDrawdownLimit", { valueAsNumber: true })} />{accountForm.formState.errors.maxDrawdownLimit ? <small className="field-error">{accountForm.formState.errors.maxDrawdownLimit.message}</small> : null}</label>
        <label className="form-field"><span>Monthly profit target</span><input type="number" min="0" step="0.01" {...accountForm.register("monthlyProfitTarget", { valueAsNumber: true })} />{accountForm.formState.errors.monthlyProfitTarget ? <small className="field-error">{accountForm.formState.errors.monthlyProfitTarget.message}</small> : null}</label>
      </div>
      <div className="wizard-actions"><button type="button" className="button button-secondary" onClick={() => setStep(1)} disabled={pending}><ArrowLeft size={14} /> Back</button><button className="button button-primary wizard-next" type="submit" disabled={pending}>{pending ? "Saving…" : "Continue"}<ArrowRight size={15} /></button></div>
      {formError ? <p className="form-alert" role="alert">{formError}</p> : null}
    </form> : null}

    {step === 3 ? <form className="wizard-form" onSubmit={setupForm.handleSubmit(saveSetup)} noValidate>
      <div className="wizard-section-title"><span><ListChecks size={17} /></span><div><h2>Start a playbook setup?</h2><p>Optional. You can define a checklist for a setup you trade regularly.</p></div></div>
      <label className="form-field"><span>Setup name</span><input {...setupForm.register("name")} />{setupForm.formState.errors.name ? <small className="field-error">{setupForm.formState.errors.name.message}</small> : null}</label>
      <label className="form-field"><span>Short description</span><textarea rows={2} {...setupForm.register("description")} /></label>
      <div className="form-field"><span>Entry criteria</span><div className="criteria-inputs">{[0, 1, 2].map((index) => <label className="criteria-input" key={index}><span className="sr-only">Entry criterion {index + 1}</span><input {...setupForm.register(`entryCriteria.${index}`)} />{setupForm.formState.errors.entryCriteria?.[index] ? <small className="field-error">{setupForm.formState.errors.entryCriteria[index]?.message}</small> : null}</label>)}</div><small className="field-hint">You can reorder these criteria in the playbook later.</small></div>
      {formError ? <p className="form-alert" role="alert">{formError}</p> : null}
      <div className="wizard-actions"><button type="button" className="button button-secondary" onClick={() => setStep(2)} disabled={pending}><ArrowLeft size={14} /> Back</button><button type="button" className="wizard-skip" onClick={skipSetup} disabled={pending}><CircleHelp size={14} /> Skip for now</button><button className="button button-primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Create setup"}<Check size={15} /></button></div>
    </form> : null}
  </div>;
}
