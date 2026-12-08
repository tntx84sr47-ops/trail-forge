/** LIVEOPS S-279a028: toast text of a hub notice, or null for one this build does not know. Pure (no i18n at import). */
export function noticeText(code: string, name: string, tr: (k: string) => string): string | null {
  if (code !== 'child_hardcore') return null;
  const who = name.trim() || tr('liveops.notice_someone');
  return tr('liveops.notice_child_hardcore').replace('{name}', who);
}
