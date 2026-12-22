// The few Google calls the Prep queue needs: read the tracker, write the
// router's cells, and keep a Drive watch on the workbook so a commit reaches
// the router without anyone polling the sheet.
//
// The router signs in as a Google service account (GOOGLE_SERVICE_ACCOUNT, the
// JSON key) that has Editor access to the workbook.

import type { CellWrite, Snapshot, QueueRow } from './prep.ts';

export const queueTab = 'Application Queue';
export const controlTab = 'Prep Control';
// Header is row 3; data starts on row 4.
const firstDataRow = 4;

const scopes = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.readonly';

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

export interface DriveChannel {
  id: string;
  resourceId: string;
  expiration: number;
}

let cachedToken: { value: string; expires: number } | null = null;

// Exchanges a signed JWT for an access token, reused until a minute before expiry.
export async function accessToken(serviceAccountJson: string): Promise<string> {
  if (cachedToken && cachedToken.expires > Date.now() + 60_000) return cachedToken.value;

  const account = JSON.parse(serviceAccountJson) as ServiceAccount;
  const issuedAt = Math.floor(Date.now() / 1000);
  const claims = {
    iss: account.client_email,
    scope: scopes,
    aud: 'https://oauth2.googleapis.com/token',
    iat: issuedAt,
    exp: issuedAt + 3600,
  };
  const unsigned = `${base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64Url(JSON.stringify(claims))}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToBytes(account.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${base64Url(signature)}`,
    }),
  });
  if (!response.ok) throw new Error(`Google token: HTTP ${response.status}`);
  const token = (await response.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: token.access_token, expires: Date.now() + token.expires_in * 1000 };
  return token.access_token;
}

// Reads Prep Control!B2 and the queue's identity and Prep columns in one call.
export async function readSnapshot(token: string, workbookId: string): Promise<Snapshot> {
  const ranges = [`'${controlTab}'!B2`, `'${queueTab}'!E${firstDataRow}:E`, `'${queueTab}'!AA${firstDataRow}:AM`];
  const query = ranges.map((range) => 'ranges=' + encodeURIComponent(range)).join('&');
  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${workbookId}/values:batchGet?${query}`, {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!response.ok) throw new Error(`Sheets read: HTTP ${response.status}`);
  const { valueRanges } = (await response.json()) as { valueRanges: { values?: string[][] }[] };
  return toSnapshot(valueRanges.map((range) => range.values ?? []));
}

// AA:AM laid out by offset from AA.
const prepColumn = { action: 0, revision: 1, state: 2, returnedRevision: 9 } as const;

export function toSnapshot([control, requisitions, prepCells]: string[][][]): Snapshot {
  const rows: QueueRow[] = [];
  const count = Math.max(requisitions.length, prepCells.length);
  for (let index = 0; index < count; index++) {
    const cells = prepCells[index] ?? [];
    rows.push({
      row: firstDataRow + index,
      requisition: requisitions[index]?.[0] ?? '',
      action: cells[prepColumn.action] ?? '',
      revision: cells[prepColumn.revision] ?? '',
      state: cells[prepColumn.state] ?? '',
      returnedRevision: cells[prepColumn.returnedRevision] ?? '',
    });
  }
  return { mode: control[0]?.[0] ?? '', rows };
}

export async function writeCells(token: string, workbookId: string, writes: CellWrite[]): Promise<void> {
  if (writes.length === 0) return;
  const data = writes.map((write) => ({ range: `'${queueTab}'!${write.column}${write.row}`, values: [[write.value]] }));
  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${workbookId}/values:batchUpdate`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ valueInputOption: 'RAW', data }),
  });
  if (!response.ok) throw new Error(`Sheets write: HTTP ${response.status}`);
}

// Asks Drive to POST to the router whenever the workbook changes. Channels
// last at most a day, so the router renews on a schedule.
export async function watchWorkbook(token: string, workbookId: string, address: string, channelToken: string): Promise<DriveChannel> {
  const expiration = Date.now() + 24 * 60 * 60 * 1000;
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${workbookId}/watch?supportsAllDrives=true`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: crypto.randomUUID(), type: 'web_hook', address, token: channelToken, expiration }),
  });
  if (!response.ok) throw new Error(`Drive watch: HTTP ${response.status}`);
  const channel = (await response.json()) as { id: string; resourceId: string; expiration: string };
  return { id: channel.id, resourceId: channel.resourceId, expiration: Number(channel.expiration) };
}

export async function stopWatch(token: string, channel: DriveChannel): Promise<void> {
  await fetch('https://www.googleapis.com/drive/v3/channels/stop', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: channel.id, resourceId: channel.resourceId }),
  });
}

function base64Url(input: string | ArrayBuffer): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToBytes(pem: string): ArrayBuffer {
  const body = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}
