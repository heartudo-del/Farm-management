// utils/pdfUtils.ts
import html2canvas from "html2canvas"
import jsPDF from "jspdf"

/**
 * Export a given element to PDF.
 * @param elementRef The HTML element (useRef.current) you want to export
 * @param fileName The name of the PDF file
 * @param orientation Optional orientation: "portrait" or "landscape" (default: "portrait")
 */
export async function exportToPDF(
  elementRef: HTMLElement,
  fileName: string,
  orientation: "portrait" | "landscape" = "portrait",
) {
  if (!elementRef) return

  // Capture the element as a canvas
  const canvas = await html2canvas(elementRef, { scale: 2 })
  const imgData = canvas.toDataURL("image/png")

  const pdfOrientation = orientation === "landscape" ? "l" : "p"
  const pdf = new jsPDF(pdfOrientation, "mm", "a4")
  const imgProps = pdf.getImageProperties(imgData)
  const pdfWidth = pdf.internal.pageSize.getWidth()
  const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width

  pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight)

  // Save the file
  pdf.save(`${fileName}.pdf`)
}
