// Server commands must use these transitions; a role check is also required.
export const transitions = Object.freeze({
  order: { draft: ['awaiting_payment', 'cancelled'], awaiting_payment: ['paid', 'cancelled'], paid: ['processing'], processing: ['fulfilled'], fulfilled: [], cancelled: [] },
  payment: { pending: ['succeeded', 'failed', 'cancelled'], succeeded: [], failed: [], cancelled: [] },
  refund: { new: ['reviewing'], reviewing: ['approved', 'rejected'], approved: ['processing'], processing: ['completed'], completed: [], rejected: [] },
  appointment: { requested: ['confirmed', 'cancelled'], confirmed: ['completed', 'no_show', 'cancelled'], completed: [], no_show: [], cancelled: [] },
  ticket: { new: ['in_progress'], in_progress: ['waiting', 'resolved'], waiting: ['in_progress', 'resolved'], resolved: ['closed', 'in_progress'], closed: ['in_progress'] },
  review: { pending: ['published', 'rejected'], published: ['hidden'], rejected: ['pending'], hidden: ['pending'] },
});

export function assertTransition(entity, from, to) {
  if (!Object.hasOwn(transitions, entity) || !Object.hasOwn(transitions[entity], from)
    || !transitions[entity][from].includes(to)) {
    throw new Error(`Invalid ${entity} transition: ${from} -> ${to}`);
  }
  return to;
}
