import "server-only";

// CSV files for Excel (phase 13): a UTF-8 BOM so Excel shows Arabic names,
// CRLF line ends, quotes around every value. A value that starts with = + - @
// gets a leading ' so Excel never runs it as a formula (CSV injection).
const cell = (value) => {
  if (value === null || value === undefined) return '""';
  let text = value instanceof Date ? value.toISOString().slice(0, 16).replace("T", " ") : String(value);
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
};

export function toCsv(headers, rows) {
  const lines = [headers.map(cell).join(","), ...rows.map((row) => row.map(cell).join(","))];
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export function csvResponse(filename, headers, rows) {
  return new Response(toCsv(headers, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
