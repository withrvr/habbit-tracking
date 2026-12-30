import { showToast } from "../ui/toast";

/** Handing files to the person: to the downloads, or to another app. */

export function download(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Whether this browser can hand such a file to other apps. */
export const canShare = (name: string, type: string) =>
  typeof navigator.canShare === "function" &&
  navigator.canShare({ files: [new File(["{}"], name, { type })] });

/** The share menu of the system. True once it was handed over; closing the menu is no error. */
export async function share(file: File, title: string): Promise<boolean> {
  try {
    await navigator.share({ files: [file], title });
    return true;
  } catch (err) {
    if ((err as Error).name !== "AbortError") {
      console.error(err);
      showToast({ kind: "error", text: "Sharing did not work. Save it as a file instead." });
    }
    return false;
  }
}
