import { errorCodes } from './audit.mjs';

export const errors = [
  ['21610', 'Recipient opted out', 'Check the contact’s opt-out and SMS DND status. Follow the approved re-opt-in process if appropriate.', 'A customer replied STOP, then a workflow tried to send them a reminder.'],
  ['30003', 'Unreachable destination', 'Confirm that the destination is active and can receive SMS. Check whether this happened to other recipients.', 'The message fails for one recipient on a line that is temporarily unreachable.'],
  ['30004', 'Message blocked', 'Check the recipient’s opt-out status, prior blocks, and account messaging restrictions.', 'A contact has SMS DND enabled and an outbound message shows Message blocked.'],
  ['30005', 'Unknown destination', 'Confirm the phone number with the recipient and check if the line is active.', 'The contact’s old or mistyped phone number returns Unknown destination.'],
  ['30006', 'Landline or unreachable carrier', 'Check the destination’s line type and SMS capability.', 'An SMS was sent to a business desk line that cannot receive texts.'],
  ['30007', 'Message filtered', 'Review the exact failed SMS, sender and recipient number types, consent, and registration.', 'The failed conversation shows Error 30007: Message filtered.', '#filtering'],
  ['30008', 'Unknown delivery error', 'Collect failed examples and check for a common carrier or destination pattern. Escalate if it persists.', 'Several sends failed without a more specific carrier error.'],
  ['30023', 'Daily message cap reached', 'Check sending volume for the brand and the carrier-specific daily cap.', 'Messages to one carrier start failing later during a high-volume send.'],
  ['30032', 'Toll-free verification required', 'Check the exact sender’s verification status. If it was rejected, review the rejection details.', 'A Pending Verification toll-free sender tried to send to a US mobile.', '#toll-free'],
  ['30033', 'A2P campaign suspended', 'Check Trust Center and contact HighLevel Support about the suspension.', 'A previously approved campaign now shows Suspended.'],
  ['30034', 'Sender not registered for A2P', 'Check campaign approval, number association, and the exact sender’s A2P Verified status.', 'A newly assigned local number is not linked to the approved campaign.'],
  ['30037', 'Outbound messaging disabled', 'Contact HighLevel Support to review the account-level restriction.', 'Several otherwise valid outbound SMS sends fail across the sub-account.'],
  ['30893', 'A2P sample message rejected', 'Match representative sample messages to the campaign use case and include the applicable sender and opt-out language.', 'The campaign was submitted for appointment reminders, but the samples show a marketing offer.', '#a2p'],
  ['30908', 'A2P Privacy Policy missing', 'Check the direct privacy-policy URL and its visibility in the consent flow.', 'A campaign rejection says the reviewer could not locate a Privacy Policy.', '#a2p'],
  ['30507', 'Toll-free consent and use case mismatch', 'Check that the consent disclosure covers the same message types as the submitted use case.', 'The opt-in says billing updates, but the request describes promotional campaigns.', '#toll-free'],
  ['30509', 'Toll-free opt-in URL inaccessible', 'Open the exact submitted URL without signing in and supply public evidence if necessary.', 'The reviewer opens the consent link and sees a login prompt.', '#toll-free'],
];

export function lookupErrors(text) {
  const query = (text || '').trim().toLowerCase();
  const codes = new Set(errorCodes(query));
  if (codes.size) return errors.filter(error => codes.has(error[0]));
  const words = query.split(/\s+/).filter(Boolean);
  return errors.filter(error => words.every(word => error.slice(0, 4).join(' ').toLowerCase().includes(word)));
}

export function feedbackDraft(category, summary, detail) {
  const categories = { improvement: 'Improvement', correction: 'Correction', missing: 'Missing feature', bug: 'Something is broken' };
  const title = (summary || '').trim();
  const description = (detail || '').trim();
  if (!Object.hasOwn(categories, category)) return { error: 'Choose a feedback type.' };
  if (title.length < 5 || title.length > 100 || /[\r\n]/.test(title)) return { error: 'Enter a one-line summary between 5 and 100 characters.' };
  if (description.length < 10 || description.length > 1200) return { error: 'Enter between 10 and 1,200 characters of detail.' };
  const url = new URL('https://github.com/vishnunair128/messaging-desk/issues/new');
  url.searchParams.set('title', '[' + categories[category] + '] ' + title);
  url.searchParams.set('body', 'Feedback type: ' + categories[category] + '\n\n' + description);
  return { url: url.href };
}
