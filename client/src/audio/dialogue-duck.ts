/**
 * G175: when story / NPC dialogue owns the screen, duck SFX hard so text/VO reads.
 * Music already soft-ducks via menuDuck; this is the effects/world cut.
 */
export const DIALOGUE_SFX_MUL = 0.22;
export const DIALOGUE_AMB_MUL = 0.28;
export const DIALOGUE_MUSIC_MUL = 0.35;

export interface DialogueDuckInput {
  dialog: unknown | null | undefined;
  panel: string | null | undefined;
  sceneCount?: number;
}

/** True when a story card, quest scene, or NPC dialog is up. */
export function shouldDialogueDuck(i: DialogueDuckInput): boolean {
  if (i.dialog != null) return true;
  if ((i.sceneCount ?? 0) > 0) return true;
  if (i.panel === 'dialog') return true;
  return false;
}
