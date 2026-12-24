// The download buttons of a report.
import { Download } from "lucide-react";
import { reportDownload } from "./reportExport";

function save(file, type) {
  const { fileName, mimeType, content } = reportDownload(file, type);
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Not at once: some browsers start reading the file only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** `build` makes the report's file when a button is pressed, from what is on screen at that moment. */
export default function ReportDownloads({ label, build }) {
  return (
    <div className="ad-rep-downloads" role="group" aria-label={`Download ${label}`}>
      {[["txt", "Download .txt"], ["csv", "Download for Excel"]].map(([type, text]) => (
        <button key={type} type="button" className="ad-secondary" aria-label={`${text}: ${label}`} onClick={() => save(build(), type)}>
          <Download size={18} aria-hidden="true" />
          {text}
        </button>
      ))}
    </div>
  );
}
