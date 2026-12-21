"use client";

import { useEffect, useId, useRef, useState } from "react";
import { control } from "@/components/control";

// The report URL in a read-only field and a button that copies it. Without
// the Clipboard API, or when it refuses, the field's text is selected and the
// user is told how to copy it.
export function CopyLink({ url }: { url: string }) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");

  useEffect(() => {
    if (state !== "copied") return;
    const t = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(t);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      field.current?.focus();
      field.current?.select();
      setState("manual");
    }
  }

  return (
    <div className="mt-4">
      <label htmlFor={id} className="text-sm font-medium">
        Report link
      </label>
      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          ref={field}
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className={`${control} font-mono text-sm`}
        />
        <button
          type="button"
          onClick={copy}
          className="min-h-11 shrink-0 rounded-lg border border-accent bg-surface px-5 font-medium text-accent transition-[color,background-color] duration-150 hover:bg-accent-tint motion-reduce:transition-none sm:min-w-32"
        >
          {state === "copied" ? "Copied" : "Copy link"}
        </button>
      </div>
      <p aria-live="polite" className="mt-1.5 min-h-5 text-[13px] text-muted">
        {state === "copied" && "Link copied."}
        {state === "manual" && "Select the link and copy it."}
      </p>
    </div>
  );
}
