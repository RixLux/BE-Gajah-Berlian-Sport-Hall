import { ValueObject } from '../../common/ValueObject';
import { InvalidCoordinatesException } from '../exceptions/CourtExceptions';

interface CoordinatesProps {
  latitude: number;
  longitude: number;
}

export class Coordinates extends ValueObject<CoordinatesProps> {
  private constructor(props: CoordinatesProps) {
    super(props);
  }

  public static create(latitude: number, longitude: number): Coordinates {
    if (typeof latitude !== 'number' || Number.isNaN(latitude) || latitude < -90 || latitude > 90) {
      throw new InvalidCoordinatesException(`Latitude must be between -90 and 90. Received: ${latitude}`);
    }

    if (typeof longitude !== 'number' || Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
      throw new InvalidCoordinatesException(`Longitude must be between -180 and 180. Received: ${longitude}`);
    }

    return new Coordinates({ latitude, longitude });
  }

  get latitude(): number {
    return this.props.latitude;
  }

  get longitude(): number {
    return this.props.longitude;
  }
}
