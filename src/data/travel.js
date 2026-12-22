const TRAVEL_SECTIONS = [
  { id: 'ola', name: 'Ola', icon: '🚕' },
  { id: 'uber', name: 'Uber', icon: '🚖' },
  { id: 'rapido', name: 'Rapido', icon: '🏍️' },
  { id: 'train', name: 'Train', icon: '🚆' },
  { id: 'bus', name: 'Bus', icon: '🚌' },
  { id: 'tourist', name: 'Tourist Car', icon: '🚐' },
  { id: 'flight', name: 'Plane', icon: '✈️' },
  { id: 'hotel', name: 'Hotel Stay', icon: '🏨' },
  { id: 'metro', name: 'Metro / Local', icon: '🚇' },
];

const TRIP_PAY = ['UPI', 'Cash', 'Credit Card', 'Wallet', 'NetBanking', 'Cheque'];

// Every trip records whether it was paid and how (the mode can stay empty while pending).
const travelPay = [
  { key: 'payment', label: 'Payment Status', type: 'select', options: ['Paid', 'Pending', 'Refunded'] },
  { key: 'mode', label: 'Payment Mode', type: 'select', options: TRIP_PAY, optional: true },
];

// Cab rides (Ola / Uber / Rapido) share one form.
const rideForm = (types) => ({
  docLabel: 'Upload Receipt',
  fields: [
    { key: 'provider', label: 'Pickup Location', type: 'text', capitalize: 'words' },
    { key: 'number', label: 'Drop Location', type: 'text', capitalize: 'words' },
    { key: 'tripDate', label: 'Trip Date', type: 'date' },
    { key: 'rideType', label: 'Ride Type', type: 'select', options: types },
    { key: 'distance', label: 'Distance (km)', type: 'number', plain: true, optional: true },
    { key: 'amount', label: 'Fare (₹)', type: 'number' },
    ...travelPay,
    { key: 'bookingId', label: 'Booking ID', type: 'text', optional: true },
  ],
});

const TRAVEL_FORMS = {
  ola: rideForm(['Bike', 'Auto', 'Mini', 'Prime Sedan', 'SUV']),
  uber: rideForm(['Moto', 'Auto', 'UberGo', 'Premier', 'XL']),
  rapido: rideForm(['Bike', 'Auto', 'Cab']),
  train: {
    docLabel: 'Upload Ticket',
    fields: [
      { key: 'provider', label: 'From Station', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'To Station', type: 'text', capitalize: 'words' },
      { key: 'trainName', label: 'Train Name / No', type: 'text', capitalize: 'words' },
      { key: 'pnr', label: 'PNR No', type: 'text', optional: true },
      { key: 'journeyDate', label: 'Journey Date', type: 'date' },
      { key: 'travelClass', label: 'Class', type: 'select', options: ['SL', '3A', '2A', '1A', 'CC', '2S'] },
      { key: 'passengers', label: 'Passengers', type: 'number', plain: true },
      { key: 'amount', label: 'Ticket Fare (₹)', type: 'number' },
      { key: 'ticketStatus', label: 'Ticket Status', type: 'select', options: ['Confirmed', 'RAC', 'Waiting', 'Cancelled'] },
      ...travelPay,
    ],
  },
  bus: {
    docLabel: 'Upload Ticket',
    fields: [
      { key: 'provider', label: 'From', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'To', type: 'text', capitalize: 'words' },
      { key: 'operator', label: 'Bus Operator', type: 'text', capitalize: 'words' },
      { key: 'journeyDate', label: 'Journey Date', type: 'date' },
      { key: 'seatType', label: 'Seat Type', type: 'select', options: ['AC Sleeper', 'Non-AC Sleeper', 'AC Seater', 'Non-AC Seater'] },
      { key: 'passengers', label: 'Passengers', type: 'number', plain: true },
      { key: 'amount', label: 'Ticket Fare (₹)', type: 'number' },
      { key: 'ticketNo', label: 'Ticket No', type: 'text', optional: true },
      ...travelPay,
    ],
  },
  tourist: {
    docLabel: 'Upload Receipt / Booking',
    fields: [
      { key: 'provider', label: 'Pickup Location', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Destination', type: 'text', capitalize: 'words' },
      { key: 'agency', label: 'Agency / Driver', type: 'text', capitalize: 'words' },
      { key: 'contact', label: 'Driver Contact', type: 'tel', optional: true },
      { key: 'startDate', label: 'Start Date', type: 'date' },
      { key: 'endDate', label: 'End Date', type: 'date', optional: true },
      { key: 'carType', label: 'Car Type', type: 'select', options: ['Hatchback', 'Sedan', 'SUV', 'Tempo Traveller'] },
      { key: 'distance', label: 'Total Distance (km)', type: 'number', plain: true, optional: true },
      { key: 'amount', label: 'Total Cost (₹)', type: 'number' },
      ...travelPay,
    ],
  },
  flight: {
    docLabel: 'Upload Ticket',
    fields: [
      { key: 'provider', label: 'From (Airport)', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'To (Airport)', type: 'text', capitalize: 'words' },
      { key: 'airline', label: 'Airline', type: 'text', capitalize: 'words' },
      { key: 'flightNo', label: 'Flight No', type: 'text' },
      { key: 'pnr', label: 'PNR No', type: 'text', optional: true },
      { key: 'travelDate', label: 'Travel Date', type: 'date' },
      { key: 'travelClass', label: 'Class', type: 'select', options: ['Economy', 'Premium Economy', 'Business'] },
      { key: 'passengers', label: 'Passengers', type: 'number', plain: true },
      { key: 'amount', label: 'Ticket Fare (₹)', type: 'number' },
      ...travelPay,
    ],
  },
  hotel: {
    docLabel: 'Upload Booking / Bill',
    fields: [
      { key: 'provider', label: 'Hotel Name', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'City', type: 'text', capitalize: 'words' },
      { key: 'checkIn', label: 'Check-in', type: 'date' },
      { key: 'checkOut', label: 'Check-out', type: 'date' },
      { key: 'rooms', label: 'Rooms', type: 'number', plain: true },
      { key: 'amount', label: 'Total Bill (₹)', type: 'number' },
      ...travelPay,
      { key: 'bookingId', label: 'Booking ID', type: 'text', optional: true },
    ],
  },
  metro: {
    docLabel: 'Upload Ticket',
    fields: [
      { key: 'provider', label: 'From', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'To', type: 'text', capitalize: 'words' },
      { key: 'tripDate', label: 'Trip Date', type: 'date' },
      { key: 'transport', label: 'Transport', type: 'select', options: ['Metro', 'Local Train', 'City Bus', 'Auto'] },
      { key: 'amount', label: 'Fare (₹)', type: 'number' },
      ...travelPay,
    ],
  },
};

// Grid columns for a trip: where from, where to, the travel date, the people (if asked), the mode and the fare.
const tripColumns = (form) => {
  const date = form.fields.find((f) => f.type === 'date' && !f.optional)?.key;
  const people = form.fields.find((f) => f.key === 'passengers')?.key;
  return { ...form, columns: ['provider', 'number', date, people, 'mode', 'amount'].filter(Boolean) };
};

export default {
  id: 'travel',
  sections: TRAVEL_SECTIONS,
  forms: Object.fromEntries(Object.entries(TRAVEL_FORMS).map(([id, form]) => [id, tripColumns(form)])),
};
