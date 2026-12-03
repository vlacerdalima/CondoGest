import { Navegacao } from "@/components/layout/navegacao";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <Navegacao />
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[74rem] px-4 pt-5 pb-12 sm:px-6 lg:px-10 lg:pt-8 lg:pb-14">{children}</div>
      </main>
    </div>
  );
}
