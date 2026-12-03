import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-xl border border-border bg-surface shadow-[0_1px_2px_rgba(15,31,29,0.04)]", className)}
      {...props}
    />
  );
}

export function CardHeader({
  titulo,
  descricao,
  acoes,
  className,
  icone,
  nivel: Titulo = "h2",
}: {
  titulo: ReactNode;
  descricao?: ReactNode;
  acoes?: ReactNode;
  icone?: ReactNode;
  className?: string;
  nivel?: "h2" | "h3";
}) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-3 px-4 pt-5 sm:px-6 sm:pt-6", className)}>
      <div className="flex min-w-0 flex-[1_1_16rem] items-start gap-3">
        {icone && <div className="mt-0.5 shrink-0 text-muted">{icone}</div>}
        <div className="min-w-0">
          <Titulo className="text-[1.05rem] leading-snug font-bold text-foreground">{titulo}</Titulo>
          {descricao && <p className="mt-0.5 text-[0.8125rem] text-muted">{descricao}</p>}
        </div>
      </div>
      {acoes && <div className="flex shrink-0 items-center gap-2">{acoes}</div>}
    </header>
  );
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("p-4 sm:p-6", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("border-t border-border px-4 py-3 text-sm text-muted sm:px-6", className)} {...props} />;
}
