/** LIVEOPS S-279a028: toast text of a hub notice, or null for one this build does not know. Pure (no i18n at import). */
const ASK = new Set(['ask_bring', 'ask_sent', 'ask_offline', 'ask_slow']);

export function noticeText(code: string, name: string, tr: (k: string) => string, item = '', itemName: (id: string) => string = (id) => id): string | null {
  const who = name.trim() || tr('liveops.notice_someone');
  if (code === 'child_hardcore') return tr('liveops.notice_child_hardcore').replace('{name}', who);
  // S-679472b «ask to bring it»: the receiver names the item in its own language
  if (ASK.has(code)) return tr('liveops.notice_' + code).replace('{name}', who).replace('{item}', item ? itemName(item) : '');
  return null;
}
