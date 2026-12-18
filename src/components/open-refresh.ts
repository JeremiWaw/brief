let settle: () => void = () => {};
const settled = new Promise<void>((resolve) => {
  settle = resolve;
});

export function settleOpenRefresh(): void {
  settle();
}

export function openRefreshSettled(timeoutMs: number): Promise<void> {
  return Promise.race([settled, new Promise<void>((resolve) => setTimeout(resolve, timeoutMs))]);
}
