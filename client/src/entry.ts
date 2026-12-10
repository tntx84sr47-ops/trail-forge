import './style.css';
// A laboratory must never run a second renderer or start network/autosave.
if (new URLSearchParams(location.search).get('heroproof') === '1') {
  document.getElementById('boot')?.remove();
  (await import('./labs/hero-vertical-lab')).mountHeroVerticalLab();
} else if (new URLSearchParams(location.search).get('gfxlab') === '1') {
  const { mountGraphicsLab } = await import('./labs/graphics');
  await mountGraphicsLab();
} else if (new URLSearchParams(location.search).get('exlab') === '1') {
  const { mountExchangeLab } = await import('./labs/exchange');
  mountExchangeLab();
} else if (new URLSearchParams(location.search).get('conlab') === '1') {
  const { mountConstructionLab } = await import('./labs/construction');
  mountConstructionLab();
} else if (new URLSearchParams(location.search).get('stlab') === '1') {
  const { mountStorageLab } = await import('./labs/storage');
  mountStorageLab();
} else if (new URLSearchParams(location.search).get('prlab') === '1') {
  const { mountProgressionLab } = await import('./labs/progression');
  mountProgressionLab();
} else if (new URLSearchParams(location.search).get('eslab') === '1') {
  const { mountEstateLab } = await import('./labs/estate');
  mountEstateLab();
} else if (new URLSearchParams(location.search).get('horsetacklab') === '1') { (await import('./labs/horse-tack')).mountHorseTackLab();
} else if (new URLSearchParams(location.search).get('horselifelab') === '1') { (await import('./labs/horse-life-art')).mountHorseLifeArtLab();
} else if (new URLSearchParams(location.search).get('regionalartlab') === '1') {
  (await import('./labs/regional-art')).mountRegionalArtLab();
} else if (new URLSearchParams(location.search).get('surfaceartlab') === '1') {
  (await import('./labs/surface-art')).mountSurfaceArtLab();
} else if (new URLSearchParams(location.search).get('biomeartlab') === '1') {
  (await import('./labs/living-biomes')).mountLivingBiomesLab();
} else if (new URLSearchParams(location.search).get('interiorartlab') === '1') {
  (await import('./labs/interior-art')).mountInteriorArtLab();
} else if (new URLSearchParams(location.search).get('actorcinemalab') === '1') {
  (await import('./labs/actor-cinema')).mountActorCinemaLab();
} else if (new URLSearchParams(location.search).get('forestartlab') === '1') {
  (await import('./labs/forest-art')).mountForestArtLab();
} else if (new URLSearchParams(location.search).get('equipmentcraftlab') === '1') {
  (await import('./labs/equipment-craft')).mountEquipmentCraftLab();
} else {
  await import('./main');
}
