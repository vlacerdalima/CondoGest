"use client";

import { ChevronDown, ChevronRight, ListChecks, LineChart, MessageSquareQuote, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { RecomendacaoEnergia } from "@/lib/analise/energia";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatarNumero } from "@/lib/formatacao";
import { cn } from "@/lib/utils";
import { faixaKwh, faixaMeses, faixaReais, reais } from "./formato";
import { Termo } from "./glossario";

const ESFORCO = { baixo: "Esforço baixo", medio: "Esforço médio", alto: "Esforço alto" } as const;

const SUMARIO =
  "flex min-h-11 cursor-pointer list-none items-center gap-2.5 px-3.5 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden";

function Dado({ rotulo, children }: { rotulo: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{rotulo}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-foreground">{children}</dd>
    </div>
  );
}

function efeitoNoConsumo(rec: RecomendacaoEnergia) {
  if (rec.economiaMensalKwh) return `${faixaKwh(rec.economiaMensalKwh)}/mês a menos`;
  if (rec.kwhDeslocadosMes) return `Muda de horário ${faixaKwh(rec.kwhDeslocadosMes)}/mês`;
  return "Não muda o consumo: reduz o valor pago";
}

const COLUNAS = "xl:grid xl:grid-cols-[minmax(0,1fr)_16rem_13.5rem_1.25rem] xl:items-center xl:gap-6";

/** Barra mín–máx na escala comum a todas as ações */
function BarraFaixa({ rec, escala }: { rec: RecomendacaoEnergia; escala: number }) {
  const { min, max } = rec.economiaMensalReais;
  const inicio = (min / escala) * 100;
  const largura = Math.max(2, ((max - min) / escala) * 100);
  return (
    <span
      role="img"
      aria-label={`Faixa de ${faixaReais(rec.economiaMensalReais)} por mês, na escala de R$ 0 a ${reais(escala)}`}
      className="relative block h-3 w-full overflow-hidden rounded-full bg-surface-2"
    >
      <span className="absolute inset-y-0 left-0 bg-energy-strong/30" style={{ width: `${inicio}%` }} />
      <span className="absolute inset-y-0 rounded-[3px] bg-[#d99a12]" style={{ left: `${Math.min(inicio, 100 - largura)}%`, width: `${largura}%` }} />
    </span>
  );
}

function Recomendacao({
  rec,
  aberta,
  escala,
  onAlternar,
  onSimular,
}: {
  rec: RecomendacaoEnergia;
  aberta: boolean;
  escala: number;
  onAlternar: () => void;
  onSimular: (id: string) => void;
}) {
  const anual = { min: rec.economiaMensalReais.min * 12, max: rec.economiaMensalReais.max * 12 };
  const semInvestimento = !rec.investimentoReais || rec.investimentoReais.max <= 0;
  const detalhes = `detalhes-${rec.id}`;
  return (
    <li className="border-t border-border first:border-t-0">
      <h3>
        <button
          type="button"
          onClick={onAlternar}
          aria-expanded={aberta}
          aria-controls={detalhes}
          className={cn(
            "relative flex w-full flex-col gap-2.5 px-4 py-4 text-left hover:bg-surface-2/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-6",
            COLUNAS,
          )}
        >
          <span className="flex min-w-0 flex-col gap-2 pr-7 xl:pr-0">
            <span className="flex flex-wrap gap-1.5">
              <Badge className={rec.prioridade === 1 ? "bg-energy-strong text-[#231a00]" : undefined}>Prioridade {rec.prioridade}</Badge>
              <Badge>{ESFORCO[rec.esforco]}</Badge>
              {rec.ucApelido && <Badge tom="primario">{rec.ucApelido.replace(/^.*—\s*/, "")}</Badge>}
            </span>
            <span className="text-[0.9375rem] leading-snug font-bold text-foreground">{rec.titulo}</span>
          </span>
          <span className="order-last xl:order-none">
            <BarraFaixa rec={rec} escala={escala} />
          </span>
          <span className="flex flex-col xl:items-end">
            <span className="text-lg font-extrabold tracking-[-0.015em] whitespace-nowrap text-foreground">
              {faixaReais(rec.economiaMensalReais)}
              <span className="text-xs font-medium tracking-normal text-muted"> /mês</span>
            </span>
            <span className="text-xs font-normal text-muted">{faixaReais(anual)} por ano</span>
          </span>
          <ChevronDown
            className={cn("absolute top-4 right-4 size-4 text-muted transition-transform xl:static", aberta && "rotate-180")}
            aria-hidden
          />
        </button>
      </h3>

      {aberta && (
        <div id={detalhes} className="flex flex-col gap-4 px-4 pt-1 pb-5 sm:px-6">
          <p className="max-w-[84ch] text-sm text-muted">{rec.descricao}</p>
          <p className="flex max-w-[84ch] items-start gap-2.5 rounded-[10px] border border-primary/30 bg-primary-soft px-3.5 py-3 text-sm text-foreground">
            <ListChecks className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>
              <span className="font-bold">Próximo passo: </span>
              {rec.decisao}
            </span>
          </p>
          <dl className="grid grid-cols-2 gap-3.5 rounded-[10px] bg-energy-soft p-3.5 lg:grid-cols-4">
            <Dado rotulo="Consumo (kWh)">{efeitoNoConsumo(rec)}</Dado>
            <Dado rotulo="Investimento">{semInvestimento ? "Sem investimento" : faixaReais(rec.investimentoReais!)}</Dado>
            <Dado rotulo={<Termo id="payback">Retorno</Termo>}>{rec.paybackMeses ? faixaMeses(rec.paybackMeses) : "Imediato"}</Dado>
            <Dado rotulo="Quando aparece na conta">{rec.prazo}</Dado>
          </dl>

          <div className="flex flex-col gap-2">
            <details className="group rounded-lg border border-border" open={rec.prioridade === 1}>
              <summary className={SUMARIO}>
                <MessageSquareQuote className="size-4 shrink-0 text-energy" aria-hidden />
                Explicação em 1 minuto
                <ChevronDown className="ml-auto size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="max-w-[80ch] px-3.5 pb-3.5 text-sm leading-relaxed text-foreground">{rec.explicacao}</p>
            </details>
            <details className="group rounded-lg border border-border">
              <summary className={SUMARIO}>
                <ReceiptText className="size-4 shrink-0 text-energy" aria-hidden />
                Premissas e conta ({rec.premissas.length + 1})
                <ChevronDown className="ml-auto size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="px-3.5 pb-3.5">
                <p className="mb-2 rounded-md bg-surface-2 px-2.5 py-1.5 text-[0.8125rem] text-foreground">
                  <span className="font-semibold">A conta: </span>
                  {rec.calculo}.
                </p>
                <ol className="max-w-[90ch] list-decimal space-y-1.5 pl-4 text-[0.8125rem] leading-relaxed text-muted">
                  {rec.premissas.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ol>
              </div>
            </details>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variante="contorno" className="h-11" onClick={() => onSimular(rec.id)}>
              <LineChart aria-hidden />
              Comprovar antes/depois
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Recomendações em lista expansível, comparáveis na mesma escala */
export function ListaRecomendacoes({
  recomendacoes,
  onSimular,
}: {
  recomendacoes: RecomendacaoEnergia[];
  onSimular: (id: string) => void;
}) {
  // undefined = ainda não mexeu: a primeira fica aberta; null = todas fechadas
  const [escolhida, setEscolhida] = useState<string | null>();
  const abertaId = escolhida === undefined ? recomendacoes[0]?.id : escolhida;
  const escala = Math.max(1, ...recomendacoes.map((r) => r.economiaMensalReais.max));
  return (
    <div className="rounded-xl border border-border bg-surface shadow-[0_1px_2px_rgba(15,31,29,0.04)]">
      <div className={cn("hidden border-b border-border px-6 py-3 text-xs text-muted", COLUNAS)} aria-hidden>
        <span>Ação, em ordem de prioridade</span>
        <span className="flex justify-between">
          {[0, 1, 2, 3].map((i) => (
            <span key={i}>{i === 0 ? "R$ 0" : formatarNumero(Math.round((escala * i) / 3))}</span>
          ))}
        </span>
        <span className="text-right">Economia estimada</span>
        <span />
      </div>
      <ul>
        {recomendacoes.map((r) => (
          <Recomendacao
            key={r.id}
            rec={r}
            escala={escala}
            aberta={r.id === abertaId}
            onAlternar={() => setEscolhida(r.id === abertaId ? null : r.id)}
            onSimular={onSimular}
          />
        ))}
      </ul>
    </div>
  );
}

/** Linha compacta para listas (carteira) */
export function ItemRecomendacao({
  rec,
  condominioNome,
  href,
}: {
  rec: RecomendacaoEnergia;
  condominioNome?: string;
  href: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group flex flex-col gap-2 rounded-lg px-3 py-3 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-primary sm:flex-row sm:items-center sm:gap-4"
      >
        <div className="min-w-0 flex-1">
          {condominioNome && <p className="text-xs font-medium text-muted">{condominioNome}</p>}
          <p className="font-medium text-foreground">{rec.titulo}</p>
          <p className="text-xs text-muted">
            {ESFORCO[rec.esforco]} ·{" "}
            {!rec.investimentoReais || rec.investimentoReais.max <= 0
              ? "sem investimento"
              : `investimento ${faixaReais(rec.investimentoReais)}`}
          </p>
        </div>
        <div className="flex items-center gap-2 sm:text-right">
          <span className="tabular font-semibold whitespace-nowrap text-foreground">
            {faixaReais(rec.economiaMensalReais)}
            <span className="text-xs font-normal text-muted">/mês</span>
          </span>
          <ChevronRight className="size-4 text-muted group-hover:text-foreground" aria-hidden />
        </div>
      </Link>
    </li>
  );
}
