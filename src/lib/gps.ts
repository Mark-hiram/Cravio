export interface GpsCoords {
  lat: number;
  lng: number;
  accuracyMeters?: number;
}

export function getCurrentGpsPosition(): Promise<GpsCoords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('GPS is not supported on this device or browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyMeters: Math.round(position.coords.accuracy),
        });
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            reject(
              new Error(
                'Location permission was denied. Please allow GPS access in your browser settings.',
              ),
            );
            break;
          case err.POSITION_UNAVAILABLE:
            reject(new Error('Unable to determine your GPS location right now.'));
            break;
          case err.TIMEOUT:
            reject(new Error('GPS request timed out. Please try again outdoors or check signal.'));
            break;
          default:
            reject(new Error('Could not read your GPS location.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      },
    );
  });
}

export function formatGpsAddress(coords: GpsCoords): string {
  return `GPS ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} · Nyeri County`;
}

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
