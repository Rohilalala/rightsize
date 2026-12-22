import type { PartOption } from "@/app/prompt";

// A part's answers as buttons, each with what it means. `picked` marks the
// one already in the text.
export function Answers(props: {
  labelledBy: string;
  options: PartOption[];
  picked?: (o: PartOption) => boolean;
  onPick: (o: PartOption) => void;
}) {
  return (
    <ul
      aria-labelledby={props.labelledBy}
      className="relative -mx-1 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto p-1 md:grid-cols-3 [@media(max-height:520px)]:max-h-32"
    >
      {props.options.map((o) => {
        const on = props.picked?.(o);
        return (
          <li key={o.label}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => props.onPick(o)}
              className={`flex h-full min-h-14 w-full cursor-pointer flex-col justify-center rounded-row px-4 py-2.5 text-left transition-[color,background-color] duration-150 hover:bg-action hover:text-on-action motion-reduce:transition-none ${on ? "bg-action text-on-action" : "ring-1 ring-inset ring-control"}`}
            >
              <span className="font-name tracking-name">{o.label}</span>
              {o.hint && (
                <span className="text-[15px]/[21px] opacity-80">{o.hint}</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
