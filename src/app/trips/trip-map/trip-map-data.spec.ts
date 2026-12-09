import { SAMPLE_TRIP } from '../data/trip-seed';
import { mapLegs, visiblePoints } from './trip-map-data';

describe('map projection', () => {
  it('does not draw a route through a stop without coordinates', () => {
    const leg = SAMPLE_TRIP.legs[2];
    const [stop] = leg.stops;
    const [route] = mapLegs([
      { ...leg, stops: [{ ...stop, place: { ...stop.place, coordinates: null } }] },
    ]);
    expect(route.segments).toEqual([]);
    expect(route.points.map((point) => point.name)).toEqual(['Jackson', 'West Yellowstone']);
  });

  it('shows the selected stop when two visits share the same coordinates', () => {
    const map = mapLegs(SAMPLE_TRIP.legs);
    const points = visiblePoints(map, 'sample-return-slc');
    expect(points.find((point) => point.name === 'Salt Lake City')?.stopId).toBe(
      'sample-return-slc',
    );
    expect(points.filter((point) => point.name === 'Salt Lake City')).toHaveLength(1);
  });
});
