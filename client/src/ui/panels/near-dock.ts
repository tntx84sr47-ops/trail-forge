/**
 * G149: stack near-action chips (Post / Board / Sawmill / Exchange) in one left column
 * so they stop covering vitals and combat orbs.
 */
const CHIP_IDS = ['tf-parcel-chip', 'tf-board-chip', 'tf-sawmill-chip', 'tf-exch-chip'] as const;

export interface NearDockUi {
  update(): void;
}

export function mountNearDock(root: HTMLElement): NearDockUi {
  let dock = root.querySelector('#tf-near-dock') as HTMLElement | null;
  if (!dock) {
    dock = document.createElement('div');
    dock.id = 'tf-near-dock';
    dock.className = 'tf-near-dock';
    root.appendChild(dock);
  }

  return {
    update() {
      for (const id of CHIP_IDS) {
        const chip = document.getElementById(id);
        if (!chip || !dock) continue;
        if (chip.parentElement !== dock) dock.appendChild(chip);
        chip.classList.add('tf-near-dock-chip');
      }
    },
  };
}
