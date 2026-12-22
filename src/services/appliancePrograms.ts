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

type ProgramOption = { key: string } & Record<string, unknown>;
export type ApplianceProgramDetails = ApplianceProgram & { options?: ProgramOption[] };

function isProgramOption(value: unknown): value is ProgramOption {
  return !!value && typeof value === 'object' && 'key' in value
    && typeof value.key === 'string' && !!value.key.trim();
}

export async function fetchApplianceProgram(
  haId: string,
  programId: string,
  accessToken: string | undefined,
  signal: AbortSignal,
): Promise<ApplianceProgramDetails> {
  if (!programId.trim() || programId === '.' || programId === '..') {
    throw new Error('Invalid program ID.');
  }
  const data = await requestApplianceData(
    haId, accessToken, signal, `programs/available/${encodeURIComponent(programId)}`, 'program details',
  );
  if (!data || typeof data !== 'object' || !('key' in data) || data.key !== programId) {
    throw new Error('Unexpected appliance program.');
  }
  const program = parseProgram(data);
  if (!('options' in data)) return program;
  if (!Array.isArray(data.options) || !data.options.every(isProgramOption)) {
    throw new Error('Invalid program options.');
  }
  return { ...program, options: data.options };
}
