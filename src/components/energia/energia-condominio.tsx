"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  CalendarRange,
  Flag,
  Gauge,
  Info,
  Lightbulb,
  PlugZap,
  Presentation,
  Receipt,
  Scale,
  Upload,
  Users,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Variacao } from "@/components/gestao/variacao";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/page-header";
import { Stat } from "@/components/ui/stat";
import {
  analisarCondominio,
  calcularLinhaDeBase,
  competenciasEntre,
  linhaDeBaseAjustada,
  resumirBandeiras,
  soma,
  somarEconomias,
  type AnaliseEnergiaCondominio,
  type AnaliseUc,
  type PontoAvaliado,
  type PontoSerie,
  type RecomendacaoEnergia,
  type ResumoBandeiras,
} from "@/lib/analise/energia";
import { obterCondominio } from "@/lib/dados";
import { somarMeses } from "@/lib/dados/referencia";
import { useContas } from "@/lib/dados/store";
import {
  formatarCompetencia,
  formatarKw,
  formatarMoeda,
  formatarNumero,
  formatarNumero1,
  formatarTarifa,
} from "@/lib/formatacao";
import { cn } from "@/lib/utils";
import { ListaRecomendacoes } from "./cartao-recomendacao";
import { Comprovacao } from "./comprovacao";
import { corSerie, faixaReais, pct, reais } from "./formato";
import { CardGlossario, Termo } from "./glossario";
import {
  GraficoConsumo,
  GraficoCustoEmpilhado,
  GraficoDemanda,
  GraficoMercadoLivre,
  type LinhaConsumo,
  type LinhaEmpilhada,
} from "./graficos-energia";
import { ImpactoBandeiras, PontaForaPonta, SeloBandeira } from "./secoes-energia";

/* ------------------------------------------------------------------ */
/* KPIs de uma seleção (todas as contas ou uma UC)                     */
/* ------------------------------------------------------------------ */

function kpisDaSelecao(serie: PontoSerie[], avaliacao: PontoAvaliado[], ate?: string) {
  const completos = serie.filter((p) => p.completo && p.kwh > 0 && (!ate || p.competencia <= ate));
  const p = completos[completos.length - 1];
  if (!p) return null;
  const anomalos = new Set(avaliacao.filter((a) => a.status === "alta" || a.status === "queda").map((a) => a.competencia));
  const linha = calcularLinhaDeBase(
    serie.map((x) => ({ competencia: x.competencia, valor: x.kwhDia, ocupadas: x.ocupadas, anomalo: anomalos.has(x.competencia) })),
    p.competencia,
  );
  const anteriores = completos.filter((x) => x.competencia < p.competencia && x.competencia >= somarMeses(p.competencia, -12));
  const custoMedio = anteriores.length ? soma(anteriores.map((x) => x.custo)) / anteriores.length : undefined;
  const base = linha ? linhaDeBaseAjustada(linha, p.ocupadas) : undefined;
  return {
    ponto: p,
    linha,
    baseAjustada: base,
    variacaoBase: base ? (p.kwhDia / base - 1) * 100 : undefined,
    custoMedio,
    variacaoCusto: custoMedio ? (p.custo / custoMedio - 1) * 100 : undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Peças                                                               */
/* ------------------------------------------------------------------ */

function SeletorUc({
  analise,
  valor,
  onChange,
  corTotal,
  corDaUc,
}: {
  analise: AnaliseEnergiaCondominio;
  valor: string;
  onChange: (v: string) => void;
  corTotal: string;
  corDaUc: (ucId?: string) => string;
}) {
  const ucs = analise.ucs.filter((u) => u.meses.length);
  if (ucs.length <= 1) return null;
  const opcoes = [
    { id: "todas", titulo: "Todas as contas", sub: `${ucs.length} contas somadas`, cor: corTotal },
    ...ucs.map((u) => ({ id: u.uc.id, titulo: u.uc.apelido, sub: u.descricao, cor: corDaUc(u.uc.id) })),
  ];
  return (
    <div role="radiogroup" aria-label="Conta de energia" className="flex gap-1 overflow-x-auto rounded-xl bg-surface-2 p-1">
      {opcoes.map((o) => {
        const ativo = valor === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => onChange(o.id)}
            className={cn(
              "flex min-h-11 flex-[1_0_auto] items-center gap-2.5 rounded-lg px-3.5 py-1 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
              ativo ? "bg-surface shadow-[inset_0_0_0_1px_var(--primary)]" : "hover:bg-surface/60",
            )}
          >
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: o.cor }} aria-hidden />
            <span className="whitespace-nowrap">
              <span className="block text-[0.8125rem] font-bold text-foreground">{o.titulo}</span>
              <span className="block text-[0.6875rem] text-muted">{o.sub}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Medidor({ usado, total }: { usado: number; total: number }) {
  const parte = total > 0 ? Math.min(1, usado / total) : 0;
  return (
    <div className="mt-1 h-2 w-full rounded-full bg-energy-soft" role="img" aria-label={`${pct(parte)} da demanda contratada usada no pico`}>
      <div className="h-full rounded-full bg-energy-mark" style={{ width: `${parte * 100}%` }} />
    </div>
  );
}

function Secao({ id, titulo, descricao, icone, children, acoes }: {
  id?: string;
  titulo: React.ReactNode;
  descricao?: React.ReactNode;
  icone?: React.ReactNode;
  children: React.ReactNode;
  acoes?: React.ReactNode;
}) {
  return (
    <Card id={id} className="min-w-0">
      <CardHeader nivel="h3" titulo={titulo} descricao={descricao} icone={icone} acoes={acoes} />
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** Margem para o título não ficar atrás da barra fixa (conta + atalhos) */
const ALVO = "scroll-mt-48 lg:scroll-mt-36";

function Bloco({ id, titulo, descricao, children }: { id: string; titulo: string; descricao: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`titulo-${id}`} className={cn("flex flex-col gap-4", ALVO)}>
      <div>
        <h2 id={`titulo-${id}`} className="text-[1.375rem] font-extrabold tracking-[-0.015em] text-foreground sm:text-2xl">
          {titulo}
        </h2>
        <p className="max-w-[68ch] text-sm text-muted">{descricao}</p>
      </div>
      {children}
    </section>
  );
}

function prazoNaConta(prazo: string) {
  if (/^imediato/i.test(prazo)) return "Aparece de imediato";
  const texto = prazo.charAt(0).toLowerCase() + prazo.slice(1);
  return /^(na|no|em) /.test(texto) ? `Aparece ${texto}` : `Aparece em ${texto}`;
}

/** Bloco escuro de abertura: quanto dá para economizar e qual é a primeira ação */
function DestaqueEconomia({
  economia,
  recomendacoes,
}: {
  economia: { min: number; max: number };
  recomendacoes: RecomendacaoEnergia[];
}) {
  const primeira = recomendacoes[0];
  const parteMinima = economia.max > 0 ? Math.min(100, (economia.min / economia.max) * 100) : 0;
  const semInvestimento = !primeira.investimentoReais || primeira.investimentoReais.max <= 0;
  return (
    <section
      aria-label="Economia potencial"
      className="flex flex-col gap-6 rounded-2xl border border-hero-border bg-hero p-4 text-hero-foreground sm:p-7 xl:flex-row xl:items-center xl:gap-8"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-3.5">
        <p className="text-[0.9375rem] font-semibold text-hero-muted">
          Economia potencial identificada em {recomendacoes.length} {recomendacoes.length === 1 ? "ação" : "ações"}
        </p>
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-[2rem] leading-[1.1] font-extrabold tracking-[-0.035em] text-energy-strong sm:text-[3.375rem]">
            {faixaReais(economia)}
          </span>
          <span className="text-base text-hero-muted">por mês</span>
        </p>
        <div className="flex flex-col gap-1.5">
          <div
            role="img"
            aria-label={`Faixa de economia: do mínimo de ${reais(economia.min)} ao máximo de ${reais(economia.max)} por mês`}
            className="flex h-3.5 overflow-hidden rounded-full bg-hero-track"
          >
            <span className="bg-energy-strong" style={{ width: `${parteMinima}%` }} />
            <span
              className="flex-1"
              style={{ background: "repeating-linear-gradient(135deg, var(--energy-strong) 0 3px, transparent 3px 8px)" }}
            />
          </div>
          <div className="flex justify-between gap-2 text-xs text-hero-muted" aria-hidden>
            <span>R$ 0</span>
            <span>mínimo {reais(economia.min)}</span>
            <span>máximo {reais(economia.max)}</span>
          </div>
        </div>
        <p className="text-[0.8125rem] text-hero-muted">
          É uma faixa de estimativa. As premissas de cada ação podem ser abertas nas recomendações.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 text-foreground sm:p-5 xl:w-[22rem] xl:shrink-0">
        <p className="text-[0.8125rem] font-semibold text-muted">Primeira ação</p>
        <p className="text-lg leading-snug font-bold">{primeira.titulo}</p>
        <p className="text-2xl font-extrabold tracking-[-0.02em]">
          {faixaReais(primeira.economiaMensalReais)}
          <span className="text-sm font-medium tracking-normal text-muted"> /mês</span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          <Badge>Esforço {primeira.esforco === "medio" ? "médio" : primeira.esforco}</Badge>
          <Badge>{semInvestimento ? "Sem investimento" : `Investimento ${faixaReais(primeira.investimentoReais!)}`}</Badge>
          <Badge className="whitespace-normal">{prazoNaConta(primeira.prazo)}</Badge>
        </div>
        <a
          href="#recomendacoes"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Ver recomendações
          <ArrowDown className="size-4" aria-hidden />
        </a>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Contrato e tarifa (uma análise por vez)                             */
/* ------------------------------------------------------------------ */

interface Aba {
  id: string;
  rotulo: string;
  icone: React.ReactNode;
  numero: string;
  legenda: string;
  conteudo: React.ReactNode;
}

function AbasContrato(dados: Parameters<typeof montarAbas>[0]) {
  const abas = montarAbas(dados);
  const [escolhida, setEscolhida] = useState<string>();
  const ativa = abas.find((a) => a.id === escolhida) ?? abas[0];

  const aoTeclar = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const i = (abas.indexOf(ativa) + passo + abas.length) % abas.length;
    setEscolhida(abas[i].id);
    document.getElementById(`aba-${abas[i].id}`)?.focus();
  };

  return (
    <>
      <div
        role="tablist"
        aria-label="Análises do contrato"
        onKeyDown={aoTeclar}
        className="grid grid-cols-2 gap-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none"
      >
        {abas.map((a) => {
          const selecionada = a.id === ativa.id;
          return (
            <button
              key={a.id}
              id={`aba-${a.id}`}
              type="button"
              role="tab"
              aria-selected={selecionada}
              aria-controls="painel-contrato"
              tabIndex={selecionada ? 0 : -1}
              onClick={() => setEscolhida(a.id)}
              className={cn(
                "flex min-w-0 flex-col items-start gap-1 rounded-xl border p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-4",
                selecionada
                  ? "border-primary bg-primary-soft shadow-[inset_0_0_0_1px_var(--primary)]"
                  : "border-border bg-surface hover:bg-surface-2",
              )}
            >
              <span className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-muted [&_svg]:size-4">
                {a.icone}
                {a.rotulo}
              </span>
              <span className="text-xl font-extrabold tracking-[-0.02em] text-foreground sm:text-2xl">{a.numero}</span>
              <span className="text-xs text-muted">{a.legenda}</span>
            </button>
          );
        })}
      </div>
      <div id="painel-contrato" role="tabpanel" aria-labelledby={`aba-${ativa.id}`} className="flex min-w-0 flex-col gap-4">
        {ativa.conteudo}
      </div>
    </>
  );
}

function resumoDemanda(u: AnaliseUc) {
  const meses = u.meses.slice(-12);
  const medidas = meses.map((m) => m.demandaMedidaKw).filter((v): v is number => v !== undefined);
  const contratada = [...meses].reverse().find((m) => m.demandaContratadaKw)?.demandaContratadaKw;
  const maior = medidas.length ? Math.max(...medidas) : undefined;
  const media = medidas.length ? soma(medidas) / medidas.length : undefined;
  const ociosaKw = contratada && media !== undefined ? Math.max(0, contratada - media) : 0;
  return { contratada, maior, ociosaKw, custoOcioso: u.tarifas.demanda ? ociosaKw * u.tarifas.demanda : undefined };
}

function temAnaliseDePonta(u: AnaliseUc) {
  const janela = u.janela.length ? u.janela : u.meses.slice(-12);
  return u.tarifas.ponta !== undefined && u.tarifas.foraPonta !== undefined && janela.some((m) => m.pontaKwh !== undefined);
}

const multaReativo = (u: AnaliseUc) => soma(u.meses.slice(-12).map((m) => m.componentes.reativo));

function montarAbas({
  ucsA4,
  ucsLivre,
  bandeiras,
  recomendacoes,
  corDaUc,
}: {
  ucsA4: AnaliseUc[];
  ucsLivre: AnaliseUc[];
  bandeiras: ResumoBandeiras;
  recomendacoes: RecomendacaoEnergia[];
  corDaUc: (ucId?: string) => string;
}): Aba[] {
  const abas: Aba[] = [];

  if (ucsA4.length) {
    const resumos = ucsA4.map(resumoDemanda);
    const ociosa = soma(resumos.map((r) => r.ociosaKw));
    const custo = soma(resumos.map((r) => r.custoOcioso ?? 0));
    abas.push({
      id: "demanda",
      rotulo: "Demanda",
      icone: <Gauge aria-hidden />,
      numero: ociosa >= 0.5 ? `${formatarNumero(ociosa)} kW ociosos` : "Bem ajustada",
      legenda: ociosa >= 0.5 && custo > 0 ? `cerca de ${reais(custo)}/mês` : "contratada × medida",
      conteudo: ucsA4.map((u) => (
        <SecaoDemanda
          key={u.uc.id}
          analise={u}
          sugerida={recomendacoes.find((r) => r.tipo === "ajustar_demanda" && r.ucId === u.uc.id)}
          cor={corDaUc(u.uc.id)}
        />
      )),
    });
  }

  const ucsPonta = ucsA4.filter(temAnaliseDePonta);
  if (ucsPonta.length) {
    const { ponta, foraPonta } = ucsPonta[0].tarifas;
    const razao = foraPonta ? ponta! / foraPonta : 0;
    abas.push({
      id: "ponta",
      rotulo: "Ponta",
      icone: <Zap aria-hidden />,
      numero: `${razao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}× mais caro`,
      legenda: "cada kWh na ponta",
      conteudo: ucsPonta.map((u) => (
        <Secao
          key={u.uc.id}
          titulo={
            <>
              <Termo id="horarioPonta">Ponta</Termo> × fora de ponta — {u.uc.apelido}
            </>
          }
          descricao="Quanto custa cada kWh em cada horário e quanto do consumo cai no horário mais caro (últimos 12 meses)."
          icone={<Zap className="size-5 text-energy" aria-hidden />}
        >
          <PontaForaPonta analise={u} />
        </Secao>
      )),
    });
  }

  if (ucsLivre.length) {
    const economia = soma(ucsLivre.map((u) => u.mercadoLivre!.economia12m));
    abas.push({
      id: "mercado-livre",
      rotulo: "Mercado livre",
      icone: <Scale aria-hidden />,
      numero: reais(economia),
      legenda: `economia em ${ucsLivre[0].mercadoLivre!.meses12m} meses`,
      conteudo: ucsLivre.map((u) => <SecaoMercadoLivre key={u.uc.id} analise={u} cor={corDaUc(u.uc.id)} />),
    });
  }

  if (bandeiras.temCativo) {
    abas.push({
      id: "bandeiras",
      rotulo: "Bandeiras",
      icone: <Flag aria-hidden />,
      numero: reais(bandeiras.total),
      legenda: `custo em ${bandeiras.meses.length} meses`,
      conteudo: (
        <Secao
          titulo={
            <>
              Impacto das <Termo id="bandeira">bandeiras</Termo> nos últimos 12 meses
            </>
          }
          descricao="Quanto as bandeiras amarela e vermelha acrescentaram às contas no mercado cativo."
          icone={<Flag className="size-5 text-energy" aria-hidden />}
        >
          <ImpactoBandeiras resumo={bandeiras} />
        </Secao>
      ),
    });
  }

  const ucsReativo = ucsA4.filter((u) => multaReativo(u) > 0);
  if (ucsReativo.length) {
    abas.push({
      id: "reativo",
      rotulo: "Reativo",
      icone: <PlugZap aria-hidden />,
      numero: reais(soma(ucsReativo.map(multaReativo))),
      legenda: "multa em 12 meses",
      conteudo: ucsReativo.map((u) => <SecaoReativo key={u.uc.id} analise={u} />),
    });
  }

  return abas;
}

/* ------------------------------------------------------------------ */
/* Tela                                                                */
/* ------------------------------------------------------------------ */

export function EnergiaCondominio({ condominioId }: { condominioId: string }) {
  const contas = useContas();
  const condominio = obterCondominio(condominioId)!;
  const analise = useMemo(() => analisarCondominio(condominio, contas), [condominio, contas]);
  const [selecaoBruta, setSelecao] = useState("todas");
  const [porCasa, setPorCasa] = useState(false);
  const [recSelecionada, setRecSelecionada] = useState<string>();

  const ucsComDados = analise.ucs.filter((u) => u.meses.length);
  const selecao = ucsComDados.some((u) => u.uc.id === selecaoBruta) ? selecaoBruta : "todas";
  const ucSel = analise.ucs.find((u) => u.uc.id === selecao);
  const ucsSel = ucSel ? [ucSel] : ucsComDados;
  // Cor segue a entidade: o condomínio usa a sua cor (a mesma da carteira); cada conta,
  // as posições seguintes da paleta, em ordem fixa, pulando a cor do condomínio.
  const corTotal = corSerie(condominio.corSerie);
  const posicoesUc = [1, 2, 3, 4, 5, 6, 7].filter((i) => i !== condominio.corSerie);
  const corDaUc = (ucId?: string) => {
    const u = analise.ucs.find((x) => x.uc.id === ucId);
    if (!u || ucsComDados.length <= 1) return corTotal;
    return corSerie(posicoesUc[(u.ordem - 1) % posicoesUc.length]);
  };
  const corSel = ucSel ? corDaUc(ucSel.uc.id) : corTotal;
  const horizontal = condominio.tipo === "horizontal";
  const usarPorCasa = horizontal && porCasa;
  const ocupadasHoje = analise.kpis.ocupadas;

  const serieSel = ucSel?.serie ?? analise.serie;
  const avaliacaoSel = ucSel?.avaliacao ?? analise.avaliacao;
  const kpis = useMemo(() => kpisDaSelecao(serieSel, avaliacaoSel, analise.ultimoMesCompleto), [serieSel, avaliacaoSel, analise.ultimoMesCompleto]);

  const recomendacoes = useMemo(
    () => (ucSel ? analise.recomendacoes.filter((r) => !r.ucId || r.ucId === ucSel.uc.id) : analise.recomendacoes),
    [analise.recomendacoes, ucSel],
  );
  const potencialSel = somarEconomias(recomendacoes);

  /* ---------- consumo (24 meses) ---------- */
  const linhasConsumo: LinhaConsumo[] = useMemo(() => {
    const ultimos = avaliacaoSel.slice(-24);
    const porComp = new Map(serieSel.map((p) => [p.competencia, p]));
    const anomaliasUc = new Map<string, { texto: string; critico: boolean }[]>();
    if (!ucSel) {
      for (const u of ucsComDados) {
        for (const a of u.avaliacao) {
          if (a.status !== "alta") continue;
          const lista = anomaliasUc.get(a.competencia) ?? [];
          lista.push({ texto: `${u.uc.apelido.replace(/^.*—\s*/, "")} ${pct(a.desvio ?? 0, 0, true)}`, critico: a.severidade === "critico" });
          anomaliasUc.set(a.competencia, lista);
        }
      }
    }
    return ultimos.map((a) => {
      const div = usarPorCasa && a.ocupadas > 0 ? a.ocupadas : 1;
      const ucAnom = anomaliasUc.get(a.competencia);
      const status = a.status === "alta" || a.status === "queda" ? a.status : ucAnom ? "alta" : undefined;
      return {
        competencia: a.competencia,
        rotulo: formatarCompetencia(a.competencia),
        valor: a.valor / div,
        esperado: a.esperado !== null ? a.esperado / div : undefined,
        faixa: a.faixaMin !== null && a.faixaMax !== null ? ([a.faixaMin / div, a.faixaMax / div] as [number, number]) : undefined,
        desvio: a.desvio ?? undefined,
        dias: a.dias,
        ocupadas: a.ocupadas,
        status,
        severidade: a.severidade ?? (ucAnom?.some((x) => x.critico) ? "critico" : ucAnom ? "atencao" : undefined),
        detalhe: ucAnom?.map((x) => x.texto).join(", "),
        parcial: porComp.get(a.competencia) ? !porComp.get(a.competencia)!.completo : false,
      };
    });
  }, [avaliacaoSel, serieSel, ucSel, ucsComDados, usarPorCasa]);

  /* ---------- custo (24 meses) ---------- */
  const seriesCusto = ucsSel.map((u) => ({ chave: u.uc.id, nome: u.uc.apelido, cor: corDaUc(u.uc.id) }));
  // Só meses com todas as faturas: um mês com conta faltando pareceria uma queda de custo
  const linhasCusto: LinhaEmpilhada[] = serieSel.filter((p) => p.completo).slice(-24).map((p) => {
    const linha: LinhaEmpilhada = { competencia: p.competencia, rotulo: formatarCompetencia(p.competencia), total: p.custo };
    for (const u of ucsSel) linha[u.uc.id] = analise.serie.find((x) => x.competencia === p.competencia)?.porUc[u.uc.id]?.custo;
    linha.reaisPorKwh = p.reaisPorKwh;
    linha.kwh = p.kwh;
    return linha;
  });
  const janela = new Set(analise.competenciasJanela);
  const gasto12m = soma(serieSel.filter((p) => janela.has(p.competencia)).map((p) => p.custo));

  const bandeirasSel = useMemo(
    () => (ucSel ? resumirBandeiras(analise.dados.filter((d) => d.uc.id === ucSel.uc.id), analise.competenciasJanela) : analise.bandeiras),
    [analise, ucSel],
  );
  const ucsA4 = ucsSel.filter((u) => u.uc.subgrupo === "A4" && u.meses.some((m) => m.demandaContratadaKw !== undefined));
  const ucsLivre = ucsSel.filter((u) => u.mercadoLivre);
  const mesA4 = ucsA4.length === 1 ? ucsA4[0].ultimoMes : undefined;

  const selecionarParaComprovar = (id: string) => {
    setRecSelecionada(id);
    document.getElementById("comprovacao")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const historico = analise.serie.filter((p) => p.kwh > 0);
  const hrefAssembleia = `/energia/${condominio.slug}/assembleia`;
  const temContrato = ucsA4.length > 0 || ucsLivre.length > 0 || bandeirasSel.temCativo;
  const atalhos = [
    ...(kpis ? [{ id: "resumo", rotulo: "Resumo" }] : []),
    { id: "consumo", rotulo: "Consumo e custo" },
    ...(temContrato ? [{ id: "contrato", rotulo: "Contrato e tarifa" }] : []),
    { id: "recomendacoes", rotulo: "Recomendações" },
    ...(analise.recomendacoes.length ? [{ id: "comprovacao", rotulo: "Comprovação" }] : []),
    { id: "glossario", rotulo: "Glossário" },
  ];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2.5">
        <Link
          href="/energia"
          className="inline-flex min-h-8 items-center gap-1.5 self-start rounded text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Energia da carteira
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.025em] text-foreground sm:text-4xl">
              {condominio.nome}
            </h1>
            <p className="text-[0.9375rem] text-muted">
              {horizontal ? "Condomínio de casas" : "Condomínio vertical"}, {formatarNumero(condominio.unidades)}{" "}
              {horizontal ? "lotes" : "unidades"}
              {ocupadasHoje ? `, ${formatarNumero(ocupadasHoje)} ocupadas` : ""}. {condominio.bairro}, {condominio.cidade}/{condominio.uf}
            </p>
          </div>
          <ButtonLink href={hrefAssembleia} variante="energia" className="h-11 w-full sm:w-auto">
            <Presentation aria-hidden />
            Preparar fala para assembleia
          </ButtonLink>
        </div>
        {/* Situação dos dados */}
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-muted">
          {historico.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarRange className="size-4" aria-hidden />
              Contas de {formatarCompetencia(historico[0].competencia)} a {formatarCompetencia(historico[historico.length - 1].competencia)} (
              {historico.length} meses)
            </span>
          )}
          {analise.ultimoMesCompleto && (
            <span className="inline-flex items-center gap-1.5">
              <Receipt className="size-4" aria-hidden />
              Último mês completo: {formatarCompetencia(analise.ultimoMesCompleto)}
            </span>
          )}
          {analise.contasEnviadas > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Upload className="size-4" aria-hidden />
              {analise.contasEnviadas} {analise.contasEnviadas === 1 ? "conta enviada" : "contas enviadas"} por você
            </span>
          )}
        </div>
        {analise.avisos.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {analise.avisos.map((a) => (
              <li
                key={a.texto}
                className={cn(
                  "flex items-start gap-2 rounded-lg px-3 py-2 text-sm",
                  a.tom === "atencao" ? "bg-warn-soft text-foreground" : "bg-surface-2 text-muted",
                )}
              >
                {a.tom === "atencao" ? (
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
                ) : (
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                )}
                {a.texto}
              </li>
            ))}
          </ul>
        )}
      </header>

      {!historico.length ? (
        <EmptyState
          icone={<Zap />}
          titulo="Sem contas de energia ainda"
          descricao="Envie as contas de energia deste condomínio para ver o consumo por dia, a linha de base e as recomendações."
          acao={
            <ButtonLink href="/contas/enviar">
              <Upload aria-hidden />
              Enviar conta
            </ButtonLink>
          }
        />
      ) : (
        <>
          {analise.recomendacoes.length > 0 && (
            <DestaqueEconomia economia={analise.economiaPotencial} recomendacoes={analise.recomendacoes} />
          )}

          {/* Barra fixa: filtro de conta (vale para tudo abaixo) e atalhos */}
          <div className="no-print sticky top-[57px] z-20 -mx-2 flex min-w-0 flex-col gap-1.5 border-b border-border bg-background px-2 py-2 lg:top-0">
            <SeletorUc analise={analise} valor={selecao} onChange={setSelecao} corTotal={corTotal} corDaUc={corDaUc} />
            <nav aria-label="Nesta página" className="flex gap-0.5 overflow-x-auto">
              {atalhos.map((a) => (
                <a
                  key={a.id}
                  href={`#${a.id}`}
                  className="inline-flex min-h-9 items-center rounded-lg px-3 text-[0.8125rem] font-semibold whitespace-nowrap text-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                >
                  {a.rotulo}
                </a>
              ))}
            </nav>
          </div>

          {/* KPIs */}
          {kpis && (
            <section id="resumo" aria-label="Resumo" className={ALVO}>
              <div className="grid grid-cols-2 gap-px rounded-xl border border-border bg-border lg:grid-cols-4">
                <Indicador
                  className={cn("rounded-tl-[11px] bg-energy-soft", !mesA4 && "lg:rounded-bl-[11px]")}
                  icone={<Zap className="text-energy" aria-hidden />}
                  rotulo={`Consumo por dia, ${formatarCompetencia(kpis.ponto.competencia)}`}
                  valor={formatarNumero1(kpis.ponto.kwhDia)}
                  unidade="kWh/dia"
                >
                  {kpis.baseAjustada ? (
                    <>
                      <Variacao valor={kpis.variacaoBase} className="mr-1 align-bottom [&>span]:font-bold" />
                      vs. <Termo id="linhaDeBase">linha de base</Termo> ({formatarNumero1(kpis.baseAjustada)})
                      {kpis.linha?.parcial ? " · parcial" : ""}
                    </>
                  ) : (
                    "sem linha de base ainda"
                  )}
                </Indicador>
                <Indicador
                  className="max-lg:rounded-tr-[11px]"
                  icone={<Receipt aria-hidden />}
                  rotulo={`Custo do mês, ${formatarCompetencia(kpis.ponto.competencia)}`}
                  valor={reais(kpis.ponto.custo)}
                >
                  {kpis.variacaoCusto !== undefined && (
                    <Variacao valor={kpis.variacaoCusto} className="mr-1 align-bottom [&>span]:font-bold" />
                  )}
                  vs. média de 12 meses
                </Indicador>
                <Indicador
                  className={cn(!mesA4 && "max-lg:rounded-bl-[11px]")}
                  icone={<Scale aria-hidden />}
                  rotulo="Preço médio do kWh"
                  valor={formatarTarifa(kpis.ponto.reaisPorKwh).replace("/kWh", "")}
                  unidade="/kWh"
                >
                  {horizontal && kpis.ponto.ocupadas
                    ? `${reais(kpis.ponto.custoPorUnidade)} por casa ocupada no mês`
                    : "tudo incluído: demanda, impostos, iluminação"}
                </Indicador>
                {mesA4?.demandaContratadaKw ? (
                  <Indicador
                    className="lg:rounded-tr-[11px]"
                    icone={<Gauge aria-hidden />}
                    rotulo={
                      <>
                        <Termo id="demandaContratada">Demanda</Termo> no pico
                      </>
                    }
                    valor={formatarNumero(mesA4.demandaMedidaKw ?? 0)}
                    unidade={`de ${formatarKw(mesA4.demandaContratadaKw)}`}
                  >
                    <Medidor usado={mesA4.demandaMedidaKw ?? 0} total={mesA4.demandaContratadaKw} />
                    <p className="mt-1.5">Pico de {formatarCompetencia(mesA4.competencia)}. O restante é pago sem uso.</p>
                  </Indicador>
                ) : (
                  <Indicador
                    className="rounded-br-[11px] lg:rounded-tr-[11px]"
                    icone={<Flag aria-hidden />}
                    rotulo={
                      <>
                        <Termo id="bandeira">Bandeira</Termo> do mês
                      </>
                    }
                    valor={<SeloBandeira bandeira={kpis.ponto.bandeira} className="text-sm" />}
                  >
                    {kpis.ponto.custoBandeira > 0
                      ? `+${reais(kpis.ponto.custoBandeira)} na conta do mês`
                      : ucsSel.every((u) => u.uc.ambiente === "livre")
                        ? "mercado livre: não paga bandeira"
                        : "sem acréscimo neste mês"}
                  </Indicador>
                )}
                {mesA4?.demandaContratadaKw !== undefined && (
                  <p className="col-span-full flex flex-wrap items-center gap-2 rounded-b-[11px] bg-surface px-4 py-3 text-[0.8125rem] text-foreground sm:px-5">
                    Bandeira de {formatarCompetencia(kpis.ponto.competencia)}: <SeloBandeira bandeira={kpis.ponto.bandeira} />
                    <span className="text-muted">
                      {kpis.ponto.custoBandeira > 0
                        ? `acrescentou ${reais(kpis.ponto.custoBandeira)} à conta.`
                        : ucsSel.every((u) => u.uc.ambiente === "livre")
                          ? "no mercado livre a bandeira não é cobrada sobre a energia."
                          : "sem acréscimo neste mês."}
                    </span>
                  </p>
                )}
              </div>
            </section>
          )}

          <Bloco id="consumo" titulo="Consumo e custo" descricao="kWh e reais em gráficos separados.">
            <Secao
              titulo={
                <>
                  Consumo <Termo id="kwhDia">por dia</Termo>
                </>
              }
              descricao="Cada conta tem de 28 a 33 dias; dividindo pelos dias, os meses ficam comparáveis. A faixa cinza é o normal esperado para o mês (linha de base, estação e ocupação)."
              icone={<Zap className="size-5 text-energy" aria-hidden />}
              acoes={
                horizontal ? (
                  <button
                    type="button"
                    aria-pressed={porCasa}
                    onClick={() => setPorCasa((v) => !v)}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary",
                      porCasa ? "border-primary bg-primary-soft text-primary" : "border-border-strong text-foreground hover:bg-surface-2",
                    )}
                  >
                    <Users className="size-4" aria-hidden />
                    Por casa ocupada
                  </button>
                ) : undefined
              }
            >
              <div className="flex flex-col gap-4">
                <EpisodiosAnomalia ucs={ucsSel} />
                <GraficoConsumo
                  linhas={linhasConsumo}
                  cor={corSel}
                  nomeSerie={usarPorCasa ? "kWh/dia por casa ocupada" : ucSel ? `Consumo — ${ucSel.uc.apelido.replace(/^.*—\s*/, "")}` : "Consumo total"}
                  unidade={usarPorCasa ? "kWh/dia por casa" : "kWh/dia"}
                  casas={usarPorCasa ? 2 : 1}
                  linhaDeBase={kpis?.linha ? (usarPorCasa ? kpis.linha.valor / Math.max(1, kpis.linha.ocupacaoMedia) : kpis.linha.valor) : undefined}
                />
                {usarPorCasa && (
                  <p className="text-xs text-muted">
                    Por casa ocupada: consumo das áreas comuns dividido pelas unidades ocupadas no mês. Ajuda a ver se o consumo cresce
                    mais rápido que o condomínio.
                  </p>
                )}
              </div>
            </Secao>

            <Secao
              titulo="Custo mensal"
              descricao={`Valor das contas em reais (separado do consumo). Nos últimos 12 meses: ${reais(gasto12m)}.`}
              icone={<Receipt className="size-5 text-energy" aria-hidden />}
            >
              <GraficoCustoEmpilhado
                linhas={linhasCusto}
                series={seriesCusto}
                rotulo="Custo mensal de energia, em reais"
                extraTooltip={(l) => [
                  { rotulo: "Preço médio do kWh", valor: formatarTarifa(Number(l.reaisPorKwh ?? 0)), discreta: true },
                  { rotulo: "Consumo", valor: `${formatarNumero(Number(l.kwh ?? 0))} kWh`, discreta: true },
                ]}
              />
              {ucsLivre.length > 0 && (
                <p className="mt-3 text-xs text-muted">
                  Contas no mercado livre somam a fatura da distribuidora e a da comercializadora; o consumo (kWh) é contado uma vez só.
                </p>
              )}
            </Secao>
          </Bloco>

          {temContrato && (
            <Bloco id="contrato" titulo="Contrato e tarifa" descricao="Cada cartão mostra o número principal; toque para abrir a análise.">
              <AbasContrato
                ucsA4={ucsA4}
                ucsLivre={ucsLivre}
                bandeiras={bandeirasSel}
                recomendacoes={analise.recomendacoes}
                corDaUc={corDaUc}
              />
            </Bloco>
          )}

          {/* Recomendações */}
          <section id="recomendacoes" className={cn("flex flex-col gap-4", ALVO)} aria-labelledby="titulo-recomendacoes">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <div>
                <h2 id="titulo-recomendacoes" className="text-[1.375rem] font-extrabold tracking-[-0.015em] text-foreground sm:text-2xl">
                  Recomendações com número
                </h2>
                <p className="max-w-[68ch] text-sm text-muted">
                  Ordenadas por prioridade (economia, esforço e retorno). Faixas mín–máx com as premissas abertas.
                </p>
              </div>
              {recomendacoes.length > 0 && (
                <p className="flex flex-col sm:items-end">
                  <span className="text-xs text-muted">Soma</span>
                  <strong className="text-xl text-foreground">{faixaReais(potencialSel)}/mês</strong>
                </p>
              )}
            </div>
            {recomendacoes.length ? (
              <>
                <ListaRecomendacoes recomendacoes={recomendacoes} onSimular={selecionarParaComprovar} hrefAssembleia={hrefAssembleia} />
                {recomendacoes.length > 1 && (
                  <p className="max-w-[110ch] text-xs text-muted">
                    A soma é simples: ações sobre a mesma conta podem se sobrepor (por exemplo, LED reduz o kWh sobre o qual a assinatura dá
                    desconto). Por isso a recomendação é fazer uma de cada vez e medir.
                  </p>
                )}
              </>
            ) : (
              <EmptyState
                icone={<Lightbulb />}
                titulo="Nenhuma ação com economia relevante nesta conta"
                descricao="Com os dados atuais não encontramos desperdício que valha a pena. Continue enviando as contas: a análise roda a cada mês."
              />
            )}
          </section>

          {/* Comprovação */}
          {analise.recomendacoes.length > 0 && (
            <Comprovacao
              analise={analise}
              recomendacoes={analise.recomendacoes}
              selecionadaId={recSelecionada}
              onSelecionar={setRecSelecionada}
              cor={corDaUc}
              className={ALVO}
            />
          )}

          <div className="flex flex-col gap-4">
            {/* Assembleia */}
            <div className="flex flex-col items-start gap-4 rounded-xl bg-energy-soft p-4 sm:flex-row sm:items-center sm:p-6">
              <Presentation className="size-7 shrink-0 text-energy" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-lg font-extrabold text-foreground">Levar para a assembleia</p>
                <p className="text-sm text-muted">
                  Roteiro de 3 minutos (o problema, o número e a decisão que pedimos) e um slide de apoio, prontos para imprimir.
                </p>
              </div>
              <ButtonLink href={hrefAssembleia} variante="energia" className="h-11 w-full sm:w-auto">
                Preparar fala para assembleia
              </ButtonLink>
            </div>

            <div id="glossario" className={ALVO}>
              <CardGlossario
                termos={[
                  "kwhDia",
                  "linhaDeBase",
                  "mediaTensao",
                  "demandaContratada",
                  "demandaOciosa",
                  "horarioPonta",
                  "bandeira",
                  "mercadoLivre",
                  "tusdTe",
                  "fatorPotencia",
                  "assinatura",
                  "payback",
                ]}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Indicador({
  icone,
  rotulo,
  valor,
  unidade,
  children,
  className,
}: {
  icone: React.ReactNode;
  rotulo: React.ReactNode;
  valor: React.ReactNode;
  unidade?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5 bg-surface p-3.5 sm:p-5", className)}>
      <div className="flex items-start gap-1.5 text-[0.8125rem] text-muted [&_svg]:size-4 [&>svg]:mt-0.5 [&>svg]:shrink-0">
        {icone}
        <span>{rotulo}</span>
      </div>
      <div className="text-2xl leading-tight font-extrabold tracking-[-0.025em] text-foreground sm:text-[1.75rem]">
        {valor}
        {unidade && <span className="text-sm font-semibold tracking-normal text-muted"> {unidade}</span>}
      </div>
      <div className="text-xs text-muted">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Seções por UC                                                       */
/* ------------------------------------------------------------------ */

function EpisodiosAnomalia({ ucs }: { ucs: AnaliseUc[] }) {
  const episodios = ucs.flatMap((u) => u.episodios.map((e) => ({ ...e, uc: u })));
  if (!episodios.length) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-muted">
        <Info className="size-4" aria-hidden />
        Nenhum mês fora do normal nos dados.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {episodios.map((e) => (
        <li
          key={`${e.uc.uc.id}-${e.inicio}`}
          className={cn(
            "flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm",
            e.severidade === "critico" ? "bg-critical-soft" : "bg-warn-soft",
          )}
        >
          <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", e.severidade === "critico" ? "text-critical" : "text-warn")} aria-hidden />
          <span className="text-foreground">
            <strong>
              {e.severidade === "critico" ? "Crítico. " : "Atenção. "}
              {e.inicio === e.fim ? formatarCompetencia(e.inicio) : `${formatarCompetencia(e.inicio)} a ${formatarCompetencia(e.fim)}`}
              {e.ativo ? " (continua)" : ""}:
            </strong>{" "}
            {e.uc.uc.apelido} {pct(e.desvioMedio, 0, true)} acima do esperado — cerca de {formatarNumero(e.excessoKwhDiaMedio)} kWh/dia a mais,{" "}
            {reais(e.custoExcesso)} {e.ativo ? "até agora" : "no total"}.
          </span>
        </li>
      ))}
    </ul>
  );
}

function SecaoDemanda({
  analise,
  sugerida,
  cor,
}: {
  analise: AnaliseUc;
  sugerida?: { titulo: string; economiaMensalReais: { min: number; max: number } };
  cor: string;
}) {
  const meses = analise.meses.slice(-12);
  const linhas = meses.map((m) => ({
    competencia: m.competencia,
    rotulo: formatarCompetencia(m.competencia),
    medida: m.demandaMedidaKw,
    contratada: m.demandaContratadaKw,
  }));
  const { contratada, maior, ociosaKw, custoOcioso } = resumoDemanda(analise);
  const valorSugerido = sugerida ? Number(/para (\d+)/.exec(sugerida.titulo)?.[1] ?? NaN) : NaN;

  return (
      <Secao
        titulo={
          <>
            <Termo id="demandaContratada">Demanda contratada</Termo> × medida — {analise.uc.apelido}
          </>
        }
        descricao="A demanda é a potência reservada na rede: na média tensão ela é paga todo mês, usando ou não."
        icone={<Gauge className="size-5 text-energy" aria-hidden />}
      >
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_17rem]">
          <GraficoDemanda linhas={linhas} cor={cor} sugerida={Number.isFinite(valorSugerido) ? valorSugerido : undefined} />
          <div className="flex flex-col gap-3">
            <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              {contratada && (
                <div className="rounded-[10px] border border-border px-3.5 py-3">
                  <dt className="text-xs text-muted">Contratada (paga)</dt>
                  <dd className="text-2xl font-extrabold tracking-[-0.02em] text-foreground">{formatarKw(contratada)}</dd>
                </div>
              )}
              {maior !== undefined && (
                <div className="rounded-[10px] border border-border px-3.5 py-3">
                  <dt className="text-xs text-muted">Maior medida em 12 meses</dt>
                  <dd className="text-2xl font-extrabold tracking-[-0.02em] text-foreground">{formatarKw(maior)}</dd>
                </div>
              )}
              {ociosaKw > 0 && (
                <div className="rounded-[10px] border border-border px-3.5 py-3">
                  <dt className="text-xs text-muted">
                    <Termo id="demandaOciosa">Demanda ociosa</Termo> (média)
                  </dt>
                  <dd className="text-2xl font-extrabold tracking-[-0.02em] text-foreground">{formatarKw(ociosaKw)}</dd>
                  {custoOcioso ? <dd className="text-xs text-muted">cerca de {reais(custoOcioso)}/mês</dd> : null}
                </div>
              )}
            </dl>
            <p className="rounded-lg bg-surface-2 p-3 text-sm text-muted">
              <strong className="text-foreground">Demanda ociosa</strong> é a parte paga e não usada
              {contratada && maior !== undefined
                ? ` — como pagar um plano de internet de ${formatarNumero(contratada)} mega quando o uso nunca passa de ${formatarNumero(maior)}`
                : ""}
              .{" "}
              {sugerida ? (
                <>
                  Dá para reduzir mantendo uma folga de segurança (passar da contratada gera multa). Proposta:{" "}
                  <strong className="text-foreground">{formatarNumero(valorSugerido)} kW</strong>, economia de{" "}
                  {faixaReais(sugerida.economiaMensalReais)}/mês.
                </>
              ) : (
                "Aqui a folga é pequena: a demanda está bem ajustada, e reduzir mais arriscaria multa de ultrapassagem."
              )}
            </p>
          </div>
        </div>
      </Secao>
  );
}

function SecaoReativo({ analise }: { analise: AnaliseUc }) {
  const meses = analise.meses.slice(-12);
  const mesesReativo = meses.filter((m) => m.componentes.reativo > 0);
  return (
    <Secao
      titulo={
        <>
          <Termo id="fatorPotencia">Reativo excedente</Termo> — {analise.uc.apelido}
        </>
      }
      descricao="Multa cobrada quando o fator de potência fica abaixo de 0,92 (motores de bombas e elevadores sem correção)."
      icone={<AlertTriangle className="size-5 text-warn" aria-hidden />}
    >
      <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
        <div>
          <p className="text-sm text-muted">Multa nos últimos 12 meses</p>
          <p className="text-2xl font-extrabold text-foreground">{reais(multaReativo(analise))}</p>
        </div>
        <div>
          <p className="text-sm text-muted">Meses com cobrança</p>
          <p className="text-2xl font-extrabold text-foreground">
            {mesesReativo.length} de {meses.length}
          </p>
        </div>
      </div>
      <ol className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {meses.map((m) => (
          <li key={m.competencia} className="rounded-lg border border-border p-2">
            <p className="text-xs font-medium text-muted">{formatarCompetencia(m.competencia)}</p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              {m.componentes.reativo > 0 ? reais(m.componentes.reativo) : "—"}
            </p>
            {(m.reativoKvarh ?? 0) > 0 && <p className="text-xs text-muted">{formatarNumero(m.reativoKvarh!)} kvarh</p>}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-muted">
        Quando a cobrança aparece em alguns meses e some em outros, o mais comum é um banco de capacitores existente com defeito.
        Veja a recomendação abaixo.
      </p>
    </Secao>
  );
}

function SecaoMercadoLivre({ analise, cor }: { analise: AnaliseUc; cor: string }) {
  const ml = analise.mercadoLivre!;
  const ultimos = ml.meses.slice(-12);
  const linhas = ultimos.map((m) => ({
    competencia: m.competencia,
    rotulo: formatarCompetencia(m.competencia),
    real: m.custoReal,
    cativo: m.custoCativo,
    economia: m.economia,
    acumulada: m.economiaAcumulada,
  }));
  const intervalo = ml.inicio ? competenciasEntre(ml.inicio, ml.meses[ml.meses.length - 1].competencia).length : ml.meses.length;
  return (
    <Secao
      titulo={
        <>
          <Termo id="mercadoLivre">Mercado livre</Termo>: quanto pagou × quanto pagaria no cativo — {analise.uc.apelido}
        </>
      }
      descricao="A fatura da distribuidora informa quanto a mesma energia custaria se o condomínio continuasse no mercado cativo."
      icone={<Scale className="size-5 text-energy" aria-hidden />}
    >
      <div className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <Stat destaque="primario" rotulo={`Economia em ${ml.meses12m} meses`} valor={reais(ml.economia12m)} contexto={`${pct(ml.percentual12m, 1)} mais barato que o cativo`} />
        <Stat rotulo="Economia média por mês" valor={reais(ml.economia12m / Math.max(1, ml.meses12m))} contexto="distribuidora + comercializadora" />
        <Stat rotulo="Acumulada no histórico" valor={reais(ml.economiaTotal)} contexto={`${intervalo} meses desde ${ml.inicio ? formatarCompetencia(ml.inicio) : "—"}`} />
        <Stat
          rotulo="Preço no contrato"
          valor={ml.precoMwh ? `${formatarMoeda(ml.precoMwh)}` : "—"}
          contexto={ml.precoMwh ? `por MWh (= ${formatarTarifa(ml.precoMwh / 1000)}, sem ICMS)` : "não informado na conta"}
        />
      </div>
      <GraficoMercadoLivre linhas={linhas} cor={cor} />
      <p className="mt-3 text-sm text-muted">
        {ml.percentual12m >= 0.1
          ? "O contrato está valendo a pena. Ainda assim, vale comparar o preço com o mercado perto da renovação e não fechar prazos longos sem assessoria."
          : "A economia está baixa para o mercado livre: vale buscar propostas de outras comercializadoras."}{" "}
        Bandeira tarifária não é cobrada sobre a energia comprada no mercado livre.
      </p>
    </Secao>
  );
}
