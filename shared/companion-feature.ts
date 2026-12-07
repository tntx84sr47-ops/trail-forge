/** LEAD (owner 2026-12-07: "Jacqueline — I asked you to remove her for now"). One switch for the optional companion.
 *  Off: every world hides her (`present = false`, marked `hiddenByFeature`), nothing about her is deleted.
 *  On again: worlds that had her get her back exactly as saved. Default ON in shared so tests and tools see the old behaviour;
 *  the live client and the room server turn it OFF (client: `?jac=1` brings her back for tests). */
let on = true;
export function setCompanionFeature(v: boolean): void { on = v; }
export function companionFeatureOn(): boolean { return on; }

type Jac = { present?: boolean; hiddenByFeature?: boolean };
/** Apply the switch to a world's companion; cheap, idempotent, called every tick. */
export function applyCompanionFeature(j: Jac | undefined): void {
  if (!j) return;
  if (!on) { if (j.present !== false) { j.present = false; j.hiddenByFeature = true; } }
  else if (j.hiddenByFeature) { j.present = true; delete j.hiddenByFeature; }
}
