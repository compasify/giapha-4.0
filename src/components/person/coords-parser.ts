export interface ParsedCoords {
  lat: number;
  lng: number;
}

/**
 * Parse GPS coordinates from a Google Maps URL or raw "lat, lng" string.
 * Supports:
 * - `@lat,lng` (standard Google Maps URL)
 * - `q=lat,lng`, `destination=lat,lng`, `ll=lat,lng`
 * - `!3dLAT!4dLNG` (Google Maps place data parameter)
 * - raw `lat, lng` / `lat; lng` / `lat lng`
 */
export function parseGoogleMapsCoords(raw: string): ParsedCoords | null {
  const s = raw.trim();
  if (!s) return null;

  // 1. !3dLAT!4dLNG (exact pin coordinates in Google Maps place URLs — check before @ viewport center)
  const pinMatch = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pinMatch) {
    const lat = parseFloat(pinMatch[1]);
    const lng = parseFloat(pinMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 2. @lat,lng
  const atMatch = s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 3. ?q=lat,lng / &destination=lat,lng / &ll=lat,lng
  const qMatch = s.match(/[?&](?:q|destination|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (qMatch) {
    const lat = parseFloat(qMatch[1]);
    const lng = parseFloat(qMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 4. Plain "lat, lng" pair
  const pairMatch = s.match(/(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)/);
  if (pairMatch) {
    const lat = parseFloat(pairMatch[1]);
    const lng = parseFloat(pairMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export function googleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
