import { a2pStep, tollSteps } from './logic.mjs';

const options = (...items) => Object.fromEntries(items);
const yesNo = options(['yes', 'Yes, confirmed'], ['no', 'No']);
const optionalYesNo = options(...Object.entries(yesNo), ['na', 'Not applicable']);
const reviewQuestion = (id, label, hint, next, allowNA = false) => ({
  id, label, hint, next, options: allowNA ? optionalYesNo : yesNo, expected: allowNA ? ['yes', 'na'] : ['yes'],
});
const field = (id, label, hint, type = 'text') => ({ id, label, hint, type });

const brandOptions = options(['approved', 'Approved'], ['pending', 'Pending review'], ['rejected', 'Rejected'], ['missing', 'No registration']);
const campaignOptions = options(['approved', 'Approved'], ['pending', 'Pending review'], ['rejected', 'Rejected'], ['suspended', 'Suspended'], ['missing', 'No campaign']);
const numberOptions = options(['verified', 'A2P Verified'], ['progress', 'A2P In Progress'], ['rejected', 'A2P Rejected'], ['untagged', 'No A2P tag']);
const tollOptions = options(['approved', 'Verified (Approved)'], ['pending', 'Pending Verification'], ['restricted', 'Restricted (Unverified)'], ['rejected', 'Rejected']);
const consentMethods = options(['web', 'Website or chat widget'], ['paper', 'Paper form'], ['verbal', 'Verbal consent'], ['keyword', 'SMS keyword or QR code'], ['other', 'Other documented method']);
const routes = options(['a2p', 'US local number (A2P 10DLC)'], ['toll-free', 'US or Canadian toll-free'], ['other', 'Another sender route']);
const scopeOptions = options(['single', 'One recipient'], ['carrier', 'Several recipients on one carrier'], ['multiple', 'Several carriers or routes'], ['unknown', 'Scope still unknown']);

const identity = reviewQuestion('identity', 'Do the business name and submitted details match?', 'Compare the registered legal entity or documented DBA across the submission, public site, consent flow, and sample messages.', 'Align the business details and document any DBA in the submission.');
const useCase = reviewQuestion('use-case', 'Do the sample messages match the stated use case?', 'Compare the stated purpose with the samples, intended recipients, and message types they agree to receive.', 'Update the use case or samples so they describe the same program.');
const consentEvidence = reviewQuestion('consent-evidence', 'Can a reviewer see how a recipient opts in?', 'Check the exact form, widget, paper form, script, keyword instructions, or other evidence that the reviewer will receive.', 'Provide public or reviewable proof showing how recipients affirmatively consent.');
const disclosures = reviewQuestion('disclosures', 'Did you review the SMS consent disclosure?', 'Check sender identity, what the user agrees to receive, message frequency, rates, opt-out and help instructions as applicable to the route.', 'Bring the opt-in disclosure into line with the current HighLevel guide for this route.');
const policy = reviewQuestion('policy', 'Can a reviewer access the applicable Privacy Policy and Terms?', 'For a web flow, open the links without signing in. Check that the pages identify the correct business and explain relevant SMS terms and data handling.', 'Provide accessible policy and terms links and review the SMS-specific language.');
const sampleOptOut = reviewQuestion('sample-optout', 'Do the samples identify the sender and include opt-out instructions where required?', 'Review the actual sample text the reviewer will see. HighLevel can append sender or opt-out language to some messages.', 'Correct the sender identification and opt-out instructions in the applicable samples.');
const actualSender = reviewQuestion('actual-sender', 'Did you check the exact number in the correct sub-account?', 'Check the sender used by the workflow or conversation, including any fallback or reassigned sender.', 'Confirm that the exact sending number belongs to the intended sub-account.');
const businessName = field('business', 'Business or sender name', 'Enter the public sender name or DBA recipients see.');
const website = field('website', 'Public business or program website', 'Enter the URL a reviewer should see. The tool checks URL format. Open it yourself to verify access.', 'url');
const use = field('purpose', 'Messaging use case and audience', 'Describe what you send and who receives it, such as appointment reminders for patients who opted in.');
const sampleDetails = [
  businessName, website, use,
  { id: 'method', label: 'How do recipients opt in?', options: consentMethods, hint: 'Choose the method documented in the submission.' },
  { ...field('sample', 'One sample SMS', 'Paste the exact sample, including sender and opt-out wording where applicable. Use placeholders for customer details.', 'textarea'), messageReview: true },
];
const a2pIssue = [
  { id: 'issue', label: 'What prompted this review?', options: options(
    ['none', 'Routine check, no known issue'], ['rejection', 'Brand or campaign rejection'],
    ['delivery', 'SMS delivery error'], ['activation', 'Number linking or activation issue'],
  ) },
  { ...field('reported-error', 'Exact error or rejection shown in HighLevel', 'Paste the code and wording exactly as shown. Remove customer details.', 'textarea'), condition: values => Boolean(values.issue && values.issue !== 'none') },
  { ...field('issue-detail', 'When and where did the issue happen?', 'Include the time and time zone, plus the affected workflow or conversation. Leave out contact details.', 'textarea'), condition: values => Boolean(values.issue && values.issue !== 'none') },
];
const prepQuestions = [identity, useCase, consentEvidence, disclosures, policy, sampleOptOut];

const a2pStatus = [
  { id: 'brand', label: 'Brand status in Trust Center', options: brandOptions, expected: ['approved'] },
  { id: 'campaign', label: 'Campaign status in Trust Center', options: campaignOptions, expected: ['approved'] },
  { id: 'sender', label: 'Tag on the exact sending number', options: numberOptions, expected: ['verified'] },
];
const tollStatus = { id: 'status', label: 'Verification label under the number in HighLevel', options: tollOptions, expected: ['approved'] };
const registeredUse = reviewQuestion('registered-use', 'Does the intended use match this registration?', 'Check that the message purpose and audience match the use case covered by the approval.', 'Compare the intended use with the approved registration and resolve any mismatch.');
const currentConsent = reviewQuestion('current-consent', 'Can you verify recipient consent for this use?', 'Confirm opt-in for the message type and screen recipients for opt-outs and SMS DND before sending.', 'Verify consent and honor opt-outs or SMS DND before sending.');
const observedNumber = (route) => ({
  ...field('number', 'Exact sending number', route === 'a2p' ? 'Enter the US 10-digit local number from HighLevel.' : 'Enter the US or Canadian toll-free number, with or without +1.', 'tel'),
  route,
});

export const audits = {
  a2p: {
    title: 'A2P 10DLC review',
    statusHint: 'In the sub-account, open Settings → Phone System → Trust Center for the brand and campaign. Check the exact sender in Phone Numbers.',
    modes: {
      prep: { label: 'Review a submission before filing', groups: [['Submission details', sampleDetails], ['Evidence to verify', [...prepQuestions, reviewQuestion('brand-match', 'Did you verify the brand type and business information?', 'Check the selected brand type and that registration details match the business records for that type.', 'Correct the brand type or business information before filing.')]]] },
      live: { label: 'Check an existing sender', groups: [['Business and messaging', [businessName, website, use]], ['Sending number', [observedNumber('a2p'), ...a2pStatus]], ['Errors and rejections', a2pIssue], ['Before sending', [actualSender, reviewQuestion('campaign-link', 'Is the number linked to the intended approved campaign?', 'Check the association in Phone Numbers. If using a Sole Proprietor registration, verify its one-number limit.', 'Link the number to the correct approved campaign and verify any Sole Proprietor limit.'), registeredUse, currentConsent]]] },
    },
  },
  'toll-free': {
    title: 'Toll-free verification review',
    statusHint: 'In the sub-account, open Settings → Phone System → Manage Numbers and check the label beneath the exact sender.',
    modes: {
      prep: { label: 'Review a submission before filing', groups: [['Submission details', [observedNumber('toll-free'), ...sampleDetails]], ['Evidence to verify', [...prepQuestions, reviewQuestion('opt-in-proof', 'Is the opt-in proof for this toll-free program?', 'Check that the evidence is legible, shows the actual consent action, and matches the business and use case being submitted.', 'Replace generic, inaccessible, or mismatched proof with evidence for this program.')]]] },
      live: { label: 'Check an existing sender', groups: [['Sending number', [observedNumber('toll-free'), tollStatus]], ['Before sending', [actualSender, registeredUse, currentConsent]]] },
    },
  },
  filtering: {
    title: '30007 delivery review',
    statusHint: 'Open the failed message in HighLevel Conversations and use the exact status and error shown there.',
    modes: {
      incident: { groups: [
        ['Failure details', [
          { ...field('error', 'Error shown on the failed message', 'Paste the code or the displayed error containing the code. This review expects 30007.'), type: 'error' },
          { id: 'route', label: 'Sending route', options: routes },
          { ...field('number', 'Exact sending number', 'Use the sender shown for the failed message. US local and toll-free formats are checked.' , 'tel'), condition: values => ['a2p', 'toll-free'].includes(values.route) },
          { id: 'scope', label: 'What is affected?', options: scopeOptions, expected: ['single', 'carrier', 'multiple'], next: 'Compare recent failures to determine whether they affect one recipient, one carrier, or several routes.' },
          { ...field('examples', 'Recent distinct contact examples', 'Use the number of examples with error 30007 from the past seven days. HighLevel asks for at least three when escalating persistent filtering.'), type: 'count' },
          reviewQuestion('recorded', 'Did you record message IDs or contact conversation links and timestamps?', 'Keep identifying details in your authorized support channel. The copied summary leaves space for them.', 'Collect the conversation links or message IDs and timestamps with time zones.'),
        ]],
        ['Registration and consent', [
          actualSender,
          { ...a2pStatus[1], condition: values => values.route === 'a2p' },
          { ...a2pStatus[2], condition: values => values.route === 'a2p' },
          { ...tollStatus, condition: values => values.route === 'toll-free' },
          { ...reviewQuestion('verified', 'Did you verify any registration this route requires?', 'Use the provider’s account or official guidance for this exact sender.', 'Resolve applicable sender registration before retrying.', true), condition: values => values.route === 'other' },
          reviewQuestion('opted-in', 'Can you verify consent for this message type?', 'Check the recipient’s affirmative opt-in and the scope of the consent.', 'Verify consent for the actual use case before retrying.'),
          reviewQuestion('dnd', 'Did the recipient have permission to receive SMS?', 'Check that the recipient had neither opted out nor been marked SMS DND. Never override an opt-out to retest.', 'Honor the opt-out or DND and follow your approved re-opt-in process where appropriate.'),
        ]],
        ['Actual message', [
          field('business', 'Recognizable sender name', 'Enter the sender name recipients should recognize in the actual message.'),
          { ...field('sample', 'Text of the failed SMS', 'Use the resolved text, including automatically added wording. Remove customer details before pasting.', 'textarea'), messageReview: true },
          reviewQuestion('use-match', 'Did you verify the content against the approved use case and messaging policy?', 'Review the actual payload and destination. Check account restrictions or recent changes in sending behavior.', 'Review the exact content, use case, and messaging policy before retrying.'),
          reviewQuestion('links', 'Did you review each destination link?', 'Confirm links resolve to the expected, relevant destination. If the message has no link, choose Not applicable.', 'Check branded URLs and their destinations using HighLevel’s link guidance.', true),
          reviewQuestion('actual-optout', 'Did you confirm the applicable opt-out instruction?', 'Review the actual message and HighLevel’s sender identification and opt-out settings for this send.', 'Verify that the applicable message includes a clear opt-out instruction.'),
        ]],
      ] },
    },
  },
};

export function activeQuestions(config, mode, values) {
  return config.modes[mode]?.groups.flatMap(([, questions]) =>
    questions.filter(question => !question.condition || question.condition(values))) ?? [];
}

function phoneResult(value, route) {
  const text = value.trim();
  const digits = text.replace(/\D/g, '');
  const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  const valid = /^\+?[\d\s().-]+$/.test(text) && (!text.startsWith('+') || (digits.length === 11 && digits.startsWith('1'))) && /^[2-9]\d{2}[2-9]\d{6}$/.test(national);
  const isTollFree = /^(800|833|844|855|866|877|888)/.test(national);
  if (!valid) return 'Enter a valid 10-digit North American number or include +1.';
  if (route === 'toll-free' && !isTollFree) return 'The number does not match a North American toll-free prefix.';
  if (route === 'a2p' && isTollFree) return 'This is a toll-free prefix. Use the toll-free review for this sender.';
  return '';
}

function formatIssue(question, value, values) {
  if (question.type === 'tel') return phoneResult(value, question.route || values.route);
  if (question.type === 'error' && !/\b30007\b/.test(value)) return 'Use the error lookup for the code shown, then follow that code’s first check.';
  if (question.type === 'count' && (!/^\d+$/.test(value) || Number(value) < 3)) return 'Collect at least three recent, distinct examples if the issue persists. Record the actual count if fewer are available.';
  if (question.type === 'url') {
    try {
      const url = new URL(value);
      if (['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') && !url.username && !url.password) return '';
    } catch {}
    return 'Enter an absolute public website URL beginning with https:// or http://.';
  }
  return '';
}

function nextFor(question, value) {
  if (['brand', 'campaign', 'sender'].includes(question.id)) {
    const selected = {
      brand: [value, '', ''],
      campaign: ['approved', value, ''],
      sender: ['approved', 'approved', value],
    }[question.id];
    return a2pStep(...selected)[1];
  }
  if (question.id === 'status') return tollSteps[value][1];
  return question.next;
}

function messageFindings(values) {
  const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const sender = normalize(values.business || '');
  if (!sender || !values.sample) return [];
  const message = ' ' + normalize(values.sample) + ' ';
  const found = message.includes(' ' + sender + ' ');
  return [
    { label: 'Sender name in the pasted SMS', state: found ? 'pass' : 'review', detail: found ? 'The entered sender name appears in the pasted text.' : 'Check the sender’s visible name in the actual message and any automatically added text.' },
  ];
}

const a2pErrorNextSteps = {
  '30007': 'Use the 30007 review with the failed SMS, sender details, and consent evidence.',
  '30032': 'This code points to toll-free verification. Check the actual sender and use the toll-free review.',
  '30033': 'Check the campaign status in Trust Center and contact HighLevel Support about suspension.',
  '30034': 'Verify the sender is linked to the correct approved campaign and shows A2P Verified.',
  '30037': 'Contact HighLevel Support to review outbound messaging restrictions on the account.',
};

function a2pErrorFinding(values) {
  if (!values.issue || values.issue === 'none' || !values['reported-error']?.trim()) return [];
  const codes = [...new Set(values['reported-error'].match(/\b\d{5}\b/g) || [])];
  const known = codes.filter(code => a2pErrorNextSteps[code]);
  if (known.length) return known.map(code => ({ label: 'Reported error ' + code, state: 'review', detail: a2pErrorNextSteps[code] }));
  const guidance = {
    rejection: 'Review the exact rejection reason in Trust Center and address it before resubmitting.',
    delivery: 'Match the exact error to the error lookup or HighLevel’s error dictionary before retrying.',
    activation: 'Check the campaign association and exact number tag in Phone Numbers. Escalate if activation remains unresolved.',
  };
  return [{ label: 'Reported issue', state: 'review', detail: guidance[values.issue] }];
}

export function runAudit(id, mode, values) {
  const questions = activeQuestions(audits[id], mode, values);
  const findings = questions.map(question => {
    const value = (values[question.id] || '').trim();
    const item = { label: question.label };
    if (!value) return { ...item, state: 'missing', detail: 'Enter the detail or confirm what you found.' };
    const issue = formatIssue(question, value, values);
    if (issue) return { ...item, state: 'review', detail: issue };
    if (question.id === 'links' && value === 'na' && /(?:https?:\/\/|\bwww\.)/i.test(values.sample || '')) {
      return { ...item, state: 'review', detail: 'The pasted text appears to include a link. Review its destination and update this answer.' };
    }
    if (question.expected && !question.expected.includes(value)) {
      return { ...item, state: 'review', detail: nextFor(question, value) };
    }
    return { ...item, state: 'pass', detail: question.options?.[value] || (question.type === 'tel' || question.type === 'url' ? 'Format checked.' : 'Provided.') };
  });
  if (questions.some(question => question.messageReview)) findings.push(...messageFindings(values));
  if (id === 'a2p' && mode === 'live') findings.push(...a2pErrorFinding(values));
  return findings;
}
