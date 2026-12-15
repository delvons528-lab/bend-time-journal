type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
};

export async function sendEmail({ to, subject, html }: SendEmailInput): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey && process.env.NODE_ENV === "development") {
    console.info(`[dev email]\nTo: ${to}\nSubject: ${subject}\n${html}`);
    return;
  }
  if (!apiKey) throw new Error("RESEND_API_KEY must be configured outside development.");

  const from = process.env.EMAIL_FROM;
  if (!from) throw new Error("EMAIL_FROM must be configured.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!response.ok) {
    throw new Error(`Resend request failed: ${await response.text()}`);
  }
}
