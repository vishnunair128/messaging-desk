const gsmBasic = new Set([..."@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"]);
const gsmExtended = new Set([..."\f^{}\\[~]|€"]);

export function estimateSms(message, tollFree = false) {
  const characters = [...message];
  const unicode = [...new Set(characters.filter(character => !gsmBasic.has(character) && !gsmExtended.has(character)))];
  const isUnicode = unicode.length > 0;
  const single = isUnicode ? 70 : 160;
  const multipart = isUnicode ? (tollFree ? 66 : 67) : (tollFree ? 152 : 153);
  const sizes = characters.map(character => isUnicode ? character.length : (gsmExtended.has(character) ? 2 : 1));
  const units = sizes.reduce((sum, size) => sum + size, 0);
  let segments = Number(units > 0);
  if (units > single) {
    let used = 0;
    for (const size of sizes) {
      if (used + size > multipart) {
        segments++;
        used = 0;
      }
      used += size;
    }
  }
  return { characters: characters.length, unicode, single, multipart, units, segments, isUnicode };
}

const prompt = ['Choose the status in HighLevel', 'Use the current label from the sub-account that owns the number.'];

const brandSteps = {
  pending: ['Brand under review', 'Wait for the brand decision in Trust Center.'],
  rejected: ['Resolve the brand rejection', 'Open the brand in Trust Center. Review the rejection reason and follow the correction or support instructions.'],
  missing: ['Register the brand', 'Start brand registration in Trust Center before submitting a campaign.'],
};

const campaignSteps = {
  pending: ['Campaign under review', 'Monitor the campaign in Trust Center. Wait for approval before linking the sending number.'],
  rejected: ['Resolve the campaign rejection', 'Open the campaign in Trust Center. Address the listed rejection reason before submitting again.'],
  suspended: ['Escalate the suspension', 'Contact HighLevel Support with the campaign details and suspension status.'],
  missing: ['Create a campaign', 'Use the approved brand to submit a campaign for the intended messaging use case.'],
};

const senderSteps = {
  verified: ['A2P registration verified', 'The selected statuses show registration is complete. Use this number for its approved use case with opted-in recipients.', 'good'],
  progress: ['Carrier registration in progress', 'Wait for the number to show A2P Verified.'],
  rejected: ['Sender registration rejected', 'Contact HighLevel Support with the sending number and campaign details.'],
  untagged: ['Check the campaign association', 'Confirm the number is linked to the approved campaign. Link it from the Phone Numbers menu if needed, then wait for A2P Verified.'],
};

export function a2pStep(brand, campaign, sender) {
  if (brand !== 'approved') return brandSteps[brand] || prompt;
  if (campaign !== 'approved') return campaignSteps[campaign] || prompt;
  return senderSteps[sender] || prompt;
}

export const tollSteps = {
  '': prompt,
  approved: ['Verification approved', 'The selected status allows US and Canadian SMS/MMS, subject to applicable consent and messaging policies.', 'good'],
  pending: ['Verification pending', 'Wait for Verified (Approved) before sending SMS/MMS to the US or Canada.'],
  restricted: ['Verification required', 'Submit verification from Manage Numbers and wait for approval before sending.'],
  rejected: ['Review the rejection reason', 'Correct the submission and resubmit if HighLevel allows it. Contact Support for an appeal when resubmission is unavailable.'],
};

export function tollFormat(input) {
  const text = input.trim();
  if (!text) return '';
  if (!/^\+?[\d\s().-]+$/.test(text)) return 'Enter a NANP number without an extension.';
  const digits = text.replace(/\D/g, '');
  const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if ((text.startsWith('+') && digits.length !== 11) || !/^[2-9]\d{2}[2-9]\d{6}$/.test(national)) {
    return 'Enter a 10-digit NANP number or include the +1 country code.';
  }
  return /^(800|833|844|855|866|877|888)/.test(national)
    ? 'The number matches a North American toll-free prefix. Check its verification in HighLevel.'
    : 'This prefix is outside the North American toll-free ranges. Check the number type in HighLevel.';
}
