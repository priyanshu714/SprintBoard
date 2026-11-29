import Card from '../models/Card.js';
import List from '../models/List.js';

const MIN_GAP = 1e-6;
const rebalance = async (Model, filter) => {
  const docs = await Model.find(filter).sort({ position: 1 }).select('position');
  let tight = false;
  for (let i = 1; i < docs.length; i++) if (docs[i].position - docs[i - 1].position < MIN_GAP) { tight = true; break; }
  if (!tight) return null;
  await Model.bulkWrite(docs.map((d, i) => ({ updateOne: { filter: { _id: d._id }, update: { position: (i + 1) * 1000 } } })));
  return Model.find(filter).sort({ position: 1 }).select('position');
};
export const rebalanceCards = (listId) => rebalance(Card, { listId });
export const rebalanceLists = (boardId) => rebalance(List, { boardId });
