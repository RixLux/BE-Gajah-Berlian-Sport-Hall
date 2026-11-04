import { OperationalHours } from './value-objects/OperationalHours';
import { Coordinates } from './value-objects/Coordinates';
import { Venue } from './entities/Venue';
import { Court } from './entities/Court';
import {
  InvalidCoordinatesException,
  InvalidHourlyRateException,
  InvalidOperatingHoursException,
} from './exceptions/CourtExceptions';

describe('Court & Venue Domain', () => {
  describe('OperationalHours Value Object', () => {
    it('should create valid operational hours (8 to 22)', () => {
      const hours = OperationalHours.create(8, 22);
      expect(hours.openingHour).toBe(8);
      expect(hours.closingHour).toBe(22);
    });

    it('should validate whether a slot is within hours', () => {
      const hours = OperationalHours.create(8, 22);

      expect(hours.isWithinHours(8, 2)).toBe(true);  // 08:00 - 10:00 -> ok
      expect(hours.isWithinHours(20, 2)).toBe(true); // 20:00 - 22:00 -> ok
      expect(hours.isWithinHours(21, 2)).toBe(false); // 21:00 - 23:00 -> exceeds 22:00
      expect(hours.isWithinHours(7, 1)).toBe(false);  // 07:00 - 08:00 -> before open
    });

    it('should reject opening hour later than or equal to closing hour', () => {
      expect(() => OperationalHours.create(22, 8)).toThrow(InvalidOperatingHoursException);
      expect(() => OperationalHours.create(10, 10)).toThrow(InvalidOperatingHoursException);
    });

    it('should reject out of range hours', () => {
      expect(() => OperationalHours.create(-1, 22)).toThrow(InvalidOperatingHoursException);
      expect(() => OperationalHours.create(8, 25)).toThrow(InvalidOperatingHoursException);
    });
  });

  describe('Coordinates Value Object', () => {
    it('should create valid coordinates', () => {
      const coords = Coordinates.create(-6.2088, 106.8456);
      expect(coords.latitude).toBe(-6.2088);
      expect(coords.longitude).toBe(106.8456);
    });

    it('should throw for invalid latitude or longitude bounds', () => {
      expect(() => Coordinates.create(-95, 100)).toThrow(InvalidCoordinatesException);
      expect(() => Coordinates.create(95, 100)).toThrow(InvalidCoordinatesException);
      expect(() => Coordinates.create(0, -185)).toThrow(InvalidCoordinatesException);
      expect(() => Coordinates.create(0, 185)).toThrow(InvalidCoordinatesException);
    });
  });

  describe('Venue & Court Entities', () => {
    it('should create a venue and toggle active status', () => {
      const hours = OperationalHours.create(8, 22);
      const coords = Coordinates.create(-6.2, 106.8);
      const venue = Venue.create('v-1', 'Gajah Berlian', 'gajah-berlian', 'Jl. Sport', coords, hours);

      expect(venue.name).toBe('Gajah Berlian');
      expect(venue.isActive).toBe(true);

      venue.deactivate();
      expect(venue.isActive).toBe(false);

      venue.activate();
      expect(venue.isActive).toBe(true);
    });

    it('should create court with valid hourly rate', () => {
      const court = Court.create('c-1', 'v-1', 'Lapangan 1', 1, 'Vinyl', 40000);

      expect(court.name).toBe('Lapangan 1');
      expect(court.baseHourlyRate).toBe(40000);
      expect(court.isActive).toBe(true);

      court.updateHourlyRate(50000);
      expect(court.baseHourlyRate).toBe(50000);
    });

    it('should reject non-positive hourly rate', () => {
      expect(() => Court.create('c-1', 'v-1', 'Lapangan 1', 1, 'Vinyl', 0)).toThrow(InvalidHourlyRateException);
      expect(() => Court.create('c-1', 'v-1', 'Lapangan 1', 1, 'Vinyl', -100)).toThrow(InvalidHourlyRateException);
    });
  });
});
