import type { Place, TravelMode } from '../data/trip.models';

export interface DestinationIdea {
  id: string;
  place: Place;
  regionLabel: string;
  highlights: [string, string];
}

function destination(
  id: string,
  name: string,
  regionLabel: string,
  latitude: number,
  longitude: number,
  timeZone: string,
  highlights: [string, string],
): DestinationIdea {
  return {
    id,
    place: { name, coordinates: { latitude, longitude }, timeZone },
    regionLabel,
    highlights,
  };
}

export interface DestinationRegion {
  label: string;
  destinations: DestinationIdea[];
}

export interface TripType {
  label: string;
  mode: TravelMode;
  regions: DestinationRegion[];
}

export const TRIP_TYPES: TripType[] = [
  {
    label: 'International',
    mode: 'flight',
    regions: [
      {
        label: 'Europe',
        destinations: [
          destination('lisbon', 'Lisbon', 'Portugal', 38.7223, -9.1393, 'Europe/Lisbon', [
            'Alfama',
            'Belém Tower',
          ]),
          destination('edinburgh', 'Edinburgh', 'Scotland', 55.9533, -3.1883, 'Europe/London', [
            'Edinburgh Castle',
            'Arthur’s Seat',
          ]),
        ],
      },
      {
        label: 'Asia',
        destinations: [
          destination('kyoto', 'Kyoto', 'Japan', 35.0116, 135.7681, 'Asia/Tokyo', [
            'Fushimi Inari Shrine',
            'Arashiyama Bamboo Grove',
          ]),
          destination('singapore', 'Singapore', 'Singapore', 1.2897, 103.8501, 'Asia/Singapore', [
            'Gardens by the Bay',
            'Singapore Botanic Gardens',
          ]),
        ],
      },
      {
        label: 'Central America',
        destinations: [
          destination(
            'la-fortuna',
            'La Fortuna',
            'Costa Rica',
            10.4716,
            -84.6454,
            'America/Costa_Rica',
            ['Arenal Volcano', 'La Fortuna Waterfall'],
          ),
          destination(
            'antigua',
            'Antigua Guatemala',
            'Guatemala',
            14.5586,
            -90.7295,
            'America/Guatemala',
            ['Santa Catalina Arch', 'Cerro de la Cruz'],
          ),
        ],
      },
    ],
  },
  {
    label: 'Beach',
    mode: 'drive',
    regions: [
      {
        label: 'East Coast',
        destinations: [
          destination(
            'cape-cod',
            'Cape Cod',
            'Massachusetts',
            41.917,
            -70.0005,
            'America/New_York',
            ['Cape Cod National Seashore', 'Nauset Light'],
          ),
          destination(
            'outer-banks',
            'Outer Banks',
            'North Carolina',
            35.5585,
            -75.4665,
            'America/New_York',
            ['Cape Hatteras', 'Jockey’s Ridge'],
          ),
        ],
      },
      {
        label: 'West Coast',
        destinations: [
          destination(
            'cannon-beach',
            'Cannon Beach',
            'Oregon',
            45.8918,
            -123.9615,
            'America/Los_Angeles',
            ['Haystack Rock', 'Ecola State Park'],
          ),
          destination(
            'laguna-beach',
            'Laguna Beach',
            'California',
            33.5427,
            -117.7854,
            'America/Los_Angeles',
            ['Main Beach', 'Heisler Park'],
          ),
        ],
      },
      {
        label: 'Gulf Coast',
        destinations: [
          destination(
            'gulf-shores',
            'Gulf Shores',
            'Alabama',
            30.246,
            -87.7008,
            'America/Chicago',
            ['Gulf State Park', 'Gulf Shores Public Beach'],
          ),
          destination(
            'clearwater',
            'Clearwater Beach',
            'Florida',
            27.977,
            -82.8279,
            'America/New_York',
            ['Pier 60', 'Sand Key Park'],
          ),
        ],
      },
    ],
  },
  {
    label: 'National parks',
    mode: 'drive',
    regions: [
      {
        label: 'Mountain West',
        destinations: [
          destination(
            'grand-teton',
            'Grand Teton National Park',
            'Wyoming',
            43.7511,
            -110.7274,
            'America/Denver',
            ['Jenny Lake', 'Taggart Lake'],
          ),
        ],
      },
    ],
  },
  {
    label: 'State parks',
    mode: 'drive',
    regions: [
      {
        label: 'Kentucky',
        destinations: [
          destination(
            'natural-bridge',
            'Natural Bridge State Resort Park',
            'Kentucky',
            37.7765,
            -83.6832,
            'America/New_York',
            ['Natural Bridge', 'Original Trail'],
          ),
          destination(
            'cumberland-falls',
            'Cumberland Falls State Resort Park',
            'Kentucky',
            36.8397,
            -84.3431,
            'America/New_York',
            ['Cumberland Falls', 'Eagle Falls Trail'],
          ),
        ],
      },
      {
        label: 'Midwest',
        destinations: [
          destination(
            'turkey-run',
            'Turkey Run State Park',
            'Indiana',
            39.881,
            -87.2023,
            'America/Indiana/Indianapolis',
            ['Sugar Creek', 'Rocky Hollow'],
          ),
          destination(
            'hocking-hills',
            'Hocking Hills State Park',
            'Ohio',
            39.4356,
            -82.5417,
            'America/New_York',
            ['Old Man’s Cave', 'Ash Cave'],
          ),
        ],
      },
      {
        label: 'West',
        destinations: [
          destination(
            'valley-of-fire',
            'Valley of Fire State Park',
            'Nevada',
            36.4299,
            -114.515,
            'America/Los_Angeles',
            ['Elephant Rock', 'Atlatl Rock'],
          ),
          destination(
            'dead-horse-point',
            'Dead Horse Point State Park',
            'Utah',
            38.4699,
            -109.7404,
            'America/Denver',
            ['Dead Horse Point Overlook', 'East Rim Trail'],
          ),
        ],
      },
    ],
  },
];
