/** Address lookup with OpenStreetMap Nominatim (free, no key; light use only). Port of geocode.dart / osm_map_web.dart. */
export interface GeoPlace {
  lat: number;
  lon: number;
  label: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function fromNominatim(j: any): GeoPlace | null {
  const lat = parseFloat(`${j?.lat}`);
  const lon = parseFloat(`${j?.lon}`);
  if (isNaN(lat) || isNaN(lon)) return null;
  const a = j.address ?? {};
  const pick = (keys: string[]) => keys.map((k) => `${a[k] ?? ""}`).find((v) => v) ?? "";
  return {
    lat,
    lon,
    label: `${j.display_name ?? ""}`,
    city: pick(["city", "town", "village", "suburb", "county", "state_district"]),
    state: pick(["state"]),
    postcode: pick(["postcode"]),
    country: pick(["country"]),
  };
}

const BASE = "https://nominatim.openstreetmap.org";

async function getJson(url: string): Promise<any | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { headers: { "Accept-Language": "en" }, signal: ctl.signal });
    if (r.status !== 200) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export async function geocodeSearch(query: string): Promise<GeoPlace | null> {
  const q = query.trim();
  if (q.length < 3) return null;
  const list = await getJson(`${BASE}/search?${new URLSearchParams({ format: "jsonv2", limit: "1", addressdetails: "1", countrycodes: "in", q })}`);
  return Array.isArray(list) && list.length ? fromNominatim(list[0]) : null;
}

export async function geocodeReverse(lat: number, lon: number): Promise<GeoPlace | null> {
  const j = await getJson(`${BASE}/reverse?${new URLSearchParams({ format: "jsonv2", addressdetails: "1", lat: `${lat}`, lon: `${lon}` })}`);
  return j ? fromNominatim(j) : null;
}

/** OpenStreetMap embed URL around a pin (India when no pin yet). */
export function osmEmbedUrl(lat?: number | null, lon?: number | null): string {
  if (lat == null || lon == null) return "https://www.openstreetmap.org/export/embed.html?bbox=68.0%2C6.5%2C97.5%2C35.7&layer=mapnik";
  const dLon = 0.012;
  const dLat = 0.007;
  const bbox = `${lon - dLon}%2C${lat - dLat}%2C${lon + dLon}%2C${lat + dLat}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`;
}

export function currentPosition(): Promise<{ lat: number; lon: number } | null> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: { lat: number; lon: number } | null) => {
      if (!done) {
        done = true;
        resolve(v);
      }
    };
    setTimeout(() => finish(null), 20000);
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => finish({ lat: p.coords.latitude, lon: p.coords.longitude }),
        () => finish(null),
        { enableHighAccuracy: true, timeout: 15000 },
      );
    } catch {
      finish(null);
    }
  });
}

/** Reads a File as base64 (no data: prefix). */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",").pop() ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}
