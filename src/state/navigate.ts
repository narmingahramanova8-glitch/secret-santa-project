// Hash navigation. `replace` swaps the current entry (secret links leave history, contracts/links.md).
export function navigate(hash: string, { replace = false }: { replace?: boolean } = {}): void {
  if (replace) {
    history.replaceState(history.state, "", hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = hash;
  }
}

export const nowIso = () => new Date().toISOString();
