import { Calculator } from "@/components/form/Calculator";
import { modelChoices } from "@/components/form/draft";
import { snapshot } from "@/data/snapshots/2026-12-20";

const models = modelChoices(snapshot);

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[760px] px-6 py-12 max-[480px]:px-4 sm:py-16">
      <h1 className="text-[28px]/[34px] font-semibold tracking-tight sm:text-[36px]/[40px]">
        Grade your LLM bill
      </h1>
      <p className="mt-3 text-muted">
        Describe your workload. See what it costs today, what it could cost, and
        the source for every number.
      </p>
      <div className="mt-8">
        <Calculator models={models} />
      </div>
    </main>
  );
}
