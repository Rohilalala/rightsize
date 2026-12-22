// A button's label that rolls to a second copy of itself when the button is
// hovered or focused (app/globals.css, ".roll-label"). The copy is generated
// content with empty alternative text, so the name is read and found once.
export function RollLabel({ children }: { children: string }) {
  return (
    <span className="roll-label" data-label={children}>
      <span>{children}</span>
    </span>
  );
}
