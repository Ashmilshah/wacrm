// ------------------------------------------------------------
// `lead_quiet` condition: "the customer has gone quiet".
//
// Built for follow-up automations (first inbound → Wait → If lead is
// quiet → send a nudge). The branch is "yes" only when a follow-up is
// actually appropriate:
//
//   - the conversation is not closed,
//   - the LAST message in the conversation was ours (agent or bot), so
//     the ball is in the customer's court — if the customer spoke last,
//     we owe them a reply and nagging would be wrong,
//   - the customer's last message is at least `hours` old,
//   - the contact has no deal already marked won or lost.
//
// The operand is the number of hours, e.g. "3" or "20".
// ------------------------------------------------------------

/** Hard upper bound for the operand: 30 days. */
export const LEAD_QUIET_MAX_HOURS = 720

/** Parse the condition operand; null when it isn't a usable hour count. */
export function parseQuietHours(operand: unknown): number | null {
  if (typeof operand !== 'string' && typeof operand !== 'number') return null
  // Number('') is 0, so a blank operand falls out at `raw < 1`.
  const raw = typeof operand === 'number' ? operand : Number(operand.trim())
  if (!Number.isFinite(raw) || raw < 1 || raw > LEAD_QUIET_MAX_HOURS) return null
  return raw
}

export interface LeadQuietFacts {
  /** conversations.status, or null when the contact has no conversation. */
  conversationStatus: string | null
  /** created_at of the customer's most recent message. */
  lastCustomerMessageAt: string | null
  /** sender_type of the most recent message in the conversation. */
  lastMessageSender: string | null
  /** True if any of the contact's deals is already won or lost. */
  hasClosedDeal: boolean
}

export function isLeadQuiet(facts: LeadQuietFacts, hours: number, now: Date = new Date()): boolean {
  if (!facts.conversationStatus || facts.conversationStatus === 'closed') return false
  if (facts.hasClosedDeal) return false
  if (!facts.lastCustomerMessageAt) return false
  if (facts.lastMessageSender !== 'agent' && facts.lastMessageSender !== 'bot') return false
  const last = Date.parse(facts.lastCustomerMessageAt)
  if (!Number.isFinite(last)) return false
  return now.getTime() - last >= hours * 3_600_000
}
