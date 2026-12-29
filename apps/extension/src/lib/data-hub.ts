import { downloadFile } from "@minifocus/utils";
import { exportFullBackup } from "./storage";

export { downloadFile, exportFullBackup };

export async function downloadBackupJson(): Promise<void> {
  const json = await exportFullBackup();
  downloadFile(json, "minifocus.json", "application/json");
}
