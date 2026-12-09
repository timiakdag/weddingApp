// Turns sheets from responsesExport.js into an .xlsx file and starts the browser's download. The
// only file that knows about the write-excel-file library, so swapping libraries touches only this.
//
// The library is loaded with a dynamic import() when Download is clicked, so neither guests nor
// the admin page download it before then (Vite puts it in its own chunk).
export async function downloadWorkbook(fileName, sheets) {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  await writeExcelFile(
    sheets.map(sheet => ({
      sheet: sheet.name,
      data: [sheet.header.map(value => ({ value, fontWeight: "bold" })), ...sheet.rows],
      columns: sheet.widths.map(width => ({ width })),
      dateFormat: "yyyy-mm-dd hh:mm",
      stickyRowsCount: 1, // the header row stays in view while scrolling
    }))
  ).toFile(fileName);
}
