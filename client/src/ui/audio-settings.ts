import type { Game } from '@shared/types.ts';
import { inQuietHours } from '@shared/parental.ts';
import { getLocale } from '../i18n';
import { audioEngine } from '../audio/engine';
import { saveMix, type AudioMix } from '../audio/mix';
import { MIX_PRESETS, mixPreset, normalizeMix, type MixPresetId } from '../audio/mix-presets';

/**
 * G171: Mix panel — Master / Music / World / SFX (+ presets).
 * Injected into pause/title menu. Master/mute stay in state.audio; buses in local mix.
 */
export function mountAudioSettings(el: HTMLElement, game: Game): void {
  if (el.querySelector('[data-audio-settings]')) return;
  const old = el.querySelector<HTMLInputElement>('#vol');
  if (!old) return;
  const anchor = old.closest('label');
  if (!anchor) return;
  const locale = getLocale();
  const tr = (en: string, ru: string) => (locale === 'ru' ? ru : en);

  const section = document.createElement('section');
  section.dataset.audioSettings = '1';
  section.id = 'tf-mix-panel';
  section.style.cssText =
    'display:grid;gap:10px;padding:12px;border:1px solid #a88348;border-radius:9px;background:#273022;color:#f3e4cc;';

  const title = document.createElement('strong');
  title.textContent = tr('Audio mix', 'Микшер звука');
  section.append(title);

  const hint = document.createElement('small');
  hint.style.opacity = '0.85';
  hint.textContent = tr(
    'Master · Music · World · SFX. Presets tune the three buses.',
    'Общая · Музыка · Мир · Эффекты. Пресеты настраивают шины.',
  );
  section.append(hint);

  let mix: AudioMix = normalizeMix(audioEngine.getMix());

  const updateMaster = (master: number, muted: boolean) => {
    const s = game.state;
    const q = inQuietHours(s.parental);
    const v = Math.min(q ? 0.25 : 1, Math.max(0, master));
    game.command({ type: 'setAudio', master: v, muted });
    audioEngine.configure(
      v,
      muted,
      q,
      s.batterySaver,
      s.parental.profile === 'adult' && s.parental.hardcoreUnlocked && !s.familyMode,
    );
  };

  const applyMix = (next: AudioMix) => {
    mix = normalizeMix(next);
    audioEngine.setMix(mix.effects, mix.music, mix.ambience);
    saveMix(mix);
    syncSliders();
    syncPresets();
  };

  const addRange = (name: string, value: number, onInput: (value: number) => void, max = 1) => {
    const label = document.createElement('label');
    label.style.cssText = 'display:grid;grid-template-columns:1fr auto;align-items:center;gap:6px;';
    const span = document.createElement('span');
    span.textContent = name;
    const out = document.createElement('output');
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = String(max * 100);
    input.step = '1';
    input.value = String(Math.round(Math.min(max, value) * 100));
    input.setAttribute('aria-label', name);
    input.style.cssText = 'grid-column:1/-1;width:100%;min-height:28px;accent-color:#bd9959;';
    out.value = input.value + '%';
    input.addEventListener('input', () => {
      out.value = input.value + '%';
      onInput(Number(input.value) / 100);
    });
    label.append(span, out, input);
    section.append(label);
    return input;
  };

  const master = addRange(
    tr('Master', 'Общая'),
    game.state.audio.master,
    (v) => updateMaster(v, game.state.audio.muted),
    inQuietHours(game.state.parental) ? 0.45 : 1,
  );

  // World = ambience bus · SFX = effects bus
  const music = addRange(tr('Music', 'Музыка'), mix.music, (v) => applyMix({ ...mix, music: v }));
  const world = addRange(tr('World', 'Мир'), mix.ambience, (v) => applyMix({ ...mix, ambience: v }));
  const sfx = addRange(tr('SFX', 'Эффекты'), mix.effects, (v) => applyMix({ ...mix, effects: v }));

  const syncSliders = () => {
    music.value = String(Math.round(mix.music * 100));
    (music.nextElementSibling as HTMLOutputElement | null); // noop keep structure
    music.parentElement!.querySelector('output')!.value = music.value + '%';
    world.value = String(Math.round(mix.ambience * 100));
    world.parentElement!.querySelector('output')!.value = world.value + '%';
    sfx.value = String(Math.round(mix.effects * 100));
    sfx.parentElement!.querySelector('output')!.value = sfx.value + '%';
  };

  const presets = document.createElement('div');
  presets.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;';
  presets.setAttribute('role', 'group');
  presets.setAttribute('aria-label', tr('Mix presets', 'Пресеты микшера'));
  const presetBtns = new Map<MixPresetId, HTMLButtonElement>();
  for (const p of MIX_PRESETS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mixPreset = p.id;
    b.textContent = tr(p.en, p.ru);
    b.style.cssText =
      'flex:1;min-width:72px;min-height:40px;padding:6px 10px;background:#3a4a32;border:1px solid #8a9a70;border-radius:8px;color:#f3e4cc;';
    b.onclick = () => applyMix(mixPreset(p.id));
    presets.append(b);
    presetBtns.set(p.id, b);
  }
  section.append(presets);

  const syncPresets = () => {
    const active = MIX_PRESETS.find(
      (p) =>
        Math.abs(p.mix.effects - mix.effects) < 0.03 &&
        Math.abs(p.mix.music - mix.music) < 0.03 &&
        Math.abs(p.mix.ambience - mix.ambience) < 0.03,
    )?.id;
    for (const [id, b] of presetBtns) {
      const on = id === active;
      b.setAttribute('aria-pressed', String(on));
      b.style.background = on ? '#69482b' : '#3a4a32';
      b.style.borderColor = on ? '#c6a267' : '#8a9a70';
    }
  };
  syncPresets();

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;';
  const button = (s: string) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = s;
    b.style.cssText =
      'flex:1;min-height:44px;padding:8px 12px;background:#69482b;border:1px solid #c6a267;border-radius:8px;color:#fff;';
    row.append(b);
    return b;
  };
  const mute = button('');
  const renderMute = () => {
    mute.textContent = game.state.audio.muted ? tr('Unmute', 'Включить звук') : tr('Mute', 'Без звука');
    mute.setAttribute('aria-pressed', String(game.state.audio.muted));
  };
  renderMute();
  mute.onclick = () => {
    updateMaster(Number(master.value) / 100, !game.state.audio.muted);
    renderMute();
  };
  const test = button(tr('Test SFX', 'Проверить эффект'));
  test.onclick = () => {
    void audioEngine.ensure().then(() => {
      updateMaster(Number(master.value) / 100, game.state.audio.muted);
      audioEngine.play('ui-click');
    });
  };
  section.append(row);

  if (inQuietHours(game.state.parental)) {
    const note = document.createElement('small');
    note.textContent = tr('Quiet hours: master max 25%.', 'Тихие часы: общая громкость до 25%.');
    section.append(note);
  }

  anchor.hidden = true;
  anchor.after(section);
}
