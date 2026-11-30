import "server-only";

/** E-mail transacional via Resend. Sem RESEND_API_KEY (dev): registra no log do servidor. */
export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<{ delivered: boolean }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY ausente");
    console.info(`[email:dev] para=${to.replace(/(.).+@/, "$1***@")} assunto="${subject}"\n${text}`);
    return { delivered: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "runz <no-reply@runz.club>", to, subject, html, text }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}`);
  return { delivered: true };
}
