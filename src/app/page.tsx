import { ApiExplorer } from "@/components/api-explorer";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex min-h-[72px] flex-wrap items-center justify-between gap-4 px-10">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-flex size-8 items-center justify-center rounded-lg bg-accent font-mono text-[13px] font-medium text-white"
          >
            am
          </span>
          <span className="text-lg font-semibold">Alexandra Masvidal</span>
        </div>
      </header>
      <ApiExplorer />
    </div>
  );
}
