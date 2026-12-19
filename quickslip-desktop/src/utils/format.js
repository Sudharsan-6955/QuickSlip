export const formatINR = (amount) => {
  const num = Number(amount || 0)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num)
}

export const getTodayDate = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const getCurrentTime = () =>
  new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })

export const buildUpiUri = ({ upiId, shopName, amount, billCode }) => {
  if (!upiId || !upiId.trim()) return ''
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: (shopName || 'QuickSlip Shop').trim(),
    am: Number(amount || 0).toFixed(2),
    cu: 'INR',
    tn: `Bill ${billCode || ''}`.trim(),
  })
  return `upi://pay?${params.toString()}`
}

export const buildWhatsAppShareUrl = ({ shop, bill }) => {
  const lines = [
    `*${shop?.shopName || 'QuickSlip Store'}*`,
    shop?.phone ? `Ph: ${shop.phone}` : '',
    `Bill: *#${bill.billCode || bill.billNumber}* | ${bill.billDate} ${bill.billTime}`,
    bill.customerName ? `Customer: ${bill.customerName}` : '',
    '------------------------',
    ...(bill.items || []).map(
      (item, idx) =>
        `${idx + 1}. ${item.name} x ${item.quantity} = Rs.${Number(item.amount || 0).toFixed(2)}`
    ),
    '------------------------',
    `Subtotal: Rs.${Number(bill.subtotal || 0).toFixed(2)}`,
    Number(bill.discount) > 0 ? `Discount: -Rs.${Number(bill.discount).toFixed(2)}` : '',
    Number(bill.taxAmount) > 0 ? `GST (${bill.tax}%): Rs.${Number(bill.taxAmount).toFixed(2)}` : '',
    `*Total: Rs.${Number(bill.total || 0).toFixed(2)}*`,
    Number(bill.advancePaid) > 0 ? `Paid: Rs.${Number(bill.advancePaid).toFixed(2)}` : '',
    Number(bill.balanceDue) > 0 ? `*Balance Due: Rs.${Number(bill.balanceDue).toFixed(2)}*` : '',
    `Payment: ${String(bill.paymentMethod || 'cash').toUpperCase()}`,
    '',
    shop?.receiptFooter || 'Thank you for shopping with us! Powered by QuickSlip',
  ].filter(Boolean)

  const text = encodeURIComponent(lines.join('\n'))
  const digits = String(bill.customerPhone || '').replace(/\D/g, '')
  const phoneWithCode =
    digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : ''

  return phoneWithCode
    ? `https://wa.me/${phoneWithCode}?text=${text}`
    : `https://wa.me/?text=${text}`
}

export const exportRowsToCsv = (filename, headers, rows) => {
  const escapeCell = (val) => {
    const str = String(val ?? '')
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\r\n')

  // UTF-8 BOM ensures Excel opens ₹ symbol and Tamil/Unicode text cleanly
  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export const compressImageToDataUrl = (file, maxSize = 240) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read image'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file'))
      img.onload = () => {
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/webp', 0.82))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
