export function isLiveOpsShortcut(event: KeyboardEvent): boolean {
  if (!event.shiftKey) return false;
  if (event.key !== 'D' && event.key !== 'd') return false;
  const usesCmd = event.metaKey && !event.ctrlKey;
  const usesCtrl = event.ctrlKey && !event.metaKey;
  return usesCmd || usesCtrl;
}
