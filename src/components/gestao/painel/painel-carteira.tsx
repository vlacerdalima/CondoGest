"use client";

import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ChevronRight,
  CloudUpload,
  Lightbulb,
  PiggyBank,
  ReceiptText,
  Upload,
  Wallet,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { Badge, SeveridadeBadge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/page-header";
import {
  contasEmAberto,
  economiaPotencial,
  GRUPOS_CATEGORIA,
  resumoDeContas,
  resumoDoCondominio,
  serieMensalPorGrupo,
  ultimasCompetencias,
} from "@/lib/analise/geral";
import {
  ADMINISTRADORA,
  COMPETENCIA_ATUAL,
  CONDOMINIOS,
  DATA_REFERENCIA,
  obterCondominio,
  somarMeses,
  statusDaConta,
} from "@/lib/dados";
import { diferencaEmDias } from "@/lib/dados/referencia";
import { useContasEnviadas } from "@/lib/dados/store";
import {
  formatarCompetencia,
  formatarCompetenciaLonga,
  formatarDataCurta,
  formatarMoeda,
  formatarPercentual,
} from "@/lib/formatacao";
import type { Conta, Insight } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { IconeCategoria } from "../categoria";
import {
  formatarDataPorExtenso,
  formatarFaixaCompacta,
  formatarImpacto,
  formatarMoedaCurta,
  formatarMoedaInteira,
  maiusculaInicial,
} from "../formato";
import { GraficoGastosMensais } from "../grafico-gastos";
import { ROTULOS_TIPO_CONDOMINIO } from "../rotulos";
import { SeloOrigem } from "../selo-origem";
import { useCarteira } from "../use-carteira";
import { Variacao } from "../variacao";

const TOTAL_UNIDADES = CONDOMINIOS.reduce((s, c) => s + c.unidades, 0);
const MES_ANTERIOR = somarMeses(COMPETENCIA_ATUAL, -1);
const MES_ANO_ANTERIOR = somarMeses(COMPETENCIA_ATUAL, -12);

const LINK =
  "inline-flex min-h-11 items-center gap-1.5 self-start rounded text-sm font-bold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function LinkSeta({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn(LINK, "text-primary", className)}>
      {children}
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

function Kpi({
  rotulo,
  icone,
  valor,
  children,
  className,
}: {
  rotulo: string;
  icone: ReactNode;
  valor: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(15,31,29,0.04)]",
        className,
      )}
    >
      <p className="flex items-center gap-2 text-sm opacity-90 [&_svg]:size-4 [&_svg]:shrink-0">
        {icone}
        <span>{rotulo}</span>
      </p>
      <p className="text-[2rem] leading-[1.15] font-extrabold tracking-[-0.03em]">{valor}</p>
      {children}
    </div>
  );
}

/** Linha de uma conta em aberto no bloco de urgência (nada é cortado) */
function LinhaUrgente({ conta }: { conta: Conta }) {
  const status = statusDaConta(conta);
  const condominio = obterCondominio(conta.condominioId);
  const diasAtraso = diferencaEmDias(conta.vencimento, DATA_REFERENCIA);
  return (
    <li className="border-t border-border">
      <Link
        href={`/contas?conta=${encodeURIComponent(conta.id)}`}
        className="flex gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-6"
      >
        <IconeCategoria categoria={conta.categoria} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:gap-3">
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-sm leading-snug font-bold text-foreground">{conta.descricao}</span>
            <span className="text-xs text-muted">
              {condominio && <span className="block font-semibold">{condominio.nome}</span>}
              <span className="block">
                {conta.fornecedor}, {formatarCompetencia(conta.competencia)}
              </span>
            </span>
          </span>
          <span className="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 sm:flex-col sm:items-end">
            <span className="text-[0.9375rem] font-extrabold whitespace-nowrap text-foreground">{formatarMoeda(conta.valor)}</span>
            <span className="flex flex-wrap items-center gap-2">
              <SeloOrigem conta={conta} />
              <span className="text-xs whitespace-nowrap text-muted">{formatarDataCurta(conta.vencimento)}</span>
              {status === "vencida" ? (
                <Badge tom="critico">
                  <AlertOctagon aria-hidden />
                  Vencida há {diasAtraso} {diasAtraso === 1 ? "dia" : "dias"}
                </Badge>
              ) : (
                <StatusBadge status={status} />
              )}
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

function ColunaContas({
  titulo,
  icone,
  total,
  contas,
  vazio,
  rodape,
}: {
  titulo: string;
  icone: ReactNode;
  total: number;
  contas: Conta[];
  vazio: string;
  rodape: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6">
        <h3 className="flex items-center gap-2 text-[0.9375rem] font-bold text-foreground [&_svg]:size-4">
          {icone}
          {titulo}
        </h3>
        <strong className="text-[0.9375rem] text-foreground">{formatarMoedaInteira(total)}</strong>
      </div>
      {contas.length ? (
        <ul>
          {contas.map((c) => (
            <LinhaUrgente key={c.id} conta={c} />
          ))}
        </ul>
      ) : (
        <p className="border-t border-border px-4 py-4 text-sm text-muted sm:px-6">{vazio}</p>
      )}
      <div className="mt-auto flex flex-col border-t border-border px-4 py-2 sm:px-6">{rodape}</div>
    </div>
  );
}

function LinhaInsight({ insight }: { insight: Insight }) {
  const condominio = insight.condominioId ? obterCondominio(insight.condominioId) : undefined;
  const conteudo = (
    <>
      <span className="flex flex-wrap items-center gap-2">
        <SeveridadeBadge severidade={insight.severidade} />
        <span className="text-xs text-muted">{condominio ? condominio.nome : "Carteira"}</span>
      </span>
      <strong className="text-[0.9375rem] leading-snug text-foreground">{insight.titulo}</strong>
      {insight.impactoMensal && (
        <span className="text-[0.8125rem] text-muted">Impacto estimado: {formatarImpacto(insight.impactoMensal)}/mês</span>
      )}
    </>
  );
  const classe = "flex flex-col gap-2 px-4 py-3.5 sm:px-6";
  return (
    <li className="border-t border-border">
      {insight.href ? (
        <Link
          href={insight.href}
          className={cn(classe, "transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary")}
        >
          {conteudo}
        </Link>
      ) : (
        <div className={classe}>{conteudo}</div>
      )}
    </li>
  );
}

export function PainelCarteira() {
  const { contas, insights } = useCarteira();
  const enviadas = useContasEnviadas();

  const resumo = useMemo(() => resumoDeContas(contas, COMPETENCIA_ATUAL, DATA_REFERENCIA, TOTAL_UNIDADES), [contas]);
  const serie = useMemo(() => serieMensalPorGrupo(contas, ultimasCompetencias(12)), [contas]);
  const linhasCondominios = useMemo(
    () =>
      CONDOMINIOS.map((c) => ({
        ...resumoDoCondominio(contas, c),
        alertas: insights.filter((i) => i.condominioId === c.id && (i.severidade === "critico" || i.severidade === "atencao")).length,
      })),
    [contas, insights],
  );
  const emAberto = useMemo(() => contasEmAberto(contas), [contas]);
  const vencidas = emAberto.filter((c) => statusDaConta(c) === "vencida").slice(0, 4);
  const proximas = emAberto.filter((c) => statusDaConta(c) !== "vencida").slice(0, 4);
  const economia = economiaPotencial(insights);
  const recentes = useMemo(
    () => [...enviadas].sort((a, b) => (b.enviadaEm ?? "").localeCompare(a.enviadaEm ?? "")).slice(0, 3),
    [enviadas],
  );

  // Que grupo mais puxou a variação do mês
  const maiorAlta = useMemo(() => {
    const atual = serie.at(-1);
    const anterior = serie.at(-2);
    if (!atual || !anterior) return undefined;
    const difs = GRUPOS_CATEGORIA.map((g) => ({ g, dif: (atual[g.id] as number) - (anterior[g.id] as number) })).sort(
      (a, b) => Math.abs(b.dif) - Math.abs(a.dif),
    );
    const top = difs[0];
    if (!top || Math.abs(top.dif) < 1) return undefined;
    const tem13 = top.g.id === "pessoal" && contas.some((c) => c.competencia === COMPETENCIA_ATUAL && c.descricao.startsWith("13º"));
    return { ...top, tem13 };
  }, [serie, contas]);

  const primeiroNome = ADMINISTRADORA.gestor.nome.split(" ")[0];
  const dataExtenso = formatarDataPorExtenso(DATA_REFERENCIA);
  const temVencidas = resumo.vencidas.quantidade > 0;

  // As contas vencidas já aparecem no topo: aqui entram os demais alertas
  const destaques = insights.filter((i) => !i.id.startsWith("geral-vencida-")).slice(0, 2);
  const insightsVencidas = insights.filter((i) => i.id.startsWith("geral-vencida-")).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-1">
          <p className="text-[0.8125rem] text-muted">{maiusculaInicial(dataExtenso)}</p>
          <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
            Olá, {primeiroNome}
          </h1>
          <p className="max-w-[68ch] text-[0.9375rem] text-muted">
            Este é o resumo da carteira da {ADMINISTRADORA.nome}: {CONDOMINIOS.length} condomínios e {TOTAL_UNIDADES} unidades.
            Valores de <strong className="text-foreground">{formatarCompetenciaLonga(COMPETENCIA_ATUAL)}</strong>.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <ButtonLink href="/contas" variante="contorno" className="h-11">
            <ReceiptText aria-hidden />
            Ver contas
          </ButtonLink>
          <ButtonLink href="/contas/enviar" className="h-11">
            <Upload aria-hidden />
            Enviar conta
          </ButtonLink>
        </div>
      </header>

      {/* Urgência: o que vence e o que já venceu */}
      <section aria-labelledby="urgencia" className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_1px_2px_rgba(15,31,29,0.04)]">
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6",
            temVencidas ? "bg-critical-soft" : "bg-primary-soft",
          )}
        >
          <div className="flex flex-[1_1_28rem] gap-3.5">
            {temVencidas ? (
              <AlertOctagon className="mt-0.5 size-6 shrink-0 text-critical" aria-hidden />
            ) : (
              <CalendarClock className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden />
            )}
            <div className="flex flex-col gap-1">
              <h2 id="urgencia" className="text-xl leading-tight font-extrabold tracking-[-0.015em] text-foreground sm:text-2xl">
                {temVencidas
                  ? `${resumo.vencidas.quantidade} ${resumo.vencidas.quantidade === 1 ? "conta vencida" : "contas vencidas"} sem pagamento`
                  : "Nenhuma conta vencida"}
              </h2>
              <p className="text-sm text-foreground">
                {temVencidas ? (
                  <>
                    <strong>{formatarMoeda(resumo.vencidas.valor)}.</strong> Evite multa, juros e corte de fornecimento.
                  </>
                ) : (
                  "Acompanhe abaixo o que vence nos próximos dias."
                )}
              </p>
            </div>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-6">
            <p className="flex flex-col text-foreground sm:items-end">
              <span className="text-[0.8125rem]">Para pagar agora</span>
              <strong className="text-[1.75rem] leading-tight tracking-[-0.025em]">
                {formatarMoedaInteira(resumo.vencidas.valor + resumo.vencendo.valor)}
              </strong>
            </p>
            {temVencidas && (
              <ButtonLink href="/contas?status=vencida" variante="perigo" className="h-11">
                Ver vencidas
                <ArrowRight aria-hidden />
              </ButtonLink>
            )}
          </div>
        </div>
        <div className="grid gap-px border-t border-border bg-border xl:grid-cols-2">
          <ColunaContas
            titulo={`${resumo.vencidas.quantidade} ${resumo.vencidas.quantidade === 1 ? "vencida" : "vencidas"}`}
            icone={<AlertOctagon className={temVencidas ? "text-critical" : "text-subtle"} aria-hidden />}
            total={resumo.vencidas.valor}
            contas={vencidas}
            vazio="Nada em atraso."
            rodape={
              <LinkSeta href={temVencidas ? "/contas?status=vencida" : "/contas?status=vence_em_breve"}>Ver contas</LinkSeta>
            }
          />
          <ColunaContas
            titulo={`${resumo.vencendo.quantidade} vencem em 7 dias`}
            icone={<AlertTriangle className="text-warn" aria-hidden />}
            total={resumo.vencendo.valor}
            contas={proximas}
            vazio="Não há outras contas em aberto."
            rodape={<LinkSeta href="/contas?status=em_aberto">Ver todas as {resumo.emAberto.quantidade} contas em aberto</LinkSeta>}
          />
        </div>
      </section>

      {/* KPIs */}
      <div className="grid gap-4 text-foreground sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
        <Kpi
          rotulo={`Gasto total em ${formatarCompetencia(COMPETENCIA_ATUAL)}`}
          icone={<Wallet aria-hidden />}
          valor={formatarMoedaInteira(resumo.gastoMes)}
          className="order-3 xl:order-1"
        >
          <p className="flex flex-wrap gap-x-3.5 gap-y-1">
            <Variacao valor={resumo.variacaoMes} rotulo={`vs. ${formatarCompetencia(MES_ANTERIOR)}`} className="text-[0.8125rem]" />
            <Variacao valor={resumo.variacaoAno} rotulo={`vs. ${formatarCompetencia(MES_ANO_ANTERIOR)}`} className="text-[0.8125rem]" />
          </p>
          {maiorAlta && (
            <p className="text-[0.8125rem] text-muted">
              {maiorAlta.dif > 0 ? "Maior alta" : "Maior queda"}: {maiorAlta.g.rotulo} ({maiorAlta.dif > 0 ? "+" : ""}
              {formatarMoedaCurta(maiorAlta.dif)}){maiorAlta.tem13 && " — inclui o 13º salário"}
            </p>
          )}
        </Kpi>

        <Kpi
          rotulo={`Energia em ${formatarCompetencia(COMPETENCIA_ATUAL)}`}
          icone={<Zap className="text-energy" aria-hidden />}
          valor={formatarMoedaInteira(resumo.energiaMes)}
          className="order-2 bg-energy-soft"
        >
          <p>
            <Variacao
              valor={resumo.energiaMesAnterior ? (resumo.energiaMes / resumo.energiaMesAnterior - 1) * 100 : undefined}
              rotulo={`vs. ${formatarCompetencia(MES_ANTERIOR)}`}
              className="text-[0.8125rem]"
            />
          </p>
          <p className="flex items-center gap-2.5 text-[0.8125rem]">
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface" aria-hidden>
              <span className="block h-full rounded-full bg-energy-mark" style={{ width: `${Math.min(100, resumo.participacaoEnergia)}%` }} />
            </span>
            <strong>{formatarPercentual(resumo.participacaoEnergia)}</strong>
            <span className="text-muted">do gasto total</span>
          </p>
          <LinkSeta href="/energia" className="mt-auto">
            Ver análise de energia
          </LinkSeta>
        </Kpi>

        <Kpi
          rotulo="Economia potencial"
          icone={<PiggyBank className="text-energy-strong" aria-hidden />}
          valor={
            economia.quantidade ? (
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-energy-strong">{formatarFaixaCompacta(economia)}</span>
                <span className="text-sm font-normal tracking-normal text-hero-muted">/mês</span>
              </span>
            ) : (
              "—"
            )
          }
          className="order-1 border-hero-border bg-hero text-hero-foreground sm:col-span-2 xl:order-3 xl:col-span-1"
        >
          <p className="text-[0.8125rem] text-hero-muted">
            Soma do impacto estimado de {economia.quantidade} {economia.quantidade === 1 ? "insight" : "insights"} — o que dá para
            economizar agindo neles.
          </p>
          <LinkSeta href="/insights" className="mt-auto text-hero-foreground focus-visible:outline-hero-foreground">
            Ver insights
          </LinkSeta>
        </Kpi>
      </div>

      {/* Gráfico + insights */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] [&>*]:min-w-0">
        <Card>
          <CardContent>
            <GraficoGastosMensais
              dados={serie}
              altura={310}
              rotuloAcessivel="Gastos mensais da carteira por categoria, últimos 12 meses"
              cabecalho={
                <div>
                  <h2 className="text-[1.05rem] font-extrabold text-foreground">Gastos dos últimos 12 meses</h2>
                  <p className="mt-0.5 text-[0.8125rem] text-muted">
                    Soma da carteira por categoria, de {formatarCompetencia(ultimasCompetencias(12)[0])} a{" "}
                    {formatarCompetencia(COMPETENCIA_ATUAL)}
                  </p>
                </div>
              }
            />
          </CardContent>
        </Card>

        <Card className="flex flex-col overflow-hidden">
          <CardHeader
            className="pb-4"
            titulo="Principais insights"
            descricao="O que pede atenção primeiro"
            icone={<Lightbulb className="size-5" aria-hidden />}
          />
          {insights.length === 0 ? (
            <CardContent>
              <EmptyState titulo="Nenhum alerta por aqui" descricao="Quando algo fugir do normal, aparece aqui." />
            </CardContent>
          ) : (
            <>
              <ul>
                {destaques.map((i) => (
                  <LinhaInsight key={i.id} insight={i} />
                ))}
              </ul>
              {insightsVencidas > 0 && (
                <p className="border-t border-border px-4 py-3.5 text-[0.8125rem] text-muted sm:px-6">
                  {insightsVencidas === 1
                    ? "Há 1 insight crítico de conta vencida, mostrada no topo do painel."
                    : `Há ${insightsVencidas} insights críticos de contas vencidas, mostradas no topo do painel.`}
                </p>
              )}
            </>
          )}
          <CardFooter className="mt-auto py-1">
            <LinkSeta href="/insights">Ver todos os {insights.length} insights</LinkSeta>
          </CardFooter>
        </Card>
      </div>

      {/* Condomínios */}
      <Card className="overflow-hidden">
        <CardHeader
          className="pb-4"
          titulo="Condomínios da carteira"
          descricao={`Gasto de ${formatarCompetencia(COMPETENCIA_ATUAL)}, comparado com ${formatarCompetencia(MES_ANTERIOR)}`}
          acoes={
            <LinkSeta href="/condominios">Ver todos</LinkSeta>
          }
        />
        <CardContent className="border-t border-border p-0 sm:p-0">
          {/* Tabela (telas médias e grandes) */}
          <div className="relative hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] text-sm">
              <caption className="sr-only">Resumo por condomínio</caption>
              <thead>
                <tr className="border-b border-border text-xs text-muted">
                  <th scope="col" className="py-2.5 pr-3 pl-6 text-left font-semibold">
                    Condomínio
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                    Gasto no mês
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                    Variação
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                    Por unidade
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                    Energia
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-center font-semibold">
                    Alertas
                  </th>
                  <th scope="col" className="w-10 px-3 py-2">
                    <span className="sr-only">Abrir</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {linhasCondominios.map((l) => (
                  <tr key={l.condominio.id} className="transition-colors hover:bg-surface-2/60">
                    <td className="py-3.5 pr-3 pl-6">
                      <div className="flex items-start gap-3">
                        <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: `var(--chart-${l.condominio.corSerie})` }} />
                        <div className="min-w-0">
                          <Link href={`/condominios/${l.condominio.slug}`} className="font-bold text-foreground hover:text-primary hover:underline">
                            {l.condominio.nome}
                          </Link>
                          <p className="text-xs text-muted">
                            {ROTULOS_TIPO_CONDOMINIO[l.condominio.tipo]} · {l.condominio.unidades} unidades
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="tabular px-3 py-3 text-right font-bold text-foreground">{formatarMoedaInteira(l.gastoMes)}</td>
                    <td className="px-3 py-3 text-right">
                      <Variacao valor={l.variacaoMes} className="text-sm [&>span]:font-bold" />
                    </td>
                    <td className="tabular px-3 py-3 text-right text-foreground">{formatarMoedaInteira(l.porUnidadeMes)}</td>
                    <td className="px-3 py-3 text-right">
                      <span className="tabular block text-foreground">{formatarMoedaInteira(l.energiaMes)}</span>
                      <span className="tabular text-xs text-muted">{formatarPercentual(l.participacaoEnergia)} do total</span>
                    </td>
                    <td className="px-3 py-3 text-center">
                      {l.alertas > 0 ? (
                        <Badge tom="atencao">
                          <AlertTriangle aria-hidden />
                          {l.alertas} {l.alertas === 1 ? "alerta" : "alertas"}
                        </Badge>
                      ) : (
                        <span className="text-xs text-subtle">Nenhum</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        href={`/condominios/${l.condominio.slug}`}
                        className="inline-flex size-8 items-center justify-center rounded-lg text-subtle hover:bg-surface-2 hover:text-primary"
                        aria-label={`Abrir ${l.condominio.nome}`}
                      >
                        <ChevronRight className="size-4" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cartões (celular) */}
          <ul className="divide-y divide-border md:hidden">
            {linhasCondominios.map((l) => (
              <li key={l.condominio.id}>
                <Link href={`/condominios/${l.condominio.slug}`} className="flex items-start gap-3 px-4 py-3.5 hover:bg-surface-2">
                  <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: `var(--chart-${l.condominio.corSerie})` }} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-bold text-foreground">{l.condominio.nome}</span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-muted">
                      <strong className="text-foreground">{formatarMoedaInteira(l.gastoMes)}</strong>
                      <Variacao valor={l.variacaoMes} />
                      <span>{formatarMoedaInteira(l.porUnidadeMes)} por unidade</span>
                    </span>
                    <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                      <span>
                        Energia {formatarMoedaInteira(l.energiaMes)} ({formatarPercentual(l.participacaoEnergia)})
                      </span>
                      {l.alertas > 0 && (
                        <Badge tom="atencao">
                          <AlertTriangle aria-hidden />
                          {l.alertas} {l.alertas === 1 ? "alerta" : "alertas"}
                        </Badge>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Envio de contas */}
      <section aria-labelledby="envio" className="flex flex-wrap items-center gap-4 rounded-xl bg-primary-soft p-4 sm:p-6">
        <div className="flex flex-[1_1_24rem] gap-4">
          <CloudUpload className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 id="envio" className="text-lg font-extrabold text-foreground">
              Recebeu uma conta nova?
            </h2>
            <p className="mt-0.5 text-[0.9375rem] text-foreground">
              Arraste o PDF ou a foto da conta: o CondoGest lê os dados, você confere e o painel se atualiza na hora.
            </p>
            {recentes.length === 0 ? (
              <p className="mt-1.5 text-[0.8125rem] text-muted">Enviadas recentemente: você ainda não enviou contas por aqui.</p>
            ) : (
              <>
                <p className="mt-3 text-[0.8125rem] font-semibold text-muted">Enviadas recentemente</p>
                <ul className="mt-1 divide-y divide-border rounded-lg bg-surface px-3">
                  {recentes.map((c) => (
                    <li key={c.id}>
                      <Link href={`/contas?conta=${encodeURIComponent(c.id)}`} className="group flex items-center justify-between gap-3 py-2">
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-foreground group-hover:text-primary">{c.descricao}</span>
                          <span className="block text-xs text-muted">
                            {CONDOMINIOS.find((x) => x.id === c.condominioId)?.nome} · {formatarCompetencia(c.competencia)}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm text-foreground">{formatarMoeda(c.valor)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <LinkSeta href="/contas?origem=envio">Ver todas as enviadas ({enviadas.length})</LinkSeta>
              </>
            )}
          </div>
        </div>
        <ButtonLink href="/contas/enviar" tamanho="lg" className="w-full sm:w-auto">
          <Upload aria-hidden />
          Enviar conta
        </ButtonLink>
      </section>
    </div>
  );
}
