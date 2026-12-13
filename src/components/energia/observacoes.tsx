import { AlertTriangle, ArrowRight, CircleCheck, Flag, Gauge, Info, PlugZap, Receipt, Scale, Zap } from "lucide-react";
import type { AnaliseUc, PontoSerie, ResumoBandeiras } from "@/lib/analise/energia";
import { soma } from "@/lib/analise/energia";
import { formatarCompetencia, formatarNumero } from "@/lib/formatacao";
import { cn } from "@/lib/utils";
import { pct, reais } from "./formato";

type Tom = "critico" | "atencao" | "info" | "ok";

interface Observacao {
  id: string;
  tom: Tom;
  icone: React.ReactNode;
  titulo: string;
  /** O que isso significa na prática e o que fazer */
  texto: string;
  /** Número que dimensiona a observação (R$, kW, %) */
  numero?: string;
  href: string;
  acao: string;
}

const TOM: Record<Tom, { rotulo: string; icone: React.ReactNode; selo: string }> = {
  critico: { rotulo: "Agir já", icone: <AlertTriangle aria-hidden />, selo: "bg-critical-soft text-critical" },
  atencao: { rotulo: "Atenção", icone: <AlertTriangle aria-hidden />, selo: "bg-warn-soft text-warn" },
  info: { rotulo: "Vale saber", icone: <Info aria-hidden />, selo: "bg-surface-2 text-muted" },
  ok: { rotulo: "Bom sinal", icone: <CircleCheck aria-hidden />, selo: "bg-ok-soft text-ok" },
};
const ORDEM: Tom[] = ["critico", "atencao", "info", "ok"];

const apelidoCurto = (u: AnaliseUc) => u.uc.apelido.replace(/^.*—\s*/, "");

export interface DadosObservacoes {
  ucs: AnaliseUc[];
  ponto?: PontoSerie;
  variacaoBase?: number;
  variacaoCusto?: number;
  custoMedio?: number;
  bandeiras: ResumoBandeiras;
}

/** Observações práticas sobre o custo de energia: o que pesa, o que está bem e por onde começar */
export function montarObservacoes({ ucs, ponto, variacaoBase, variacaoCusto, custoMedio, bandeiras }: DadosObservacoes): Observacao[] {
  const obs: Observacao[] = [];
  const varias = ucs.length > 1;

  // 1. Consumo fora do normal (episódio em andamento)
  const ativos = ucs.flatMap((u) => u.episodios.filter((e) => e.ativo).map((e) => ({ e, u })));
  for (const { e, u } of ativos) {
    obs.push({
      id: `anomalia-${u.uc.id}`,
      tom: e.severidade === "critico" ? "critico" : "atencao",
      icone: <Zap aria-hidden />,
      titulo: `Consumo ${pct(e.desvioMedio, 0)} acima do normal${varias ? ` em ${apelidoCurto(u)}` : ""}`,
      texto: `Desde ${formatarCompetencia(e.inicio)} o condomínio gasta cerca de ${formatarNumero(e.excessoKwhDiaRecente || e.excessoKwhDiaMedio)} kWh a mais por dia. Costuma ser equipamento ligado sem necessidade, bomba com defeito ou timer desregulado: uma vistoria nas áreas comuns resolve.`,
      numero: `${reais(e.custoExcesso)} perdidos até agora`,
      href: "#consumo",
      acao: "Ver no gráfico",
    });
  }
  if (!ativos.length && ponto && variacaoBase !== undefined && Math.abs(variacaoBase) < 10) {
    obs.push({
      id: "consumo-normal",
      tom: "ok",
      icone: <Zap aria-hidden />,
      titulo: "Consumo dentro do esperado",
      texto: `Em ${formatarCompetencia(ponto.competencia)} o consumo por dia ficou perto da linha de base. Continue enviando as contas: o desvio aparece aqui assim que acontecer.`,
      href: "#consumo",
      acao: "Ver o histórico",
    });
  }

  // 2. Conta do mês em relação à média
  if (ponto && variacaoCusto !== undefined && custoMedio && variacaoCusto >= 10) {
    obs.push({
      id: "custo-mes",
      tom: variacaoCusto >= 25 ? "atencao" : "info",
      icone: <Receipt aria-hidden />,
      titulo: `A conta de ${formatarCompetencia(ponto.competencia)} veio ${pct(variacaoCusto / 100, 0)} acima da média`,
      texto: `Foram ${reais(ponto.custo - custoMedio)} a mais que a média dos últimos 12 meses. Veja se o aumento veio do consumo (kWh) ou do preço (bandeira, reajuste) antes de agir.`,
      numero: reais(ponto.custo),
      href: "#consumo",
      acao: "Comparar consumo e custo",
    });
  }

  // 3. Demanda contratada sem uso
  for (const u of ucs) {
    const meses = u.meses.slice(-12);
    const contratada = [...meses].reverse().find((m) => m.demandaContratadaKw)?.demandaContratadaKw;
    const medidas = meses.map((m) => m.demandaMedidaKw).filter((v): v is number => v !== undefined);
    if (!contratada || !medidas.length || u.uc.subgrupo !== "A4") continue;
    const ociosa = Math.max(0, contratada - soma(medidas) / medidas.length);
    const custo = u.tarifas.demanda ? ociosa * u.tarifas.demanda : 0;
    if (ociosa < 0.5 || custo < 50) continue;
    obs.push({
      id: `demanda-${u.uc.id}`,
      tom: "atencao",
      icone: <Gauge aria-hidden />,
      titulo: `Paga por ${formatarNumero(ociosa)} kW de demanda que não usa${varias ? ` (${apelidoCurto(u)})` : ""}`,
      texto: `A demanda contratada é de ${formatarNumero(contratada)} kW, mas o pico nunca passa de ${formatarNumero(Math.max(...medidas))} kW. Um pedido à distribuidora reduz esse valor fixo sem mexer em nada no prédio.`,
      numero: `≈ ${reais(custo)}/mês`,
      href: "#contrato",
      acao: "Ver a análise de demanda",
    });
  }

  // 4. Multa por reativo
  for (const u of ucs) {
    const multa = soma(u.meses.slice(-12).map((m) => m.componentes.reativo));
    if (multa < 30) continue;
    obs.push({
      id: `reativo-${u.uc.id}`,
      tom: "atencao",
      icone: <PlugZap aria-hidden />,
      titulo: `Multa por energia reativa${varias ? ` em ${apelidoCurto(u)}` : ""}`,
      texto: "É cobrança evitável: aparece quando bombas e elevadores trabalham sem correção do fator de potência. Normalmente um banco de capacitores (ou o conserto do existente) elimina a multa.",
      numero: `${reais(multa)} em 12 meses`,
      href: "#contrato",
      acao: "Ver meses com cobrança",
    });
  }

  // 5. Consumo no horário de ponta
  for (const u of ucs) {
    const janela = (u.janela.length ? u.janela : u.meses.slice(-12)).filter((m) => m.pontaKwh !== undefined);
    const { ponta, foraPonta } = u.tarifas;
    if (!janela.length || !ponta || !foraPonta) continue;
    const kwhPonta = soma(janela.map((m) => m.pontaKwh!));
    const kwhTotal = soma(janela.map((m) => m.kwh));
    const parcela = kwhPonta / Math.max(1, kwhTotal);
    const razao = ponta / foraPonta;
    if (parcela < 0.08 || razao < 1.5) continue;
    const extraMes = (kwhPonta * (ponta - foraPonta)) / janela.length;
    obs.push({
      id: `ponta-${u.uc.id}`,
      tom: "info",
      icone: <Zap aria-hidden />,
      titulo: `${pct(parcela, 0)} do consumo cai no horário mais caro${varias ? ` (${apelidoCurto(u)})` : ""}`,
      texto: `Na ponta (fim da tarde, dias úteis) o kWh custa ${razao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}× mais. Bombas, piscina e irrigação podem ir para outro horário com um timer simples.`,
      numero: `+${reais(extraMes)}/mês pelo horário`,
      href: "#contrato",
      acao: "Ver ponta × fora de ponta",
    });
  }

  // 6. Mercado livre
  for (const u of ucs) {
    const ml = u.mercadoLivre;
    if (!ml || !ml.meses12m) continue;
    const bom = ml.percentual12m >= 0.1;
    obs.push({
      id: `livre-${u.uc.id}`,
      tom: bom ? "ok" : "atencao",
      icone: <Scale aria-hidden />,
      titulo: bom ? "O mercado livre está compensando" : "O mercado livre está economizando pouco",
      texto: bom
        ? `Em ${ml.meses12m} meses, ${pct(ml.percentual12m, 0)} mais barato que ficar na distribuidora. Antes da renovação, compare o preço com outras comercializadoras.`
        : `Só ${pct(ml.percentual12m, 0)} abaixo do mercado cativo. Vale pedir propostas de outras comercializadoras.`,
      numero: `${reais(ml.economia12m)} economizados`,
      href: "#contrato",
      acao: "Ver quanto pagaria no cativo",
    });
  }

  // 7. Bandeiras
  if (bandeiras.temCativo && bandeiras.total >= 50) {
    obs.push({
      id: "bandeiras",
      tom: "info",
      icone: <Flag aria-hidden />,
      titulo: "Bandeiras tarifárias pesaram na conta",
      texto: "Não dá para evitar a bandeira, mas cada kWh economizado nos meses amarelos e vermelhos vale mais. É nesses meses que a vistoria e os timers dão mais retorno.",
      numero: `${reais(bandeiras.total)} em ${bandeiras.meses.length} meses`,
      href: "#contrato",
      acao: "Ver mês a mês",
    });
  }

  return obs.sort((a, b) => ORDEM.indexOf(a.tom) - ORDEM.indexOf(b.tom));
}

export function Observacoes({ observacoes, className }: { observacoes: Observacao[]; className?: string }) {
  if (!observacoes.length) return null;
  return (
    <ul className={cn("grid gap-3 md:grid-cols-2 xl:grid-cols-3", className)}>
      {observacoes.map((o) => {
        const tom = TOM[o.tom];
        return (
          <li key={o.id} className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex size-9 items-center justify-center rounded-lg bg-energy-soft text-energy [&_svg]:size-[18px]">{o.icone}</span>
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold [&_svg]:size-3.5", tom.selo)}>
                {tom.icone}
                {tom.rotulo}
              </span>
            </div>
            <p className="text-[0.9375rem] leading-snug font-bold text-foreground">{o.titulo}</p>
            {o.numero && <p className="text-lg font-extrabold tracking-[-0.015em] text-foreground">{o.numero}</p>}
            <p className="text-sm text-muted">{o.texto}</p>
            <a
              href={o.href}
              className="mt-auto inline-flex min-h-9 items-center gap-1.5 self-start rounded text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {o.acao}
              <ArrowRight className="size-4" aria-hidden />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
