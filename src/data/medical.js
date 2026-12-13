import { MEMBER_FIELDS } from './people.js';

const MEDICAL_SECTIONS = [
  { id: 'visits', name: 'Doctor Visits', icon: '🩺' },
  { id: 'medicines', name: 'Medicines', icon: '💊' },
  { id: 'labs', name: 'Lab Reports', icon: '🧪' },
  { id: 'vaccines', name: 'Vaccination', icon: '💉' },
  { id: 'hospital', name: 'Hospital Bills', icon: '🏥' },
];

const MEDICAL_FORMS = {
  visits: {
    docLabel: 'Upload Prescription / Receipt',
    fields: [
      { key: 'provider', label: 'Doctor Name', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Clinic / Hospital', type: 'text', capitalize: 'words' },
      { key: 'visitDate', label: 'Visit Date', type: 'date' },
      { key: 'diagnosis', label: 'Reason / Diagnosis', type: 'text', capitalize: 'sentences' },
      { key: 'amount', label: 'Fee Paid (₹)', type: 'number' },
      { key: 'nextVisit', label: 'Next Visit', type: 'date', optional: true },
    ],
  },
  medicines: {
    docLabel: 'Upload Prescription',
    fields: [
      { key: 'provider', label: 'Medicine Name', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Dosage / Frequency', type: 'text', capitalize: 'sentences' },
      { key: 'doctor', label: 'Prescribed By', type: 'text', capitalize: 'words', optional: true },
      { key: 'start', label: 'Start Date', type: 'date' },
      { key: 'end', label: 'End Date', type: 'date', optional: true },
      { key: 'amount', label: 'Cost (₹)', type: 'number' },
    ],
  },
  labs: {
    docLabel: 'Upload Report',
    fields: [
      { key: 'provider', label: 'Test Name', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Lab Name', type: 'text', capitalize: 'words' },
      { key: 'testDate', label: 'Test Date', type: 'date' },
      { key: 'result', label: 'Result / Remark', type: 'text', capitalize: 'sentences', optional: true },
      { key: 'amount', label: 'Cost (₹)', type: 'number' },
    ],
  },
  vaccines: {
    docLabel: 'Upload Certificate',
    fields: [
      { key: 'provider', label: 'Vaccine', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Dose', type: 'text', capitalize: 'words' },
      { key: 'given', label: 'Date Given', type: 'date' },
      { key: 'nextDue', label: 'Next Due', type: 'date', optional: true },
      { key: 'clinic', label: 'Clinic / Hospital', type: 'text', capitalize: 'words', optional: true },
      { key: 'amount', label: 'Cost (₹)', type: 'number', optional: true },
    ],
  },
  hospital: {
    docLabel: 'Upload Bill',
    fields: [
      { key: 'provider', label: 'Hospital', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Bill No', type: 'text' },
      { key: 'admitted', label: 'Admission Date', type: 'date' },
      { key: 'discharged', label: 'Discharge Date', type: 'date', optional: true },
      { key: 'reason', label: 'Reason', type: 'text', capitalize: 'sentences' },
      { key: 'amount', label: 'Total Bill (₹)', type: 'number' },
      { key: 'claimed', label: 'Insurance Claimed (₹)', type: 'number', optional: true },
    ],
  },
};

// Menus that show the six family members first, then a set of tabs with a form each.

export default {
  id: 'medical',
  chooser: { label: 'Family', subKey: 'relation', fields: MEMBER_FIELDS },
  sections: MEDICAL_SECTIONS,
  forms: MEDICAL_FORMS,
};
