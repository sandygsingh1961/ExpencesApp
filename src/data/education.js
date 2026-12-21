// The entry title is the first field (`title`); `amount` feeds the total.
const eduForm = (docLabel, fields) => ({ titleKeys: ['title'], submitLabel: 'Save Details', docLabel, fields });

const EDUCATION_SECTIONS = [
  { id: 'fees', name: 'School Fees', icon: '🏫' },
  { id: 'picnic', name: 'Picnic', icon: '🚌' },
  { id: 'stationery', name: 'Stationery', icon: '✏️' },
  { id: 'project', name: 'Project', icon: '🔬' },
  { id: 'function', name: 'Annual Function', icon: '🎭' },
];


// Only school fees keep an upload (the fee receipt).
const EDUCATION_FORMS = {
  fees: eduForm('Upload Fee Receipt', [
    { key: 'title', label: 'Fee Type', type: 'text', placeholder: 'e.g. Term 1 tuition' },
    { key: 'amount', label: 'Fees Amount (₹)', type: 'number' },
    { key: 'receipt', label: 'Receipt No', type: 'text', optional: true },
    { key: 'paidOn', label: 'Paid On', type: 'date' },
  ]),
  picnic: eduForm(null, [
    { key: 'title', label: 'Picnic Place', type: 'text', placeholder: 'e.g. Zoo' },
    { key: 'amount', label: 'Picnic Amount (₹)', type: 'number' },
    { key: 'picnicDate', label: 'Picnic Date', type: 'date' },
  ]),
  stationery: eduForm(null, [
    { key: 'title', label: 'Item', type: 'text', placeholder: 'e.g. Notebooks' },
    { key: 'quantity', label: 'Quantity', type: 'number', optional: true },
    { key: 'amount', label: 'Amount (₹)', type: 'number' },
    { key: 'purchased', label: 'Purchase Date', type: 'datetime-local', defaultNow: true },
  ]),
  project: eduForm(null, [
    { key: 'title', label: 'Project Name', type: 'text' },
    { key: 'subject', label: 'Subject', type: 'text', optional: true },
    { key: 'amount', label: 'Project Cost (₹)', type: 'number' },
    { key: 'due', label: 'Submission Date', type: 'date' },
  ]),
  function: eduForm(null, [
    { key: 'title', label: 'Event / Item', type: 'text', placeholder: 'e.g. Dance' },
    { key: 'role', label: 'Role / Costume', type: 'text', optional: true },
    { key: 'amount', label: 'Amount (₹)', type: 'number' },
    { key: 'eventDate', label: 'Event Date', type: 'date' },
  ]),
};

const CHILD_FIELDS = [
  { key: 'name', label: 'Child Name' },
  { key: 'grade', label: 'Class' },
  { key: 'school', label: 'School Name' },
  { key: 'roll', label: 'Roll No' },
];

export default {
  id: 'education',
  chooser: { subKey: 'grade', fields: CHILD_FIELDS },
  sections: EDUCATION_SECTIONS,
  forms: EDUCATION_FORMS,
};
