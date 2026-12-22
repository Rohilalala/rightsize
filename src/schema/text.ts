// Free text made fit to store: the schemas (workload.ts) refuse control
// characters and lone surrogates, so a pasted tab or line break becomes one
// space and a lone surrogate is dropped. A leaf with no imports.
export const oneLine = (text: string): string =>
  text
    .replace(/\p{Cs}/gu, "")
    .replace(/[\s\p{Cc}]+/gu, " ")
    .trim();
