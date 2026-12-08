/**
 * ITEMS I8: "Professions" section of the skills panel — smith, tailor, woodcutter, miner, forager, learned by doing
 * (shared/professions.ts). Read-only (no buttons): ranks come from the member's own crafting / gathering, never from points.
 * Inserted by one `// ==== ITEMS ====` hook line in hud.ts after the skill cards. RU/EN through i18n.
 */
import type { GameState } from '@shared/types.ts';
import { PROFESSIONS, PROF_GATHER, profProgress, type Profession } from '@shared/professions.ts';
import { headlineTitle, rankTitle } from '@shared/guild-titles.ts';
import { SKILL_MAX_RANK, ranksOf, skillPointsFree } from '@shared/skills.ts';
import { t } from '../../i18n';
import { esc } from '../gicon';
import { ensureItemsCss } from './items-art.ts';

const ICON: Record<Profession, string> = { smith: '⚒️', tailor: '🧵', woodcutter: '🪓', miner: '⛏️', forager: '🌿' };
const CSS = `
.prof-box { margin: 10px 0 4px; }
.prof-box h4 { margin: 0 0 4px; font-size: 14px; }
.prof-box > small { display: block; opacity: .75; margin-bottom: 6px; }
.prof-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; }
.prof-card { display: grid; grid-template-columns: auto 1fr; gap: 2px 8px; align-items: center; padding: 8px 10px; border-radius: 12px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12); }
.prof-card .pi { grid-row: span 3; font-size: 22px; }
.prof-card b { font-size: 13px; }
.prof-ttl { color: #e8bd68; font-weight: 700; }
.prof-box > .prof-head { opacity: 1; color: #e8bd68; }
.prof-card small { font-size: 11px; opacity: .8; }
.prof-bar { height: 8px; border-radius: 999px; background: rgba(255,255,255,.12); overflow: hidden; }
.prof-bar i { display: block; height: 100%; background: #e8bd68; }
`;

/** Effect line of a profession at its rank (what it actually does now). */
function effect(p: Profession, rank: number): string {
  if (p === 'smith' || p === 'tailor') return t(`prof.fx.${p}`).replace('{n}', String(rank));
  return t('prof.fx.gather').replace('{n}', String(Math.round(rank * PROF_GATHER * 100)));
}

/**
 * RANGED-1 R-I2: the marksman card (sling + bow), drawn like hud's skill cards; its `data-skill="marksman"` button uses
 * hud's own spendSkill binding (the ITEMS command hook spends the point). +5 % of the ranged mastery per rank.
 */
export function marksmanCardHtml(st: GameState): string {
  const me = st.player.id;
  if (!(me in st.skills)) return '';
  const r = ranksOf(st, me).marksman ?? 0;
  const free = skillPointsFree(st, me);
  const can = free > 0 && r < SKILL_MAX_RANK;
  const pips = Array.from({ length: SKILL_MAX_RANK }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('');
  return `<div class="skill-list" data-items-marksman><div class="skill-card" data-branch="marksman"><span class="skill-ico">🎯</span><div class="skill-txt"><b>${esc(t('skills.branch.marksman'))}</b><small>${esc(t('skills.desc.marksman').replace('{n}', String(r * 5)))}</small><div class="skill-pips">${pips}</div></div><button type="button" class="skill-plus" data-skill="marksman" ${can ? '' : 'disabled'}>${r >= SKILL_MAX_RANK ? esc(t('skills.max')) : '+'}</button></div></div>`;
}

export function professionsHtml(st: GameState): string {
  ensureItemsCss('items-skills-css', CSS);
  const cards = PROFESSIONS.map((p) => {
    const pr = profProgress(st, p);
    const pct = pr.next === null ? 100 : Math.round(((pr.xp - pr.from) / (pr.next - pr.from)) * 100);
    const lvl = pr.next === null ? t('skills.max') : `${pr.xp}/${pr.next}`;
    return `<div class="prof-card" data-prof="${p}" data-rank="${pr.rank}"><span class="pi">${ICON[p]}</span><b>${esc(t('prof.' + p))} · ${esc(t('prof.rank'))} ${pr.rank}/5</b><div class="prof-bar"><i style="width:${pct}%"></i></div><small><span class="prof-ttl" data-title="${rankTitle(pr.rank)}">${esc(t('prof.title.' + rankTitle(pr.rank)))}</span> · ${esc(lvl)} · ${esc(effect(p, pr.rank))}</small></div>`;
  }).join('');
  const hl = headlineTitle(st);
  const head = hl ? `<small class="prof-head" data-headline="${hl.title}"><b>${esc(t('prof.headline'))}:</b> ${esc(t('prof.title.' + hl.title))} · ${esc(t('prof.' + hl.prof))}</small>` : '';
  return `${marksmanCardHtml(st)}<div class="prof-box" data-items-profs><h4>${esc(t('prof.title'))}</h4>${head}<small>${esc(t('prof.note'))}</small><div class="prof-list">${cards}</div></div>`;
}
