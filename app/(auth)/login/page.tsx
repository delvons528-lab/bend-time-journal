import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
  return <><LoginForm googleEnabled={googleEnabled} /><p className="auth-legal-note">By signing in, you agree to the <Link href="/terms">Terms</Link>.</p></>;
}
