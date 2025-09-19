export interface HttpSyncOptions {
  endpoint: string
}

export async function pullFromServer(_options: HttpSyncOptions): Promise<void> {
  console.warn('HTTP sync adapter is not implemented in MVP')
}

export async function pushToServer(_options: HttpSyncOptions): Promise<void> {
  console.warn('HTTP sync adapter is not implemented in MVP')
}
