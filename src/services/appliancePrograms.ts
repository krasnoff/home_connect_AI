import { requestApplianceData } from './applianceData';

export type ApplianceProgram = { key: string; name?: string };

function parseProgram(entry: unknown): ApplianceProgram {
  if (!entry || typeof entry !== 'object' || !('key' in entry)
    || typeof entry.key !== 'string' || !entry.key.trim()) {
    throw new Error('Invalid appliance program.');
  }
  const { key } = entry;
  return 'name' in entry && typeof entry.name === 'string' ? { key, name: entry.name } : { key };
}

export async function fetchAppliancePrograms(
  haId: string,
  accessToken: string | undefined,
  signal: AbortSignal,
): Promise<ApplianceProgram[]> {
  const data = await requestApplianceData(haId, accessToken, signal, 'programs/', 'appliance programs');
  if (!data || typeof data !== 'object' || !('programs' in data) || !Array.isArray(data.programs)) {
    throw new Error('Invalid appliance program list.');
  }
  return data.programs.map(parseProgram);
}
