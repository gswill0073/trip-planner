import type { Place, Stop, Trip } from './trip.models';

const denote = (name: string, latitude: number, longitude: number, timeZone: string): Place => ({
  name,
  coordinates: { latitude, longitude },
  timeZone,
});

const saltLake = denote('Salt Lake City', 40.7899, -111.9791, 'America/Denver');
const jackson = denote('Jackson', 43.4799, -110.7624, 'America/Denver');
const teton = denote('Grand Teton National Park', 43.7511, -110.7274, 'America/Denver');
const yellowstone = denote('West Yellowstone', 44.6621, -111.1041, 'America/Denver');

export const SAMPLE_PLACES = [
  saltLake,
  jackson,
  teton,
  yellowstone,
  denote('Louisville', 38.1744, -85.736, 'America/Kentucky/Louisville'),
  denote('Denver', 39.8561, -104.6737, 'America/Denver'),
  denote('Las Vegas', 36.084, -115.1537, 'America/Los_Angeles'),
  denote('Orlando', 28.4312, -81.3081, 'America/New_York'),
  denote('Bozeman', 45.7776, -111.153, 'America/Denver'),
  denote('Zion National Park', 37.2009, -112.9879, 'America/Denver'),
];

const stop = (id: string, place: Place, arrivalDate: string, departureDate: string): Stop => ({
  id,
  place,
  arrivalDate,
  departureDate,
  activities: [],
});

const tetonStop = stop('sample-teton', teton, '2027-06-13', '2027-06-13');
tetonStop.activities = [
  {
    id: 'sample-jenny-lake',
    name: 'Jenny Lake shoreline walk',
    location: 'Jenny Lake Visitor Center',
    coordinates: { latitude: 43.7526, longitude: -110.7204 },
    date: '2027-06-13',
    startTime: '09:00',
    durationMinutes: 90,
    notes: 'Pack a picnic lunch.',
    cost: null,
    currency: 'USD',
    reservationDetails: '',
    reservationUrl: '',
  },
];

export const SAMPLE_TRIP: Trip = {
  id: 'mountain-west',
  title: 'Mountain West Loop',
  startDate: '2027-06-12',
  endDate: '2027-06-19',
  notes: 'Fly into Salt Lake City and make a loop through the Tetons and Yellowstone.',
  sample: true,
  legs: [
    {
      id: 'sample-flight',
      mode: 'flight',
      origin: SAMPLE_PLACES[4],
      destination: stop('sample-slc', saltLake, '2027-06-12', '2027-06-12'),
      stops: [],
      departure: '2027-06-12T08:30',
      arrival: '2027-06-12T10:15',
      flightNumber: '',
    },
    {
      id: 'sample-drive-north',
      mode: 'drive',
      origin: saltLake,
      destination: stop('sample-jackson', jackson, '2027-06-12', '2027-06-13'),
      stops: [],
      departure: '',
      arrival: '',
      flightNumber: '',
    },
    {
      id: 'sample-parks',
      mode: 'drive',
      origin: jackson,
      destination: stop('sample-yellowstone', yellowstone, '2027-06-13', '2027-06-17'),
      stops: [tetonStop],
      departure: '',
      arrival: '',
      flightNumber: '',
    },
    {
      id: 'sample-return',
      mode: 'drive',
      origin: yellowstone,
      destination: stop('sample-return-slc', saltLake, '2027-06-17', '2027-06-19'),
      stops: [],
      departure: '',
      arrival: '',
      flightNumber: '',
    },
  ],
};
