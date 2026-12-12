export interface HomeapplianceObj {
  data: Data;
}

export interface Data {
  homeappliances: Homeappliance[];
}

export interface Homeappliance {
  name: string;
  brand: string;
  vib: string;
  connected: boolean;
  type: string;
  enumber: string;
  haId: string;
}

export function isHomeapplianceObj(value: unknown): value is HomeapplianceObj {
  if (!value || typeof value !== 'object' || !('data' in value)) return false;
  const data = value.data;
  if (!data || typeof data !== 'object' || !('homeappliances' in data)) return false;
  return Array.isArray(data.homeappliances) && data.homeappliances.every((item: unknown) => {
    if (!item || typeof item !== 'object') return false;
    const appliance = item as Record<string, unknown>;
    return typeof appliance.connected === 'boolean'
      && ['name', 'brand', 'vib', 'type', 'enumber', 'haId'].every((key) => typeof appliance[key] === 'string');
  });
}
