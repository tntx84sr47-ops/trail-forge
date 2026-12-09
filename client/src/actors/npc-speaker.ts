/** LEAD D-2b (owner idea 18): the villager who speaks the quest line on screen. quest-ui sets it, main hands it to the villager scene (talk gesture) and the
 *  FaunaView turns that villager to the hero, so the world says the line (a speech marker is already over their head). Client-only, nothing saved. */
let speaker: string | null = null;
export function setQuestSpeaker(id: string | null | undefined): void { speaker = id ?? null; }
export function questSpeaker(): string | null { return speaker; }
if (typeof window !== 'undefined') (window as unknown as { __tfSpeaker?: () => string | null }).__tfSpeaker = () => speaker; // test / QA read-out
