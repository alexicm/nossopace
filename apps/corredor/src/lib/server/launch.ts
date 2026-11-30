import "server-only";

/**
 * Pré-lançamento: em produção o cadastro só abre com banco (DATABASE_URL), e-mail (Resend) e Turnstile configurados.
 * Sem eles o site funciona como vitrine (landing, ranking, guia) e cadastro/login mostram o aviso de abertura.
 */
export const SIGNUP_OPEN =
  process.env.NODE_ENV !== "production" ||
  Boolean(process.env.DATABASE_URL && process.env.RESEND_API_KEY && process.env.TURNSTILE_SECRET_KEY);
