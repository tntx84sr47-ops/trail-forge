/**
 * LIVEOPS S-4fa11e9 (pure): the village simulation (shared/villages/sim.ts) puts the RUSSIAN village name into every
 * village toast — caravan, built, tier, raid, raid repelled, war — so an English phone read «Caravan Озёрная → Лесная».
 * The client swaps each name for that village's name in the phone's language. Only `toast.village_*` keys and only the
 * name arguments are touched; a name that is not a known village stays as it is.
 */
type Named = { name: { ru: string; en: string } };
export const VILLAGE_NAME_ARGS = ['name', 'from', 'to'] as const;

export function localizeVillageArgs<A extends Record<string, string | number> | undefined>(key: string, args: A, villages: readonly Named[] | undefined, lang: 'ru' | 'en'): A {
  if (!args || !key.startsWith('toast.village_') || !villages?.length) return args;
  let out: Record<string, string | number> | null = null;
  for (const k of VILLAGE_NAME_ARGS) {
    const v = args[k];
    if (typeof v !== 'string') continue;
    const hit = villages.find((x) => x.name.ru === v || x.name.en === v);
    const want = hit ? hit.name[lang] : v;
    if (want !== v) (out ??= { ...args })[k] = want;
  }
  return (out ?? args) as A;
}
