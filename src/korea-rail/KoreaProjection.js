// Shared geographic projection for the entire Korean Peninsula (1 world unit = 1 km)
export const ORIGIN_LAT = 37.5;
export const ORIGIN_LON = 127.6;

const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON = 111.320 * Math.cos((ORIGIN_LAT * Math.PI) / 180); // ~88.31 km/deg

export const KOREA_BOUNDS = {
  minLat: 33.0,
  maxLat: 43.1,
  minLon: 124.0,
  maxLon: 131.2,
};

export function latLonToWorld(lat, lon) {
  return {
    x: (lon - ORIGIN_LON) * KM_PER_DEG_LON,
    z: -(lat - ORIGIN_LAT) * KM_PER_DEG_LAT,
  };
}

export function worldToLatLon(x, z) {
  return {
    lat: ORIGIN_LAT - z / KM_PER_DEG_LAT,
    lon: ORIGIN_LON + x / KM_PER_DEG_LON,
  };
}

// Approximate DMZ latitude as a smooth function of longitude (124.5..129.0)
export function getDmzLatAtLon(lon) {
  if (lon < 126.4) return 37.82;
  if (lon < 127.4) return 37.95 + (lon - 126.4) * 0.35;
  return 38.30 + (lon - 127.4) * 0.22;
}

export function isNorthKorea(lat, lon) {
  return lat > getDmzLatAtLon(lon);
}
