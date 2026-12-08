import { estimateSms, a2pStep, tollFormat, tollSteps } from './logic.mjs';

const byId = id => document.getElementById(id);
const write = (id, value) => { byId(id).textContent = value; };
const numberFormat = new Intl.NumberFormat('en-US');
const views = [...document.querySelectorAll('.view')];
const nav = [...document.querySelectorAll('nav a')];
const message = byId('message');
const route = byId('route');
const recipients = byId('recipients');

function showView(focus = false) {
  const hash = location.hash;
  const active = views.find(view => hash === '#' + view.id) || views[0];
  for (const view of views) view.hidden = view !== active;
  for (const link of nav) {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (focus && hash !== '#main') active.querySelector('h1').focus();
}

const specialCharacters = new Map([
  ['\u00a0', 'Non-breaking space'], ['\u200b', 'Zero-width space'], ['\u200d', 'Zero-width joiner'],
  ['\ufeff', 'Zero-width no-break space'], ['\t', 'Tab'], ['\ufe0f', 'Emoji variation selector'],
]);

function describeCharacter(character) {
  const code = 'U+' + character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
  return (specialCharacters.get(character) || '“' + character + '”') + ' (' + code + ')';
}

function updateSegments() {
  const result = estimateSms(message.value, route.value === 'toll');
  const count = recipients.valueAsNumber;
  const valid = Number.isInteger(count) && count >= 1 && count <= Number(recipients.max);
  write('characters', numberFormat.format(result.characters) + (result.characters === 1 ? ' character' : ' characters'));
  write('segments-out', numberFormat.format(result.segments));
  write('segment-label', result.segments === 1 ? 'segment per message' : 'segments per message');
  write('encoding', result.characters ? (result.isUnicode ? 'Unicode (UCS-2)' : 'GSM-7') : '—');
  write('unit-label', result.isUnicode ? 'UTF-16 code units' : 'GSM-7 units');
  write('units', numberFormat.format(result.units));
  write('capacity', result.single + ' / ' + result.multipart);
  write('total', valid ? numberFormat.format(result.segments * count) : 'Enter a valid recipient count');
  recipients.setAttribute('aria-invalid', String(!valid));
  const unicode = byId('unicode');
  unicode.hidden = !result.isUnicode;
  if (result.isUnicode) {
    const listed = result.unicode.slice(0, 8).map(describeCharacter).join(', ');
    const more = result.unicode.length - 8;
    unicode.textContent = 'Characters that switch this message to Unicode include ' + listed + (more > 0 ? ' and ' + more + ' more.' : '.');
  }
}

function renderDecision(id, [title, body, tone = 'hold']) {
  const heading = document.createElement('strong');
  heading.textContent = title;
  const result = byId(id);
  result.dataset.tone = tone;
  result.replaceChildren(heading, body);
}

function updateA2p() {
  renderDecision('a2p-result', a2pStep(byId('brand-status').value, byId('campaign-status').value, byId('number-status').value));
}

function updateToll() {
  write('toll-format', tollFormat(byId('toll-number').value));
  renderDecision('toll-result', tollSteps[byId('toll-status').value]);
}

const checks = [...document.querySelectorAll('[name=triage]')];
function updateTriage() {
  const done = checks.filter(check => check.checked).length;
  renderDecision('triage-result', [
    done + ' of ' + checks.length + ' checks complete',
    done === checks.length ? 'If filtering persists, escalate with the findings and message examples.' : 'Work through the checklist and record what you find.',
    done === checks.length ? 'good' : 'hold',
  ]);
}

const handoff = `HighLevel SMS delivery issue — error 30007
Sub-account / location ID:
Sending number and route (A2P or toll-free):
Brand, campaign, and sender verification status:
Failed message IDs and timestamps with time zone:
Affected recipients or carriers, if known:
Recipient consent and opt-out / DND checks:
Message content and URLs reviewed:
Scope, onset, and steps already taken:`;

const errors = [
  ['21610', 'Recipient opted out', 'Check the contact’s opt-out and SMS DND status. Respect the opt-out and follow the applicable re-opt-in process.'],
  ['30003', 'Unreachable destination', 'Confirm the destination is active and can receive SMS. Check whether the issue is isolated.'],
  ['30004', 'Message blocked', 'Check for recipient blocks, opt-outs, and account messaging restrictions.'],
  ['30005', 'Unknown destination', 'Confirm the number with the contact and check whether it is active.'],
  ['30006', 'Landline or unreachable carrier', 'Confirm the destination can receive SMS and check line type when available.'],
  ['30007', 'Message filtered', 'Review sender registration, consent, and the actual message. Open 30007 triage for the checklist.', '#filtering'],
  ['30008', 'Unknown delivery error', 'Gather recent failed examples and check whether the failures share a destination or carrier. Escalate if the pattern persists.'],
  ['30023', 'Daily message cap reached', 'Review the brand’s sending volume and the carrier-specific cap.'],
  ['30032', 'Toll-free verification required', 'Check the sending number’s verification status and wait for Verified (Approved).', '#toll-free'],
  ['30033', 'A2P campaign suspended', 'Check Trust Center and contact HighLevel Support for the recovery steps.', '#a2p'],
  ['30034', 'Sender not registered for A2P', 'Check campaign approval, sender association, and carrier registration.', '#a2p'],
  ['30037', 'Outbound messaging disabled', 'Contact HighLevel Support to review the account-level restriction.'],
];

function updateErrors() {
  const query = byId('error-search').value.toLowerCase().trim();
  const matches = errors.filter(error => error.slice(0, 3).join(' ').toLowerCase().includes(query));
  const items = matches.map(([code, title, summary, tool]) => {
    const item = document.createElement('article');
    item.className = 'error-item';
    const heading = document.createElement('h2');
    heading.textContent = code + ' · ' + title;
    const description = document.createElement('p');
    description.textContent = summary;
    item.append(heading, description);
    if (tool) {
      const link = document.createElement('a');
      link.href = tool;
      link.className = 'source';
      link.textContent = 'Open related tool';
      item.append(link);
    }
    return item;
  });
  byId('error-results').replaceChildren(...(items.length ? items : ['No matching error. Try a five-digit code or use the full dictionary.']));
}

const examples = {
  basic: 'Hi Sam, this is Maple Dental. Your appointment is Tuesday at 10 AM. Reply STOP to opt out.',
  unicode: 'Hi Sam, your “Spring Checkup” is booked! 😊 Reply STOP to opt out.',
  long: 'Hi Sam, this is Maple Dental. Your appointment is Tuesday at 10 AM. Please bring your insurance card and arrive 15 minutes early to complete your forms. Call our office if you need to reschedule. Reply STOP to opt out.',
};

for (const field of [message, route, recipients]) field.addEventListener('input', updateSegments);
byId('clear').addEventListener('click', () => {
  message.value = '';
  updateSegments();
  message.focus();
});
for (const button of document.querySelectorAll('[data-example]')) {
  button.addEventListener('click', () => {
    message.value = examples[button.dataset.example];
    updateSegments();
    message.focus();
  });
}
for (const id of ['brand-status', 'campaign-status', 'number-status']) byId(id).addEventListener('change', updateA2p);
byId('toll-number').addEventListener('input', updateToll);
byId('toll-status').addEventListener('change', updateToll);
for (const check of checks) check.addEventListener('change', updateTriage);
byId('error-search').addEventListener('input', updateErrors);
byId('copy').addEventListener('click', async () => {
  const fallback = byId('template-fallback');
  try {
    await navigator.clipboard.writeText(handoff);
    fallback.hidden = true;
    write('copy-status', 'Support template copied.');
  } catch {
    fallback.value = handoff;
    fallback.hidden = false;
    fallback.focus();
    fallback.select();
    write('copy-status', 'Select and copy the template below.');
  }
});

window.addEventListener('hashchange', () => showView(true));
showView();
updateSegments();
updateA2p();
updateToll();
updateTriage();
updateErrors();
