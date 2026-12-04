/**
 * Online, the replica marks the local player as `host` so the local sim treats it as the active body. Rights need the real
 * host: the local player is the host only when nobody else in the room is.
 */
export function rightsView<S extends { activeId: string; players: Record<string, { host: boolean }> }>(state: S): S {
  const me = state.players[state.activeId];
  if (!me) return state;
  const other = Object.values(state.players).some((p) => p !== me && p.host);
  return { ...state, players: { ...state.players, [state.activeId]: { ...me, host: !other } } };
}
