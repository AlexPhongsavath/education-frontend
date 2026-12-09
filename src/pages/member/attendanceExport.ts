import { fmtDate, fmtTime, L, t } from "../../i18n";
import type { AttStatus } from "../../lib/classroom";
import { STATUS_KEY } from "./Attendance";

export interface Report {
  sessions: { id: string; class_id: string; class_la: string; class_en: string; topic: string; date: string; started_ms: number; closed_ms: number | null }[];
  students: { id: string; login_id: string | null; name_la: string; name_en: string; track: string | null; class_id: string }[];
  records: { session_id: string; user_id: string; status: AttStatus; scanned_ms: number | null; note: string | null }[];
}

const LETTER: Record<AttStatus, string> = { present: "P", late: "L", absent: "A", excused: "E" };
const FILL: Record<AttStatus, string> = { present: "FFE3F1E6", late: "FFFCEFD9", absent: "FFF9DEDC", excused: "FFDDE8F6" };

/** Two sheets: a register (students × sessions with P/L/A/E and totals) and a detailed list. */
export async function exportAttendance(r: Report, title: string, fileName = "") {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const rec = new Map(r.records.map((x) => [`${x.user_id}:${x.session_id}`, x]));
  const students = [...new Map(r.students.map((s) => [s.id, s])).values()];

  const ws = wb.addWorksheet(t("att.report"), { views: [{ state: "frozen", xSplit: 3, ySplit: 2 }] });
  ws.addRow([title]).font = { bold: true, size: 14 };
  const head = ws.addRow([t("profile.id"), t("progress.student"), t("class.track"), ...r.sessions.map((s) => `${fmtDate(s.date)}\n${s.topic}`), t("att.present"), t("att.late"), t("att.absent"), t("att.excused"), t("att.rate")]);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
  head.height = 42;
  head.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF7A1F2E" } }));
  for (const s of students) {
    const marks = r.sessions.map((ses) => rec.get(`${s.id}:${ses.id}`)?.status);
    const count = (st: AttStatus) => marks.filter((m) => m === st).length;
    const closed = marks.filter(Boolean).length;
    const row = ws.addRow([s.login_id, L(s, "name"), s.track, ...marks.map((m) => (m ? LETTER[m] : "")), count("present"), count("late"), count("absent"), count("excused"), closed ? (count("present") + count("late") + count("excused")) / closed : null]);
    marks.forEach((m, i) => {
      const c = row.getCell(4 + i);
      c.alignment = { horizontal: "center" };
      if (m) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: FILL[m] } };
    });
    row.getCell(4 + marks.length + 4).numFmt = "0%";
  }
  ws.getColumn(1).width = 12;
  ws.getColumn(2).width = 30;
  ws.getColumn(3).width = 14;
  r.sessions.forEach((_, i) => (ws.getColumn(4 + i).width = 13));
  ws.addRow([]);
  ws.addRow([`P = ${t("att.present")} · L = ${t("att.late")} · A = ${t("att.absent")} · E = ${t("att.excused")}`]).font = { italic: true, color: { argb: "FF6B5B5D" } };

  const d = wb.addWorksheet("Detail");
  d.addRow([t("att.date"), t("att.topic"), t("profile.id"), t("progress.student"), t("lesson.status"), t("att.scanTime"), t("att.note")]).font = { bold: true };
  for (const ses of r.sessions) for (const s of students.filter((x) => x.class_id === ses.class_id)) {
    const x = rec.get(`${s.id}:${ses.id}`);
    d.addRow([ses.date, ses.topic, s.login_id, L(s, "name"), x ? t(STATUS_KEY[x.status]) : "", x?.scanned_ms ? fmtTime(x.scanned_ms) : "", x?.note ?? ""]);
  }
  [12, 26, 12, 30, 12, 10, 30].forEach((w, i) => (d.getColumn(i + 1).width = w));

  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  // ASCII file name: some browsers drop non-Latin download names.
  const slug = fileName.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).toLowerCase();
  a.download = `attendance-${slug ? `${slug}-` : ""}${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
