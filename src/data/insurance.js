import { payMode, select } from './shared.js';
import { MEMBER_FIELDS } from './people.js';

const INSURANCE_SECTIONS = [
  { id: 'health', name: 'Health', icon: '🏥' },
  { id: 'life', name: 'Life', icon: '❤️' },
  { id: 'accident', name: 'Accident', icon: '🚑' },
  { id: 'critical', name: 'Critical Illness', icon: '🩺' },
  { id: 'card', name: 'Health Card', icon: '💳' },
  { id: 'claims', name: 'Claims', icon: '🧾' },
];

const company = { key: 'provider', label: 'Insurance Company', type: 'text' };
const policyNo = { key: 'number', label: 'Policy No', type: 'text' };
const premium = { key: 'amount', label: 'Premium Amount (₹)', type: 'number' };

// Health, life and critical-illness policies share one shape; accident has no start date or nominee.
const policy = (sumLabel, expiryLabel) => ({
  docLabel: 'Upload Policy Copy',
  fields: [
    company,
    policyNo,
    { key: 'sumInsured', label: sumLabel, type: 'number' },
    premium,
    { key: 'start', label: 'Start Date', type: 'date' },
    { key: 'expiry', label: expiryLabel, type: 'date' },
    { key: 'nominee', label: 'Nominee', type: 'text', optional: true },
    payMode, // how the premium was paid
  ],
});

const INSURANCE_FORMS = {
  health: policy('Sum Insured (₹)', 'Valid Till'),
  life: policy('Sum Assured (₹)', 'Maturity Date'),
  critical: policy('Sum Insured (₹)', 'Valid Till'),
  accident: {
    docLabel: 'Upload Policy Copy',
    fields: [
      company,
      policyNo,
      { key: 'sumInsured', label: 'Cover Amount (₹)', type: 'number' },
      premium,
      { key: 'expiry', label: 'Valid Till', type: 'date' },
      payMode,
    ],
  },
  // Cashless health card: the card used at network hospitals to avoid paying upfront.
  card: {
    docLabel: 'Upload Card (Front / Back)',
    fields: [
      { key: 'provider', label: 'Insurer / TPA', type: 'text' },
      { key: 'number', label: 'Card No', type: 'text' },
      { key: 'policyNo', label: 'Policy No', type: 'text' },
      { key: 'expiry', label: 'Valid Till', type: 'date' },
      { key: 'helpline', label: 'Cashless Helpline', type: 'text', optional: true },
      { key: 'hospital', label: 'Preferred Network Hospital', type: 'text', optional: true },
    ],
  },
  // Claim tracker: what was claimed, what was approved, and where each claim stands.
  claims: {
    income: true, // money coming in, so no payment mode
    docLabel: 'Upload Claim Document',
    fields: [
      company,
      { key: 'number', label: 'Claim No', type: 'text' },
      { key: 'hospital', label: 'Hospital', type: 'text' },
      { key: 'claimDate', label: 'Claim Date', type: 'date' },
      { key: 'amount', label: 'Claimed Amount (₹)', type: 'number' },
      { key: 'approved', label: 'Approved Amount (₹)', type: 'number', optional: true },
      select('status', 'Status', ['Submitted', 'In Review', 'Approved', 'Settled', 'Rejected']),
    ],
  },
};

export default {
  id: 'insurance',
  chooser: { label: 'Family', subKey: 'relation', fields: MEMBER_FIELDS },
  sections: INSURANCE_SECTIONS,
  forms: INSURANCE_FORMS,
};
