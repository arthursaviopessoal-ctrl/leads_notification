// Login simples por senha (um usuário só: o Iago).
//   APP_PASSWORD  a senha do painel (obrigatória quando estiver na internet)
//   AUTH_SECRET   opcional; se não tiver, a chave da sessão sai da própria senha
//                 (trocar a senha desloga todos os aparelhos)

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "leads_sessao";
export const DURACAO_S = 60 * 60 * 24 * 30; // 30 dias

export const senhaConfigurada = () => Boolean(process.env.APP_PASSWORD);

function chave() {
  return process.env.AUTH_SECRET || createHash("sha256").update(`leads-iago:${process.env.APP_PASSWORD ?? ""}`).digest("hex");
}

const assinar = (exp: string) => createHmac("sha256", chave()).update(exp).digest("hex");

export function criarSessao() {
  const exp = String(Math.floor(Date.now() / 1000) + DURACAO_S);
  return `${exp}.${assinar(exp)}`;
}

export function sessaoValida(token?: string) {
  if (!token || !senhaConfigurada()) return false;
  const [exp, assinatura] = token.split(".");
  if (!exp || !assinatura || !/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false;
  const a = Buffer.from(assinatura, "hex");
  const b = Buffer.from(assinar(exp), "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function senhaCerta(tentativa: string) {
  const senha = process.env.APP_PASSWORD;
  if (!senha) return false;
  // compara os hashes pra não vazar nada pelo tempo de resposta
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(tentativa), h(senha));
}
