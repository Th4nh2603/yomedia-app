import type { UploadActivity, UploadActivityRow } from "@yomedia-app/shared";

export type UploadActivityRepository = {
  record(ownerId: string, event: UploadActivity, ipAddress: string | null): Promise<void>;
  list(ownerId: string): Promise<UploadActivityRow[]>;
  listForAdmin(ownerId: string | undefined, offset: number): Promise<UploadActivityRow[]>;
};
