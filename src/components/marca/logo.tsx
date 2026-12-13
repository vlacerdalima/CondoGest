import { useId } from "react";
import { cn } from "@/lib/utils";

/** Teal escuro da marca (no tema escuro o símbolo e o nome usam o teal claro do tema) */
const COR_MARCA = "text-[#0e5049] dark:text-primary";

/** Engrenagem âmbar: 8 dentes em volta de um disco, com furo central */
function Engrenagem({ cx, cy, mascara }: { cx: number; cy: number; mascara: string }) {
  return (
    <g fill="#f5a623" mask={`url(#${mascara})`}>
      <circle cx={cx} cy={cy} r="4.7" />
      {[0, 45, 90, 135].map((a) => (
        <rect key={a} x={cx - 1.35} y={cy - 6.5} width="2.7" height="13" rx="0.5" transform={`rotate(${a} ${cx} ${cy})`} />
      ))}
    </g>
  );
}

/** Símbolo do CondoGest: prédio dentro de um anel aberto, com a engrenagem (gestão) na abertura. */
export function LogoSimbolo({ className, titulo = "CondoGest" }: { className?: string; titulo?: string }) {
  const id = useId().replace(/:/g, "");
  const janelas = `cg-janelas-${id}`;
  const furo = `cg-furo-${id}`;
  return (
    <svg viewBox="0 0 48 48" className={cn("size-8", COR_MARCA, className)} role="img" aria-label={titulo}>
      <defs>
        <mask id={janelas}>
          <rect width="48" height="48" fill="white" />
          {/* janelas e porta recortadas */}
          <rect x="19.2" y="22.6" width="3.2" height="3.2" rx="0.4" fill="black" />
          <rect x="25.6" y="22.6" width="3.2" height="3.2" rx="0.4" fill="black" />
          <rect x="19.2" y="27.8" width="3.2" height="3.2" rx="0.4" fill="black" />
          <rect x="25.6" y="27.8" width="3.2" height="3.2" rx="0.4" fill="black" />
          <rect x="12.6" y="28.4" width="2" height="2.4" rx="0.3" fill="black" />
          <rect x="12.6" y="32.6" width="2" height="2.4" rx="0.3" fill="black" />
          <rect x="33.4" y="28.4" width="2" height="2.4" rx="0.3" fill="black" />
          <rect x="33.4" y="32.6" width="2" height="2.4" rx="0.3" fill="black" />
          <rect x="21.9" y="33.2" width="4.2" height="6" rx="0.4" fill="black" />
        </mask>
        <mask id={furo}>
          <rect width="48" height="48" fill="white" />
          <circle cx="37.2" cy="9.4" r="2.1" fill="black" />
        </mask>
      </defs>
      {/* anel aberto no canto superior direito, onde fica a engrenagem */}
      <path d="M43.14 18.19A20 20 0 1 1 27.85 4.37" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M12.8 20.8 24 14.2l11.2 6.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="currentColor" mask={`url(#${janelas})`}>
        <rect x="16.8" y="19.6" width="14.4" height="19.4" rx="0.8" />
        <rect x="11" y="25.6" width="5.8" height="13.4" rx="0.6" />
        <rect x="31.2" y="25.6" width="5.8" height="13.4" rx="0.6" />
      </g>
      <Engrenagem cx={37.2} cy={9.4} mascara={furo} />
    </svg>
  );
}

export function Logo({ className, compacto = false }: { className?: string; compacto?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoSimbolo className="size-8 shrink-0" />
      {!compacto && (
        <span className={cn("text-[1.35rem] leading-none font-extrabold tracking-tight", COR_MARCA)}>CondoGest</span>
      )}
    </span>
  );
}
