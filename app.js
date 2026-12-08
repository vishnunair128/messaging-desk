import { estimateSms } from './logic.mjs?v=4';
import { auditFields, audits, deliveryReview, escalationNeeds, rejectionReview } from './audit.mjs?v=3';
import { feedbackDraft, lookupErrors } from './desk.mjs?v=3';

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
  ['\u00a0', 'Non-breaking space'],
  ['\u202f', 'Narrow non-breaking space'],
  ['\u200b', 'Zero-width space'],
  ['\u200c', 'Zero-width non-joiner'],
  ['\u200d', 'Zero-width joiner'],
  ['\ufeff', 'Zero-width no-break space'],
  ['\t', 'Tab'],
  ['\f', 'Form feed'],
  ['\ufe0e', 'Text presentation selector'],
  ['\ufe0f', 'Emoji variation selector'],
  ['\u2028', 'Line separator'],
  ['\u2029', 'Paragraph separator'],
  ['‘', 'Left curly apostrophe'],
  ['’', 'Right curly apostrophe'],
  ['“', 'Left curly quotation mark'],
  ['”', 'Right curly quotation mark'],
  ['–', 'En dash'],
  ['—', 'Em dash'],
]);

function describeCharacter(character) {
  const code = 'U+' + character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
  const name = specialCharacters.get(character);
  const invisible = /[\p{Cc}\p{Cf}\p{M}\p{Z}]/u.test(character);
  return (name || (invisible ? 'Invisible or combining character' : '“' + character + '”')) + ' (' + code + ')';
}

function updateEncodingReason(result) {
  let reason = 'Enter a message to identify its SMS encoding.';
  if (result.isUnicode) {
    reason = 'At least one character is outside GSM-7, so the entire SMS uses Unicode. A character such as 😀 uses two UTF-16 code units.';
  } else if (result.encodingDetails.length) {
    reason = 'All characters fit GSM-7. The characters below are in its extension table and use two GSM-7 units each.';
  } else if (result.characters) {
    reason = 'Every character is in the standard GSM-7 alphabet and uses one GSM-7 unit.';
  }
  write('encoding-reason', reason);
  const details = byId('encoding-details');
  const list = byId('encoding-characters');
  details.hidden = !result.encodingDetails.length;
  write('encoding-character-label', result.isUnicode ? 'Characters that trigger Unicode' : 'Two-unit GSM-7 characters');
  list.replaceChildren(...result.encodingDetails.slice(0, 8).map(([character, count]) => {
    const suffix = count > 1 ? ' × ' + numberFormat.format(count) : '';
    return element('li', describeCharacter(character) + suffix);
  }));
  const remaining = result.encodingDetails.length - 8;
  byId('encoding-more').hidden = remaining <= 0;
  if (remaining > 0) {
    write('encoding-more', numberFormat.format(remaining) + ' more distinct ' + (remaining === 1 ? 'character' : 'characters') + '.');
  }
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
  updateEncodingReason(result);
}

function renderDecision(result, [title, body, tone = 'hold']) {
  const heading = document.createElement('strong');
  heading.textContent = title;
  result.dataset.tone = tone;
  result.replaceChildren(heading, body);
}

function updateErrors() {
  const query = byId('error-search').value.trim();
  if (!query) {
    byId('error-results').textContent = 'Paste an error, enter a code, or try one of the examples.';
    return;
  }
  const items = lookupErrors(query).map(([code, title, summary, example, tool]) => {
    const item = document.createElement('article');
    item.className = 'error-item';
    const heading = document.createElement('h2');
    heading.textContent = code + ' · ' + title;
    const description = document.createElement('p');
    description.textContent = summary;
    const scenario = element('p', 'Example · ' + example);
    scenario.className = 'note';
    item.append(heading, description, scenario);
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
  extended: 'Maple Dental: The deposit is €25. Reference [A123].',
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
for (const button of document.querySelectorAll('[data-error-example]')) {
  button.addEventListener('click', () => {
    byId('error-search').value = button.dataset.errorExample;
    updateErrors();
    byId('error-search').focus();
  });
}
initializeFeedback();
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

function initializeFeedback() {
  const form = byId('feedback-form');
  const link = byId('feedback-link');
  const status = byId('feedback-status');
  form.addEventListener('input', () => {
    link.hidden = true;
    status.hidden = true;
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const draft = feedbackDraft(byId('feedback-type').value, byId('feedback-summary').value, byId('feedback-detail').value);
    status.hidden = false;
    status.textContent = draft.error || 'Draft ready. Open GitHub to review and submit it.';
    link.hidden = Boolean(draft.error);
    if (draft.url) {
      link.href = draft.url;
      link.focus();
    }
  });
}

const stateLabels = { reported: 'Reviewer code', review: 'Review', missing: 'Missing', note: 'Possible lead' };

function initializeAudit(form) {
  const id = form.dataset.audit;
  const config = audits[id];
  const isDelivery = id === 'filtering';
  const resultPanel = form.nextElementSibling;
  const decision = resultPanel.querySelector('[data-result]');
  const findings = resultPanel.querySelector('[data-findings]');
  const next = resultPanel.querySelector('[data-next]');
  const escalation = resultPanel.querySelector('[data-escalation]');
  const copy = resultPanel.querySelector('[data-copy]');
  const copyStatus = resultPanel.querySelector('[data-copy-status]');
  const summary = resultPanel.querySelector('[data-summary]');
  const values = Object.create(null);
  let stage = 1;

  const title = element('h2', isDelivery ? 'Step 1 · Check a failed message' : 'What did you submit?');
  const hint = element('p', config.hint);
  hint.className = 'note';
  const groups = config.groups.map(([title, fields]) => {
    const group = element('fieldset');
    group.className = 'audit-group';
    group.append(element('legend', title), ...fields.map(question => createQuestion(id, question, values)));
    return group;
  });
  const submit = element('button', isDelivery ? 'Check message example' : 'Diagnose rejection');
  submit.className = 'primary';
  submit.type = 'submit';
  form.append(title, hint, ...groups, submit);

  if (isDelivery) {
    const list = element('ul');
    for (const need of escalationNeeds) list.append(element('li', need));
    escalation.append(element('h2', 'What to send to HighLevel Support'), list);
    next.addEventListener('click', () => {
      stage = 2;
      title.textContent = 'Step 2 · Cross-check the registration';
      hint.textContent = 'Use the registration for the same sender you entered in Step 1.';
      submit.textContent = 'Check registration details';
      showQuestions();
      clearResult();
      title.tabIndex = -1;
      title.focus();
    });
    const back = element('button', 'Back to message example');
    back.className = 'text-button audit-back';
    back.type = 'button';
    back.hidden = true;
    form.insertBefore(back, submit);
    back.addEventListener('click', () => {
      stage = 1;
      title.textContent = 'Step 1 · Check a failed message';
      hint.textContent = config.hint;
      submit.textContent = 'Check message example';
      showQuestions();
      clearResult();
      title.focus();
    });
  }

  function showQuestions() {
    groups.forEach((group, index) => {
      group.hidden = isDelivery && index !== stage - 1;
      const active = new Set(auditFields(id, index, values).map(question => question.id));
      for (const row of group.querySelectorAll('[data-question]')) row.hidden = !active.has(row.dataset.question);
    });
    if (isDelivery) form.querySelector('.audit-back').hidden = stage === 1;
  }

  function clearResult() {
    delete decision.dataset.tone;
    decision.textContent = isDelivery ? 'Complete this step and run the check.' : 'Add the rejection details and select Diagnose rejection.';
    findings.hidden = true;
    copy.hidden = true;
    copyStatus.hidden = true;
    summary.hidden = true;
    summary.value = '';
    if (isDelivery) {
      next.hidden = true;
      escalation.hidden = true;
    }
  }

  form.addEventListener('input', event => {
    const key = event.target.name;
    if (!key) return;
    if (isDelivery && key === 'route' && values.route !== event.target.value) {
      for (const control of groups[1].querySelectorAll('[name]')) {
        delete values[control.name];
        control.value = '';
      }
    }
    values[key] = event.target.value;
    if (key === 'route' || key === 'method') showQuestions();
    if (!copy.hidden) clearResult();
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const outcome = isDelivery ? deliveryReview(stage, values) : rejectionReview(id, values);
    const ordered = ['reported', 'review', 'missing', 'note'].flatMap(state => outcome.findings.filter(finding => finding.state === state));
    renderDecision(decision, [outcome.title, outcome.next, ordered.length ? 'hold' : 'good']);
    findings.replaceChildren(...ordered.map(finding => {
      const row = element('li');
      const state = element('span', stateLabels[finding.state]);
      state.className = 'finding-state';
      row.dataset.state = finding.state;
      row.append(state, element('strong', finding.label), element('p', finding.detail));
      return row;
    }));
    findings.hidden = !ordered.length;
    if (isDelivery) {
      next.hidden = !outcome.advance;
      escalation.hidden = !outcome.escalate;
    }
    copy.hidden = false;
    copyStatus.hidden = true;
    summary.hidden = true;
    summary.value = [
      config.title, outcome.title, outcome.next,
      ...ordered.map(finding => stateLabels[finding.state] + ' — ' + finding.label + ' — ' + finding.detail),
      ...(outcome.escalate ? ['', 'Add in your authorized support channel:', ...escalationNeeds.map(need => '• ' + need + ':')] : []),
    ].join('\n');
    decision.tabIndex = -1;
    decision.focus();
  });

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(summary.value);
      summary.hidden = true;
      copyStatus.textContent = 'Review summary copied.';
    } catch {
      summary.hidden = false;
      summary.focus();
      summary.select();
      copyStatus.textContent = 'Select and copy the summary below.';
    }
    copyStatus.hidden = false;
  });

  showQuestions();
  clearResult();
}
