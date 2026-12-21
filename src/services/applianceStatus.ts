export enum OperationState {
  Inactive = 'BSH.Common.EnumType.OperationState.Inactive',
  Ready = 'BSH.Common.EnumType.OperationState.Ready',
  DelayedStart = 'BSH.Common.EnumType.OperationState.DelayedStart',
  Run = 'BSH.Common.EnumType.OperationState.Run',
  Pause = 'BSH.Common.EnumType.OperationState.Pause',
  ActionRequired = 'BSH.Common.EnumType.OperationState.ActionRequired',
  Finished = 'BSH.Common.EnumType.OperationState.Finished',
  Error = 'BSH.Common.EnumType.OperationState.Error',
  Aborting = 'BSH.Common.EnumType.OperationState.Aborting',
}

export enum DoorState {
  Open = 'BSH.Common.EnumType.DoorState.Open',
  Closed = 'BSH.Common.EnumType.DoorState.Closed',
  Locked = 'BSH.Common.EnumType.DoorState.Locked',
}

export enum PowerState {
  On = 'BSH.Common.EnumType.PowerState.On',
  Off = 'BSH.Common.EnumType.PowerState.Off',
  Standby = 'BSH.Common.EnumType.PowerState.Standby',
}

const powerKey = 'BSH.Common.Setting.PowerState';
const values = {
  'BSH.Common.Status.OperationState': Object.values(OperationState),
  'BSH.Common.Status.DoorState': Object.values(DoorState),
  'BSH.Common.Status.RemoteControlActive': [true, false],
  'BSH.Common.Status.RemoteControlStartAllowed': [true, false],
  'BSH.Common.Status.LocalControlActive': [true, false],
  [powerKey]: Object.values(PowerState),
};

export type StatusKey = keyof typeof values;
export type StatusValue<K extends StatusKey> = (typeof values)[K][number];

export function isStatusKey(key: unknown): key is StatusKey {
  return typeof key === 'string' && Object.hasOwn(values, key);
}

async function requestStatusData(
  haId: string,
  accessToken: string | undefined,
  signal: AbortSignal,
  key?: StatusKey,
): Promise<unknown> {
  if (!accessToken) throw new Error('Log in to retrieve appliance status.');
  const baseUrl = process.env.EXPO_PUBLIC_BASE_URL;
  if (!baseUrl) throw new Error('EXPO_PUBLIC_BASE_URL is not configured.');
  if (!haId.trim() || haId === '.' || haId === '..') throw new Error('Invalid appliance ID.');
  if (key !== undefined && !isStatusKey(key)) throw new Error('Unsupported appliance status key.');

  const resource = key === powerKey ? 'settings' : 'status';
  const url = `${baseUrl.replace(/\/+$/, '')}/api/homeappliances/${encodeURIComponent(haId)}/${resource}${key ? `/${key}` : ''}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.bsh.sdk.v1+json' },
    signal,
  });
  if (!response.ok) throw new Error(`Could not retrieve ${key ?? 'appliance statuses'} (HTTP ${response.status}).`);
  const body: unknown = await response.json();
  signal.throwIfAborted();
  return body && typeof body === 'object' && 'data' in body ? body.data : null;
}

export type ApplianceStatusEntry = {
  key: string;
  value: string | boolean | number;
  unit?: string;
};

function isStatusEntry(entry: unknown): entry is ApplianceStatusEntry {
  return !!entry && typeof entry === 'object'
    && 'key' in entry && typeof entry.key === 'string' && !!entry.key.trim()
    && 'value' in entry && ['string', 'boolean', 'number'].includes(typeof entry.value)
    && (!('unit' in entry) || typeof entry.unit === 'string');
}

export async function fetchApplianceStatuses(
  haId: string,
  accessToken: string | undefined,
  signal: AbortSignal,
): Promise<ApplianceStatusEntry[]> {
  const data = await requestStatusData(haId, accessToken, signal);
  if (!data || typeof data !== 'object' || !('status' in data)
    || !Array.isArray(data.status) || !data.status.every(isStatusEntry)) {
    throw new Error('Invalid appliance status list.');
  }
  return data.status;
}

export async function fetchApplianceStatus<K extends StatusKey>(
  haId: string,
  key: K,
  accessToken: string | undefined,
  signal: AbortSignal,
): Promise<StatusValue<K>> {
  const data = await requestStatusData(haId, accessToken, signal, key);
  if (!data || typeof data !== 'object' || !('key' in data) || data.key !== key || !('value' in data)) {
    throw new Error(`Invalid response for ${key}.`);
  }
  const allowed: readonly StatusValue<K>[] = values[key];
  const value = allowed.find(item => item === data.value);
  if (value === undefined) throw new Error(`Invalid value for ${key}.`);
  return value;
}
