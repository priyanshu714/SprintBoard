// Single choke point for broadcasting to a board room.
export const room = (boardId) => `board:${boardId}`;
export function emitBoard(req, event, payload, clientMutationId) {
  req.app.get('io').to(room(req.board._id)).emit(event, { ...payload, clientMutationId, actorId: String(req.user._id) });
}
