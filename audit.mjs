const field = (id, label, hint, type = 'text', extra = {}) => ({ id, label, hint, type, ...extra });
const select = (id, label, hint, options, extra = {}) => field(id, label, hint, 'select', { options, ...extra });
const yesNo = { yes: 'Yes', no: 'No', unknown: 'Not sure' };
const methods = { web: 'Website form', widget: 'HighLevel chat widget', keyword: 'Keyword or QR code', verbal: 'Verbal consent', paper: 'Paper form', other: 'Another method' };
const routes = { a2p: 'US local 10-digit (A2P)', toll: 'US or Canadian toll-free', other: 'Short code, international, or other', unknown: 'Unknown' };
const kinds = { mobile: 'Mobile', landline: 'Landline', voip: 'VoIP', toll: 'Toll-free', unknown: 'Unknown' };
const campaignStatuses = { approved: 'Approved', pending: 'Pending', rejected: 'Rejected', suspended: 'Suspended', missing: 'No campaign', unknown: 'Unavailable' };
const tollStatuses = { approved: 'Verified (Approved)', pending: 'Pending', rejected: 'Rejected', missing: 'Restricted / unverified', unknown: 'Unavailable' };
const isWeb = values => ['web', 'widget'].includes(values.method);

const rejected = field('reason', 'Exact rejection code and reviewer notes', 'Copy all the reasons and required fixes from HighLevel. If none are visible, enter “No reason shown”.', 'textarea');
const identity = field('brand', 'Legal business name on the application', 'Use the exact business name shown on the registration.');
const dba = field('dba', 'Public sender name or DBA (optional)', 'Enter the name recipients see if it differs from the legal name.', 'text', { optional: true });
const website = field('website', 'Website submitted for review', 'Paste the exact URL from the application.', 'url');
const liveWebsite = select('webPublic', 'Can you open that website in a private window?', 'The site should open without an account or password and show the business and its services.', yesNo);
const brandMatches = select('brandMatches', 'Do the website, application, and opt-in identify the same business?', 'If they use different names, check that the DBA relationship is clear.', yesNo);
const useCase = field('use', 'Selected use case and submitted description', 'Include who sends messages, who receives them, and what they receive.', 'textarea');
const sample = field('sample', 'Submitted sample messages', 'Paste the samples exactly as submitted, one per line. Replace any customer details with placeholders.', 'textarea');
const consent = [
  select('method', 'How do recipients opt in?', 'Choose the primary method shown in the filing. Describe any additional methods below.', methods),
  field('flow', 'Submitted opt-in flow', 'Explain how someone reaches the point of consent, what they do to agree, and when they get a message.', 'textarea'),
  field('proof', 'Public opt-in form or hosted proof URL', 'For offline or gated flows, link to reviewable evidence such as a form or script. Use an example without customer information.', 'url'),
  select('proofPublic', 'Can you open the opt-in evidence without signing in?', 'Test the exact link submitted, preferably in a private window.', yesNo),
  field('consent', 'Exact wording shown or read at opt-in', 'Paste the message or script used to ask for agreement to receive SMS.', 'textarea'),
  select('checkbox', 'Can users decline SMS on the web form?', 'Check whether the SMS choice starts unchecked, is optional, and is separate from other agreements.', { yes: 'Yes. Separate, optional, and unchecked', no: 'No. Required, prechecked, or bundled', unknown: 'Not sure' }, { condition: isWeb }),
  field('privacy', 'Privacy Policy URL', 'Use the direct page or document reviewers can open.', 'url'),
  field('terms', 'SMS Terms or Terms & Conditions URL', 'Use the direct page or document reviewers can open.', 'url'),
  select('policyPublic', 'Can the reviewer open the policy and terms?', 'Check access without login and confirm the pages describe this business and its SMS program.', yesNo),
];
const sender = field('from', 'From number', 'Enter the exact number used for the failed send, including country code for international senders.', 'tel');
const destination = field('to', 'To number', 'Enter the number shown on the failed send. It stays in this browser and is omitted from copied summaries.', 'tel');
const failedMessage = field('message', 'Example of the failed SMS', 'Paste the full message as sent, including resolved fields, links, and any appended footer. Replace customer details with placeholders.', 'textarea');
const registeredUse = field('registeredUse', 'Approved use case and audience', 'Paste or summarize the registration description. Include the message types and audiences it covers.', 'textarea');
const registeredFlow = field('registeredFlow', 'Registered opt-in method and disclosure', 'Paste or describe the approval’s consent flow and what recipients agreed to receive.', 'textarea');
const routeIs = route => values => values.route === route;

export const audits = {
  a2p: {
    title: 'A2P campaign rejection',
    hint: 'In HighLevel, open Trust Center → Brand & Campaigns → Campaigns. Copy the rejected campaign’s details and View required fixes.',
    groups: [
      ['Rejection and business', [rejected, identity, dba, website, liveWebsite, brandMatches]],
      ['Campaign submission', [useCase, sample]],
      ['Consent and policy evidence', consent],
    ],
  },
  'toll-free': {
    title: 'Toll-free verification rejection',
    hint: 'Open Phone System → Manage Numbers and use the rejected verification details for that exact sender.',
    groups: [
      ['Rejection and business', [rejected, field('number', 'Rejected toll-free number', 'Enter the number shown on the verification request.', 'tel'), identity, dba, website, liveWebsite, brandMatches]],
      ['Verification submission', [useCase, sample]],
      ['Consent and policy evidence', consent],
    ],
  },
  filtering: {
    title: '30007 delivery investigation',
    hint: 'Use the exact error and message from HighLevel Conversations. Start with one real example.',
    groups: [
      ['Failed message', [
        field('code', 'Error from the failed message', 'For example, Error 30007: Message filtered.'),
        failedMessage, sender,
        select('route', 'From number type', 'Choose the actual sender type for this send.', routes),
        destination, select('destinationKind', 'To number type', 'Use the actual line type if known.', kinds),
        select('consented', 'Did the recipient opt in to this type of message?', 'Verify this against their consent record.', yesNo),
        select('optedOut', 'Was the recipient opted out or marked SMS DND?', 'Check the contact history and SMS DND status.', yesNo),
      ]],
      ['Campaign or verification details', [
        field('registeredBrand', 'Registered sender or business name', 'Use the public name shown in the registration.'),
        field('registrationRef', 'Campaign or verification reference', 'Enter the campaign ID, verification ID, or the sender label you checked. Use “Unavailable” if the ID is hidden.'),
        select('registration', 'A2P campaign state', 'Check the intended campaign in Trust Center.', campaignStatuses, { condition: routeIs('a2p') }),
        select('attached', 'Does the exact sender show A2P Verified for that campaign?', 'Check the number’s status and campaign association in Phone Numbers.', yesNo, { condition: routeIs('a2p') }),
        select('tollVerification', 'Toll-free verification state', 'Check the status displayed beneath the exact sender in Manage Numbers.', tollStatuses, { condition: routeIs('toll') }),
        select('providerStatus', 'Is this sender approved for this use with its provider?', 'Check the routing provider and any required registration for this sender.', yesNo, { condition: values => !['a2p', 'toll'].includes(values.route) }),
        registeredUse, registeredFlow,
        select('matchesUse', 'Does the failed message match the approved use case and audience?', 'Compare the actual payload with the use case shown above.', yesNo),
        select('matchesConsent', 'Does the recipient’s actual consent match the registered flow?', 'Compare the evidence for the actual recipient and type of message.', yesNo),
      ]],
    ],
  },
};

const a2pCodes = {
  '30886': ['Campaign description is unclear or mismatched', 'Describe the sender, recipients, purpose, and message types. Match the selected use case.'],
  '30889': ['Embedded phone number mismatch', 'Check the embedded-number setting and include the number in the relevant sample if you will send it.'],
  '30892': ['Sample links are insecure or shortened', 'Use full, direct HTTPS URLs for the actual business destinations shown in the samples.'],
  '30893': ['Sample messages are incomplete or mismatched', 'Provide representative sample messages, identify the sender, and include opt-out wording in at least one.'],
  '30896': ['Opt-in workflow or evidence is insufficient', 'List each consent method and provide a working form link or hosted evidence that shows exactly how recipients agree to SMS.'],
  '30907': ['Website does not match the campaign or brand', 'Use the public website for this business, then align the brand name and campaign description with it.'],
  '30908': ['Privacy Policy was missing or could not be found', 'Put a public Privacy Policy link in the message flow and make it reachable from the consent page.'],
  '30914': ['Sole proprietor identity mismatch', 'Check the registered name against the submitted site, samples, and description.'],
  '30915': ['Sole proprietor type does not match the business', 'Check whether the legal entity requires a standard brand registration.'],
  '30918': ['DBA relationship is unclear', 'Document the exact DBA and align the public brand, legal name, and consent flow.'],
  '30925': ['SMS checkbox is absent or preselected', 'Make SMS consent a separate, optional, unchecked choice.'],
  '30931': ['The opt-in flow does not let the user decline SMS', 'Provide a clear way to decline SMS without accepting it as part of another action.'],
  '30932': ['Privacy disclosure conflicts with SMS consent requirements', 'Review the policy’s actual handling of SMS opt-in data and correct any marketing-sharing conflict before resubmitting.'],
};
const tollCodes = {
  '30440': ['Reviewer did not specify a clear cause', 'Check the other reviewer notes and ask HighLevel Support for the underlying rejection reason.'],
  '30449': ['Sample-message URL issue', 'Check the branded destination, URL format, and consistency with the business and use case.'],
  '30475': ['SMS consent is bundled with another agreement', 'Collect separate, affirmative SMS consent.'],
  '30476': ['Opt-in proof was not provided', 'Provide reviewer-accessible evidence for the actual consent method and show the wording and consent action.'],
  '30505': ['SMS consent is mandatory to obtain service', 'Make SMS consent optional in the relevant flow.'],
  '30507': ['Consent does not match the use case', 'Align the permitted message types in the opt-in wording with the submitted description and samples.'],
  '30508': ['Consent checkbox is preselected', 'Require the recipient to actively opt in with an unchecked option.'],
  '30509': ['Opt-in URL was inaccessible', 'Test the exact evidence link in a private window and provide hosted proof when the original flow is gated.'],
  '30510': ['Opt-in evidence is incomplete or illegible', 'Provide a complete, readable example showing the business, wording, and consent action.'],
  '30511': ['No verbal consent script was supplied', 'Provide the actual script and show how the customer responds to opt in.'],
  '30513': ['SMS opt-in wording is unclear', 'State explicitly which business will text the recipient and what messages they agree to receive.'],
  '30543': ['Required opt-in link is missing', 'Provide the live link or the hosted evidence accepted for your consent method.'],
  '30547': ['Opt-out instructions are missing at consent', 'Add a clear opt-out instruction at the point of consent.'],
};
const sharedCodes = {
  '30497': ['The use case description is incomplete', 'Identify the business, recipients, message content, and why they receive each message type.'],
  '30532': ['Personal messaging is unsupported by this registration', 'Review the actual use case and contact support if it was misclassified.'],
  '30533': ['Person-to-person messaging is unsupported by this registration', 'Review the actual use case and contact support if it was misclassified.'],
};
const textReasons = [
  [/privac|data sharing/, ['Privacy policy', 'Check that the direct policy link is public and that the policy accurately explains SMS data handling.']],
  [/checkbox|check.?box|pre.?select|mandatory consent|bundled/, ['SMS choice on the opt-in form', 'Check for separate, optional, affirmative consent that starts unchecked.']],
  [/opt.?in|consent|call to action|message flow/, ['Opt-in evidence or wording', 'Check the exact wording, consent action, and publicly accessible evidence.']],
  [/website|domain|inaccessible|broken link/, ['Website or evidence access', 'Open the submitted links in a private window and check that the pages match the applicant.']],
  [/sample|message example/, ['Submitted message samples', 'Compare the actual samples with the registered use case and check sender and opt-out language.']],
  [/dba|legal name|sole proprietor|brand mismatch/, ['Business identification', 'Compare the registration, site, and opt-in for the same business and document any DBA.']],
  [/use case|description/, ['Messaging use case', 'Compare the audience, message purpose, opt-in language, and sample messages.']],
];

export function errorCodes(text) {
  return [...new Set((text || '').match(/\b\d{5}\b/g) || [])];
}

export function auditFields(id, groupIndex, values) {
  return audits[id].groups[groupIndex][1].filter(question => !question.condition || question.condition(values));
}

function validUrl(value) {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.') && !url.username && !url.password;
  } catch {
    return false;
  }
}

function parsePhone(value, allowShortCode = false) {
  if (allowShortCode && /^\d{5,6}$/.test(value)) return { valid: true, nanp: false, toll: false, canonical: value };
  const digits = value.replace(/\D/g, '');
  const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  const nanp = /^[2-9]\d{2}[2-9]\d{6}$/.test(national) && (!value.startsWith('+') || (digits.length === 11 && digits.startsWith('1')));
  const international = /^\+[1-9]\d{7,14}$/.test('+' + digits) && value.startsWith('+') && !digits.startsWith('1');
  const valid = /^\+?[\d\s().-]+$/.test(value) && (nanp || international);
  return { valid, nanp, toll: nanp && /^(800|833|844|855|866|877|888)/.test(national), canonical: nanp ? '1' + national : digits };
}

const item = (state, label, detail) => ({ state, label, detail });
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const containsPhrase = (text, phrase) => (' ' + normalize(text) + ' ').includes(' ' + normalize(phrase) + ' ');
const optOut = /\b(stop|unsubscribe|opt[ -]?out)\b/i;

function checkFields(questions, values) {
  return questions.flatMap(question => {
    const value = (values[question.id] || '').trim();
    if (!value) return question.optional ? [] : [item('missing', question.label, 'Provide the submitted or observed detail.')];
    if (question.type === 'url' && !validUrl(value)) return [item('review', question.label, 'Enter the full public URL, starting with https:// or http://.')];
    if (question.type === 'tel' && !parsePhone(value, question.id === 'from' && ['other', 'unknown'].includes(values.route)).valid) return [item('missing', question.label, question.id === 'from' && ['other', 'unknown'].includes(values.route) ? 'Enter the actual short code or include the international country code after +.' : 'Enter a valid US/Canadian number or include the international country code after +.')];
    return [];
  });
}

function reasonFindings(id, reason) {
  if (!reason) return [];
  const map = id === 'a2p' ? a2pCodes : tollCodes;
  const codes = errorCodes(reason);
  const findings = codes.map(code => {
    const known = map[code] || sharedCodes[code];
    if (known) return item('reported', code + ' · ' + known[0], known[1]);
    if (id === 'a2p' && /^(3095[0-9]|3096[0-4])$/.test(code)) {
      return item('reported', code + ' · Check resubmission eligibility', 'Read the required fixes and current forbidden or high-risk category guidance. Do not resubmit the same campaign if the stated restriction makes it ineligible.');
    }
    return item('missing', 'Unmapped reviewer code ' + code, 'Read the full reviewer note and look up the exact code in the official guide or request clarification from HighLevel Support.');
  });
  if (codes.some(code => map[code] || sharedCodes[code])) return findings;
  const themes = textReasons.filter(([pattern]) => pattern.test(reason.toLowerCase()));
  return [...findings, ...themes.map(([, [title, detail]]) => item('review', 'Possible theme · ' + title, detail)),
    ...(!codes.length && !themes.length ? [item('missing', 'Reviewer reason is unclear', 'Get the original rejection and required fixes from HighLevel. The gaps below can help prepare a follow-up.')]: [])];
}

export function rejectionReview(id, values) {
  const fields = audits[id].groups.flatMap((_, index) => auditFields(id, index, values));
  const findings = [...reasonFindings(id, values.reason?.trim()), ...checkFields(fields, values)];
  const status = (key, label, problem, verify) => {
    if (values[key] === 'no') findings.push(item('review', label, problem));
    if (values[key] === 'unknown') findings.push(item('missing', label, verify));
  };
  status('webPublic', 'Submitted website access', 'An inaccessible website can prevent the reviewer from verifying the business. Supply the correct public site.', 'Open the exact submitted site without logging in.');
  status('brandMatches', 'Business identity differs across materials', 'Align the website, application, and opt-in with the legal name or documented DBA.', 'Compare the legal or documented DBA names across the submission.');
  status('proofPublic', 'Opt-in evidence access', 'Replace the submitted link with a reviewer-accessible form or hosted proof.', 'Open the consent evidence without logging in.');
  status('policyPublic', 'Policy and terms access', 'Fix inaccessible policy and terms pages and use direct links.', 'Open both policy links in a private window.');
  status('checkbox', 'SMS consent choice', 'A required, bundled, or prechecked option can cause a rejection. Give users a separate, optional, unchecked SMS choice.', 'Test whether a user can decline SMS and still complete the main form.');
  if (id === 'toll-free' && values.number && parsePhone(values.number).valid && !parsePhone(values.number).toll) {
    findings.push(item('review', 'Sender is outside supported toll-free prefixes', 'Use the exact US or Canadian toll-free number on the rejected verification.'));
  }
  if (values.consent && !/\b(sms|text(?:s| messages?| messaging)?)\b/i.test(values.consent)) {
    findings.push(item('review', 'Consent text does not clearly mention SMS', 'Check whether the actual disclosure explicitly asks for consent to receive SMS or text messages.'));
  }
  const senderName = values.dba?.trim() || values.brand;
  if (values.sample && senderName && !containsPhrase(values.sample, senderName)) {
    findings.push(item('review', 'Submitted sender name was not found in the examples', 'Compare the examples with the legal or public name customers actually recognize.'));
  }
  if (id === 'a2p' && values.sample && values.sample.split(/\r?\n/).filter(line => line.trim()).length < 2) {
    findings.push(item('missing', 'Only one sample line was provided', 'Add the second submitted example on a separate line so both samples can be reviewed.'));
  }
  if (values.sample && !optOut.test(values.sample)) {
    findings.push(item('review', 'No familiar opt-out wording in the examples', 'Check the carrier requirements for the use case and include clear opt-out instructions in the applicable sample.'));
  }
  if (values.sample && /(?:http:\/\/|\b(?:bit\.ly|tinyurl\.com|t\.co)\/)/i.test(values.sample)) {
    findings.push(item('review', 'Sample link may need correction', 'Use the intended branded HTTPS destination and check the reviewer’s link guidance.'));
  }
  const reported = findings.filter(entry => entry.state === 'reported').length;
  return {
    findings,
    title: reported ? 'Reviewer reason identified' : findings.some(entry => entry.state === 'review') ? 'Possible reasons for rejection' : findings.length ? 'More evidence needed' : 'No additional gap found in the supplied details',
    next: id === 'a2p' ? 'Compare the findings with View required fixes. Correct all applicable issues and check which campaign fields can be edited before resubmitting.' : 'Compare the findings with the verification rejection. Correct the affected evidence and check whether HighLevel offers resubmission or a support appeal.',
  };
}

export const escalationNeeds = [
  'HighLevel sub-account or location ID and the name of the workflow or conversation',
  'Exact sending number, sender type, and destination numbers with line types when known',
  'At least three recent distinct contact examples from the past seven days when available, with conversation links or failed message IDs',
  'Exact 30007 error, delivery status, and timestamps with time zones for each example',
  'Actual messages as sent, sender identity, links and any opt-out footer',
  'A2P campaign or toll-free verification reference, exact sender status, and evidence of recipient consent',
  'Affected scope, when the problem started, and what you already checked',
];

export function deliveryReview(stage, values) {
  const fields = auditFields('filtering', stage - 1, values);
  const findings = checkFields(fields, values);
  const incomplete = findings.length > 0;
  if (stage === 1) {
    const codes = errorCodes(values.code);
    const from = parsePhone(values.from || '', ['other', 'unknown'].includes(values.route));
    const to = parsePhone(values.to || '');
    if (values.code && !codes.includes('30007')) findings.push(item('review', 'The example does not show error 30007', 'Paste the exact error or use the SMS error lookup for the displayed code.'));
    if (from.valid && to.valid && from.canonical === to.canonical) findings.push(item('review', 'From and To are the same number', 'Confirm you copied the actual sender and destination for the failed send.'));
    if (from.valid && (values.route === 'toll' && !from.toll || values.route === 'a2p' && (!from.nanp || from.toll))) findings.push(item('review', 'From number does not match the selected route', 'Confirm the sender number and type shown for this send.'));
    if (values.destinationKind === 'landline') findings.push(item('note', 'Destination is listed as a landline', 'Check SMS capability and the actual line type. A landline alone does not establish why 30007 was returned.'));
    if (values.consented === 'no') findings.push(item('review', 'Recipient did not consent to this type of SMS', 'Resolve consent before sending again.'));
    if (values.optedOut === 'yes') findings.push(item('review', 'Recipient was opted out or on SMS DND', 'Honor the opt-out or DND. Use your approved re-opt-in process when appropriate.'));
    if (values.message && /(?:http:\/\/|\b(?:bit\.ly|tinyurl\.com|t\.co)\/)/i.test(values.message)) findings.push(item('note', 'The example includes an insecure or public shortened link', 'Review the actual link, its destination, and HighLevel’s branded-link guidance before retrying.'));
    const missing = findings.some(entry => entry.state === 'missing');
    const reason = findings.some(entry => entry.state === 'review');
    return {
      findings, advance: !missing && !reason,
      title: reason ? 'Review these issues first' : missing ? 'More message details needed' : 'No clear cause in the message example',
      next: reason ? 'Correct or verify these items. If filtering persists, update this example and check again.' : missing ? 'Complete the message details to run the initial check.' : 'Cross-check the registration for the exact sending number before escalating.',
    };
  }

  function compare(key, accepted, label, detail) {
    const value = values[key];
    if (value && ![accepted, 'unknown'].includes(value)) findings.push(item('review', label, detail));
    if (value === 'unknown') findings.push(item('missing', label, 'Record that you could not verify this and ask Support to check it.'));
  }
  compare('registration', 'approved', 'A2P campaign status', 'Resolve the registration state in Trust Center. Verify the campaign is approved before retrying.');
  compare('attached', 'yes', 'Exact number-to-campaign association', 'Confirm the exact number is linked and A2P Verified for this campaign.');
  compare('tollVerification', 'approved', 'Toll-free verification', 'Resolve verification for the exact sender. Wait for Verified (Approved) before retrying.');
  compare('providerStatus', 'yes', 'Sender approval with the routing provider', 'Verify registration and messaging eligibility with the provider.');
  compare('matchesUse', 'yes', 'Mismatch with the approved use case', 'Align the sending audience and actual message with the approved use case.');
  compare('matchesConsent', 'yes', 'Mismatch with the registered consent flow', 'Verify the recipient agreed through the approved flow to receive this message type.');
  if (values.registeredBrand && values.message && !containsPhrase(values.message, values.registeredBrand)) {
    findings.push(item('note', 'Registered sender name not found in the pasted text', 'Compare the actual delivered payload and appended wording with the public sender identity on the registration.'));
  }
  const reason = findings.some(entry => entry.state === 'review');
  return {
    findings, escalate: !incomplete && !reason,
    title: reason ? 'Registration or consent needs attention' : incomplete ? 'Complete the registration comparison' : 'Escalate if filtering persists',
    next: reason ? 'Address or verify these mismatches before retrying. A mismatch is a lead, not proof of the carrier’s decision.' : incomplete ? 'Fill in the remaining campaign details. Select Unavailable or Not sure where the form offers it.' : 'The supplied evidence does not establish the filtering cause. Send the following items to HighLevel Support through your authorized channel.',
  };
}
