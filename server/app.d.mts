export interface ApiOptions {
  dbPath?: string;
  devResetCodes?: boolean;
}
export function createApiHandler(opts?: ApiOptions): ((req: any, res: any, next?: () => void) => void) & { close(): void };
