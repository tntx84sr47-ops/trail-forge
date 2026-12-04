import './style.css';
// Isolated labs never create a second renderer, join a room or start autosave.
if (new URLSearchParams(location.search).get('gfxlab') === '1') {
  (await import('./labs/graphics')).mountGraphicsLab();
} else {
  await import('./main');
}
