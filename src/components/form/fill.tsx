"use client";

import { createContext, type ReactNode, useContext, useRef } from "react";
import type { DraftLine } from "@/schema/workload";

// Carries the prompt box's lines (components/home/PromptBox.tsx) to the form
// further down the page (Calculator, which puts its function here). A ref, so
// neither renders when the other changes.
type Fill = (lines: DraftLine[]) => void;
const FillContext = createContext<{ current: Fill | null }>({ current: null });

export function FillProvider({ children }: { children: ReactNode }) {
  return (
    <FillContext value={useRef<Fill | null>(null)}>{children}</FillContext>
  );
}
export const useFill = () => useContext(FillContext);
