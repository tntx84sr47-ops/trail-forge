/**
 * LIVEOPS S-279a028: hub notices for the grown-ups of a room, shown as the panels' one-line toast.
 * 'child_hardcore': a child profile tried to enter this Hardcore world and was refused (adults-only).
 * 'ask_bring' (S-679472b): a family member asks this phone's player to bring an item; 'ask_sent' / 'ask_offline' / 'ask_slow' answer the asker.
 */
import type { NetEvent } from './tf-client';
import { t } from '../i18n';
import { localToast, nameOf } from '../ui/panels/text';
import { noticeText } from './notice-text';

export function mountNoticeToasts(net: { on(fn: (e: NetEvent) => void): unknown }): void {
  net.on((e) => {
    if (e.k !== 'notice') return;
    const txt = noticeText(e.code, e.name, t, e.item, nameOf);
    if (txt) localToast(txt, 6000);
  });
}
