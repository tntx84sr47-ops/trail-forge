/**
 * The same switches as the URL, in Settings → Controls. A URL (?name=0 or 1) still wins.
 */
import { setPlayFlag, switched } from './play-flags.ts';
import { getLocale } from '../i18n';

const ROWS: { id: string; ru: string; en: string; robot: boolean }[] = [
  { id: 'cam', ru: 'Камера: обход, щипок, возврат за спину', en: 'Camera: avoid, pinch, return behind', robot: true },
  { id: 'ridefeel', ru: 'Плавная верховая камера и поворот', en: 'Riding camera glide and steering', robot: false },
  { id: 'promptact', ru: 'Подсказка на дереве — это кнопка', en: 'The prompt on a tree is a button', robot: false },
  { id: 'todbeat', ru: 'Малыш: сначала спешиться', en: 'Toddler: get off the horse first', robot: true },
];

export function mountPlaySettings(panel: HTMLElement): void {
  if (panel.querySelector('#tf-play-flags')) return;
  const box = document.createElement('div');
  box.id = 'tf-play-flags';
  const ru = getLocale() === 'ru';
  box.innerHTML = ROWS.map((r) => {
    const on = switched(r.id, r.robot);
    return `<label class="row"><input type="checkbox" data-play="${r.id}" ${on ? 'checked' : ''}/> ${ru ? r.ru : r.en}</label>`;
  }).join('');
  const look = panel.querySelector('[data-sec="c-look"]');
  if (look) look.append(box);
  else {
    const anchor = panel.querySelector('#cReset') ?? panel.querySelector('[data-x]');
    if (anchor) anchor.before(box);
    else panel.append(box);
  }
  box.querySelectorAll('input').forEach((el) => {
    el.addEventListener('change', () => {
      const id = (el as HTMLInputElement).dataset.play ?? '';
      setPlayFlag(id, (el as HTMLInputElement).checked);
    });
  });
}
