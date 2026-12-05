/**
 * L-i18n (Grok G81 / G83 / G97 candidates, Lead silent): the English literals still hard-coded in hud.ts's
 * controls, parental and photo panels, mapped to i18n keys. Pure data (no DOM) so a root test can check that the
 * EN text of every key is exactly the literal (English stays as it is) and that RU has every key.
 * `exact`: a whole trimmed text node or <option> label. `prefix`: a text node that starts with the literal
 * ("Inbox: …"), only the literal part is swapped.
 */
export const PANEL_I18N_EXACT: Readonly<Record<string, string>> = {
  'Look sense': 'controls.look_sense',
  'Invert look Y': 'controls.invert_y',
  'Button size': 'controls.btn_size',
  Opacity: 'controls.opacity',
  'Left-hand layout': 'controls.left_hand',
  'Auto camera behind': 'controls.auto_cam',
  'Layout editor (drag buttons)': 'controls.layout_edit',
  'Reset defaults': 'controls.reset',
  'Set PIN': 'parental.set_pin',
  Unlock: 'parental.unlock',
  'Break min': 'parental.break_min',
  Quiet: 'parental.quiet',
  'Co-op seat': 'parental.seat',
  'Helper: goal': 'parental.helper_goal',
  'Helper: gift': 'parental.helper_gift',
  'Ack break': 'parental.ack_break',
  child: 'parental.role_child',
  adult: 'parental.role_adult',
  parent: 'parental.role_parent',
  contrast: 'parental.a11y_contrast',
  'one-hand': 'parental.a11y_onehand',
  colorblind: 'parental.a11y_colorblind',
  vibrate: 'parental.a11y_vibrate',
  text: 'parental.a11y_text',
  '📷 Snap': 'photo.snap',
  plain: 'photo.frame_plain',
  oak: 'photo.frame_oak',
  moon: 'photo.frame_moon',
  trail: 'photo.frame_trail',
  native: 'album.tag_native',
  invasive: 'album.tag_invasive',
  protected: 'album.tag_protected',
};
export const PANEL_I18N_PREFIX: Readonly<Record<string, string>> = {
  'Inbox:': 'parental.inbox',
  'Stickers:': 'photo.stickers',
};
/** Panels whose body is localized this way (others are left untouched). */
export const PANEL_I18N_PANELS: readonly string[] = ['controls', 'parental', 'photo', 'album'];
