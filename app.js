import { estimateSms } from './logic.mjs';
import { activeQuestions, audits, runAudit } from './audit.mjs';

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

function renderDecision(result, [title, body, tone = 'hold']) {
  const heading = document.createElement('strong');
  heading.textContent = title;
  result.dataset.tone = tone;
  result.replaceChildren(heading, body);
}

const errors = [
  ['21610', 'Recipient opted out', 'Check the contact’s opt-out and SMS DND status. Respect the opt-out and follow the applicable re-opt-in process.'],
  ['30003', 'Unreachable destination', 'Confirm the destination is active and can receive SMS. Check whether the issue is isolated.'],
  ['30004', 'Message blocked', 'Check for recipient blocks, opt-outs, and account messaging restrictions.'],
  ['30005', 'Unknown destination', 'Confirm the number with the contact and check whether it is active.'],
  ['30006', 'Landline or unreachable carrier', 'Confirm the destination can receive SMS and check line type when available.'],
  ['30007', 'Message filtered', 'Review sender registration, consent, and the actual message. Open the 30007 review for a guided investigation.', '#filtering'],
  ['30008', 'Unknown delivery error', 'Gather recent failed examples and check whether the failures share a destination or carrier. Escalate if the pattern persists.'],
  ['30023', 'Daily message cap reached', 'Review the brand’s sending volume and the carrier-specific cap.'],
  ['30032', 'Toll-free verification required', 'Check the sending number’s verification status and wait for Verified (Approved).', '#toll-free'],
  ['30033', 'A2P campaign suspended', 'Check Trust Center and contact HighLevel Support for the recovery steps.', '#a2p'],
  ['30034', 'Sender not registered for A2P', 'Check campaign approval, sender association, and carrier registration.', '#a2p'],
  ['30037', 'Outbound messaging disabled', 'Contact HighLevel Support to review the account-level restriction.'],
];

function updateErrors() {
  const query = byId('error-search').value.toLowerCase().trim();
  const codes = new Set(query.match(/\b\d{5}\b/g) || []);
  const matches = errors.filter(error => codes.size ? codes.has(error[0]) : error.slice(0, 3).join(' ').toLowerCase().includes(query));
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
byId('error-search').addEventListener('input', updateErrors);
for (const form of document.querySelectorAll('.audit-form')) initializeAudit(form);

window.addEventListener('hashchange', () => showView(true));
showView();
updateSegments();
updateErrors();

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function selectOptions(control, options, placeholder) {
  const choices = Object.entries(options);
  if (placeholder) choices.unshift(['', placeholder]);
  for (const [value, label] of choices) {
    const option = element('option', label);
    option.value = value;
    control.append(option);
  }
}

function createQuestion(auditId, question, values) {
  const row = element('div');
  row.className = 'audit-field';
  row.dataset.question = question.id;
  const controlType = question.options ? 'select' : question.type === 'textarea' ? 'textarea' : 'input';
  const control = element(controlType);
  control.id = auditId + '-question-' + question.id;
  control.name = question.id;
  if (question.options) {
    selectOptions(control, question.options, 'Choose an answer');
  } else if (controlType === 'textarea') {
    control.rows = 4;
  } else {
    control.type = question.type === 'count' ? 'number' : ['tel', 'url'].includes(question.type) ? question.type : 'text';
    control.autocomplete = 'off';
    if (question.type === 'count') {
      control.min = '0';
      control.step = '1';
    }
  }
  control.value = values[question.id] || '';
  const label = element('label', question.label);
  label.htmlFor = control.id;
  row.append(label, control);
  if (question.hint) {
    const hint = element('p', question.hint);
    hint.className = 'note';
    hint.id = control.id + '-hint';
    control.setAttribute('aria-describedby', hint.id);
    row.append(hint);
  }
  return row;
}

function summarizeAudit(id, mode, config, findings) {
  const passed = findings.filter(finding => finding.state === 'pass').length;
  const needsReview = findings.filter(finding => finding.state === 'review').length;
  const missing = findings.length - passed - needsReview;
  const title = needsReview ? 'Needs attention' : missing ? 'More details needed' :
    id === 'filtering' ? 'Ready to escalate if filtering persists' :
    mode === 'prep' ? 'Submission review complete' : 'Sender checks complete';
  const next = needsReview || missing ? 'Review the items marked below, then check your answers again.' :
    id === 'filtering' ? 'Share the recent examples with HighLevel Support if filtering continues.' :
    mode === 'prep' ? 'Submit through HighLevel when ready. HighLevel and its partners determine approval.' :
    'Your answers confirm the listed checks for this sender and use case. Delivery can still be affected by carrier and account conditions.';
  const counts = passed + ' passed · ' + needsReview + ' to review · ' + missing + ' unanswered';
  const stateLabels = { review: 'Review', missing: 'Missing', pass: 'Passed' };
  const sorted = ['review', 'missing', 'pass'].flatMap(state => findings.filter(finding => finding.state === state));
  const summary = [
    config.title + (config.modes[mode].label ? ' — ' + config.modes[mode].label : ''),
    title + ' (' + counts + ')',
    'Based on the answers provided and local format checks.',
    '',
    ...sorted.map(item => stateLabels[item.state] + ' — ' + item.label + ' — ' + item.detail),
  ];
  if (id === 'filtering') {
    summary.push('', 'Add these details in your authorized support channel:', 'Sub-account / location ID:', 'Sending number:', 'Affected conversation links or failed message IDs:', 'Timestamps and time zones:');
  }
  return { title, next, counts, stateLabels, sorted, summary: summary.join('\n'), passed: !needsReview && !missing };
}

function initializeAudit(form) {
  const id = form.dataset.audit;
  const config = audits[id];
  const resultPanel = form.nextElementSibling;
  const decision = resultPanel.querySelector('[data-result]');
  const findings = resultPanel.querySelector('[data-findings]');
  const copy = resultPanel.querySelector('[data-copy]');
  const copyStatus = resultPanel.querySelector('[data-copy-status]');
  const summary = resultPanel.querySelector('[data-summary]');
  const questions = element('div');
  questions.className = 'stack audit-questions';
  const valuesByMode = {};
  const purposes = Object.keys(config.modes);
  let mode = purposes.includes('live') ? 'live' : purposes[0];
  form.append(element('h2', id === 'filtering' ? 'Investigation details' : 'What are you checking?'));
  if (purposes.length > 1) {
    const label = element('label', 'Review type');
    const select = element('select');
    selectOptions(select, Object.fromEntries(purposes.map(purpose => [purpose, config.modes[purpose].label])));
    select.value = mode;
    label.append(select);
    form.append(label);
    select.addEventListener('change', () => {
      mode = select.value;
      mountQuestions();
      clearResult();
    });
  }
  const hint = element('p', config.statusHint);
  hint.className = 'note';
  hint.id = id + '-status-hint';
  const submit = element('button', 'Check answers');
  submit.className = 'primary';
  submit.type = 'submit';
  form.append(hint, questions, submit);

  function showActiveQuestions() {
    const values = valuesByMode[mode];
    const active = new Set(activeQuestions(config, mode, values).map(question => question.id));
    for (const row of questions.querySelectorAll('[data-question]')) {
      row.hidden = !active.has(row.dataset.question);
    }
    hint.hidden = mode === 'prep';
  }

  function mountQuestions() {
    const values = valuesByMode[mode] ??= {};
    const groups = config.modes[mode].groups.map(([title, fields]) => {
      const group = element('fieldset');
      group.className = 'audit-group';
      group.append(element('legend', title), ...fields.map(question => createQuestion(id, question, values)));
      return group;
    });
    questions.replaceChildren(...groups);
    showActiveQuestions();
  }

  function clearResult() {
    delete decision.dataset.tone;
    decision.textContent = 'Complete the questions and select Check answers.';
    findings.hidden = true;
    copy.hidden = true;
    copyStatus.hidden = true;
    summary.hidden = true;
    summary.value = '';
  }

  questions.addEventListener('input', event => {
    valuesByMode[mode][event.target.name] = event.target.value;
    if (['route', 'issue'].includes(event.target.name)) showActiveQuestions();
    if (!findings.hidden) clearResult();
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = valuesByMode[mode];
    const outcome = summarizeAudit(id, mode, config, runAudit(id, mode, values));
    renderDecision(decision, [outcome.title, outcome.counts + '. ' + outcome.next, outcome.passed ? 'good' : 'hold']);
    findings.replaceChildren(...outcome.sorted.map(finding => {
      const row = element('li');
      const state = element('span', outcome.stateLabels[finding.state]);
      state.className = 'finding-state';
      row.dataset.state = finding.state;
      row.append(state, element('strong', finding.label), element('p', finding.detail));
      const reviewLinks = {
        'Reported error 30007': ['#filtering', 'Open 30007 review'],
        'Reported error 30032': ['#toll-free', 'Open toll-free review'],
      };
      if (reviewLinks[finding.label]) {
        const [target, caption] = reviewLinks[finding.label];
        const link = element('a', caption);
        link.href = target;
        link.className = 'source';
        row.append(link);
      }
      return row;
    }));
    findings.hidden = false;
    copy.hidden = false;
    copyStatus.hidden = true;
    summary.hidden = true;
    summary.value = outcome.summary;
    decision.tabIndex = -1;
    decision.focus();
  });

  copy.addEventListener('click', async () => {
    let text;
    try {
      await navigator.clipboard.writeText(summary.value);
      summary.hidden = true;
      text = 'Review summary copied.';
    } catch {
      summary.hidden = false;
      summary.focus();
      summary.select();
      text = 'Select and copy the summary below.';
    }
    copyStatus.textContent = text;
    copyStatus.hidden = false;
  });

  mountQuestions();
}
