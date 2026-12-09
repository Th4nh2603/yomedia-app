import type { UploadActivity, UploadActivityRow } from "@yomedia-app/shared";

export type UploadActivityRepository = {
  record(ownerId: string, event: UploadActivity): Promise<void>;
  list(ownerId: string): Promise<UploadActivityRow[]>;
};
