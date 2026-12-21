import { formatUsd, isZeroUsd } from "./format";

// A dollar figure in the text face with tabular digits. With `saving`, zero reads "—" ("none" to
// screen readers); with `minus`, a saving reads "−$1,280".
export function Money(props: {
  value: number;
  saving?: boolean;
  minus?: boolean;
}) {
  const text = formatUsd(props.value);
  const none = (props.saving || props.minus) && isZeroUsd(props.value);
  return (
    <span className="whitespace-nowrap tabular-nums">
      {none ? (
        <>
          <span aria-hidden="true">—</span>
          <span className="sr-only">none</span>
        </>
      ) : props.minus ? (
        `−${text}`
      ) : (
        text
      )}
    </span>
  );
}
