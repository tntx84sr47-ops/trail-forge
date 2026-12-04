import './style.css';
// A laboratory must never run a second renderer or start network/autosave.
if (new URLSearchParams(location.search).get('gfxlab') === '1') {
  const { mountGraphicsLab } = await import('./labs/graphics');
  await mountGraphicsLab();
} else {
  await import('./main');
}
