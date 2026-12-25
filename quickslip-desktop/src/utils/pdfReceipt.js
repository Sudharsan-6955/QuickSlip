import { jsPDF } from 'jspdf'

const rs = (val) => `Rs.${Number(val || 0).toFixed(2)}`

export function buildReceiptPdfDataUri({ bill, shop, paperSize = '80mm', qrDataUrl = '' }) {
  const isA4 = paperSize === 'a4'
  const widthMm = isA4 ? 210 : paperSize === '58mm' ? 58 : 80
  const items = bill?.items || []
  const hasTaxSplit = Number(bill?.taxAmount || 0) > 0 && Number(bill?.tax || 0) > 0
  const estHeight = isA4
    ? 297
    : Math.max(
        142,
        100 +
          items.length * 6.5 +
          (hasTaxSplit ? 8 : 0) +
          (qrDataUrl ? 34 : 0) +
          (shop?.logo ? 14 : 0)
      )

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: isA4 ? 'a4' : [widthMm, estHeight],
  })

  const margin = isA4 ? 14 : 4
  const contentW = widthMm - margin * 2
  const centerX = widthMm / 2
  let y = isA4 ? 16 : 7

  if (shop?.logo) {
    try {
      const logoSize = isA4 ? 18 : 11
      doc.addImage(shop.logo, 'WEBP', centerX - logoSize / 2, y, logoSize, logoSize)
      y += logoSize + 3
    } catch {
      // ignore unsupported logo encoding
    }
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(isA4 ? 16 : paperSize === '58mm' ? 9 : 11)
  doc.text((shop?.shopName || 'QuickSlip Store').toUpperCase(), centerX, y, { align: 'center' })
  y += isA4 ? 6 : 4

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(isA4 ? 9.5 : paperSize === '58mm' ? 6.5 : 7.5)

  if (shop?.tagline) {
    doc.text(shop.tagline, centerX, y, { align: 'center' })
    y += isA4 ? 4.5 : 3.2
  }

  if (shop?.address) {
    const addrLines = doc.splitTextToSize(shop.address, contentW)
    doc.text(addrLines, centerX, y, { align: 'center' })
    y += addrLines.length * (isA4 ? 4.2 : 3.2)
  }

  const phoneLine = `Ph: ${shop?.phone || ''}${shop?.phone2 ? ` / ${shop.phone2}` : ''}`
  doc.text(phoneLine, centerX, y, { align: 'center' })
  y += isA4 ? 4.5 : 3.4

  if (shop?.gstNumber) {
    doc.setFont('helvetica', 'bold')
    doc.text(`GSTIN: ${shop.gstNumber}`, centerX, y, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    y += isA4 ? 4.5 : 3.5
  }

  y += 1
  doc.setDrawColor(160)
  doc.line(margin, y, widthMm - margin, y)
  y += isA4 ? 6 : 4

  doc.setFontSize(isA4 ? 9.5 : paperSize === '58mm' ? 6.5 : 7.5)
  doc.setFont('helvetica', 'bold')
  doc.text(`Bill: #${bill.billCode || bill.billNumber}`, margin, y)
  doc.setFont('helvetica', 'normal')
  doc.text(`${bill.billDate} ${bill.billTime}`, widthMm - margin, y, { align: 'right' })
  y += isA4 ? 5 : 3.5

  if (bill.customerName || bill.customerPhone) {
    const cust = [
      bill.customerName ? `Cust: ${bill.customerName}` : '',
      bill.customerPhone ? `Mob: ${bill.customerPhone}` : '',
    ]
      .filter(Boolean)
      .join(' | ')
    doc.text(cust, margin, y)
    doc.text(String(bill.paymentMethod || 'cash').toUpperCase(), widthMm - margin, y, {
      align: 'right',
    })
    y += isA4 ? 5 : 3.5
  } else {
    doc.text(`Mode: ${String(bill.paymentMethod || 'cash').toUpperCase()}`, margin, y)
    y += isA4 ? 5 : 3.5
  }

  doc.line(margin, y, widthMm - margin, y)
  y += isA4 ? 5 : 3.8

  const qtyX = widthMm - margin - (isA4 ? 62 : paperSize === '58mm' ? 24 : 33)
  const rateX = widthMm - margin - (isA4 ? 30 : paperSize === '58mm' ? 12 : 17)
  const amtX = widthMm - margin

  doc.setFont('helvetica', 'bold')
  doc.text('Item', margin, y)
  doc.text('Qty', qtyX, y, { align: 'right' })
  doc.text('Rate', rateX, y, { align: 'right' })
  doc.text('Amt', amtX, y, { align: 'right' })
  y += isA4 ? 2.5 : 2
  doc.line(margin, y, widthMm - margin, y)
  y += isA4 ? 5 : 3.5

  doc.setFont('helvetica', 'normal')
  for (const item of items) {
    const maxItemW = qtyX - margin - 4
    const nameLines = doc.splitTextToSize(String(item.name || ''), maxItemW)
    doc.text(nameLines, margin, y)
    doc.text(String(item.quantity), qtyX, y, { align: 'right' })
    doc.text(Number(item.price || 0).toFixed(2), rateX, y, { align: 'right' })
    doc.text(Number(item.amount || 0).toFixed(2), amtX, y, { align: 'right' })
    y += nameLines.length * (isA4 ? 5 : 3.4) + 0.8
  }

  y += 1
  doc.line(margin, y, widthMm - margin, y)
  y += isA4 ? 5.5 : 3.8

  const addRow = (label, value, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.text(label, margin, y)
    doc.text(value, amtX, y, { align: 'right' })
    y += isA4 ? 5.2 : 3.6
  }

  addRow('Subtotal', rs(bill.subtotal))
  if (Number(bill.discount) > 0) addRow('Discount', `-${rs(bill.discount)}`)
  if (hasTaxSplit) {
    const halfRate = (Number(bill.tax) / 2).toFixed(Number(bill.tax) % 2 === 0 ? 0 : 1)
    const halfAmt = Number(bill.taxAmount) / 2
    addRow(`CGST (${halfRate}%)`, rs(halfAmt))
    addRow(`SGST (${halfRate}%)`, rs(halfAmt))
  } else if (Number(bill.taxAmount) > 0) {
    addRow(`GST (${bill.tax}%)`, rs(bill.taxAmount))
  }

  doc.setFontSize(isA4 ? 11 : paperSize === '58mm' ? 8 : 9.5)
  addRow('GRAND TOTAL', rs(bill.total), true)
  doc.setFontSize(isA4 ? 9.5 : paperSize === '58mm' ? 6.5 : 7.5)

  if (Number(bill.balanceDue) > 0) {
    addRow('Paid / Advance', rs(bill.advancePaid))
    addRow('BALANCE DUE', rs(bill.balanceDue), true)
  }

  if (qrDataUrl) {
    y += 2
    doc.line(margin, y, widthMm - margin, y)
    y += isA4 ? 5 : 3.8
    const payable = Number(bill.balanceDue) > 0 ? bill.balanceDue : bill.total
    doc.setFont('helvetica', 'bold')
    doc.text(`Scan & Pay UPI (${rs(payable)})`, centerX, y, { align: 'center' })
    y += 2
    const qrSize = isA4 ? 30 : 22
    try {
      doc.addImage(qrDataUrl, 'PNG', centerX - qrSize / 2, y, qrSize, qrSize)
      y += qrSize + 3.5
    } catch {
      y += 4
    }
    doc.setFont('helvetica', 'normal')
    if (shop?.upiId) {
      doc.text(shop.upiId, centerX, y, { align: 'center' })
      y += isA4 ? 5 : 3.5
    }
  }

  y += 1.5
  doc.line(margin, y, widthMm - margin, y)
  y += isA4 ? 5 : 3.5
  doc.setFont('helvetica', 'bold')
  doc.text(shop?.receiptFooter || 'Thank you for your business!', centerX, y, { align: 'center' })
  y += isA4 ? 4.5 : 3.2
  doc.setFont('helvetica', 'normal')
  doc.text('Powered by QuickSlip POS', centerX, y, { align: 'center' })

  return doc.output('datauristring')
}
