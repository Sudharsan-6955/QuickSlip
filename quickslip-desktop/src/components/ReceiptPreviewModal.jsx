import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  MessageCircle,
  Printer,
  X,
} from 'lucide-react'
import { openBillsFolder, openExternalUrl, saveAndCopyBillPdf } from '../api/desktopApi'
import { buildUpiUri, buildWhatsAppShareUrl, formatINR } from '../utils/format'
import { buildReceiptPdfDataUri } from '../utils/pdfReceipt'

export default function ReceiptPreviewModal({ bill, shop, prefs, onClose }) {
  const [paperSize, setPaperSize] = useState(shop?.defaultPaperSize || '80mm')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [pdfWorking, setPdfWorking] = useState(false)
  const [clipNotice, setClipNotice] = useState(null) // { path, waUrl }
  const [clipError, setClipError] = useState('')

  const payableAmount = Number(bill?.balanceDue) > 0 ? bill.balanceDue : bill?.total

  useEffect(() => {
    let active = true
    const upiUri = buildUpiUri({
      upiId: shop?.upiId,
      shopName: shop?.shopName,
      amount: payableAmount,
      billCode: bill?.billCode || bill?.billNumber,
    })
    if (!upiUri) {
      setQrDataUrl('')
      return
    }
    QRCode.toDataURL(upiUri, { width: 150, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => {
        if (active) setQrDataUrl('')
      })
    return () => {
      active = false
    }
  }, [shop?.upiId, shop?.shopName, payableAmount, bill?.billCode, bill?.billNumber])

  if (!bill) return null

  const paperClass =
    paperSize === '58mm'
      ? 'paper-58 w-[260px] text-[11px]'
      : paperSize === 'a4'
      ? 'paper-a4 w-full max-w-[740px] text-sm'
      : 'paper-80 w-[330px] text-xs'

  const whatsAppTextHref = buildWhatsAppShareUrl({ shop, bill })
  const digits = String(bill.customerPhone || '').replace(/\D/g, '')
  const phoneWithCode =
    digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : ''
  const waChatUrl = phoneWithCode ? `https://wa.me/${phoneWithCode}` : 'https://wa.me/'

  const hasTaxSplit = Number(bill.taxAmount) > 0 && Number(bill.tax) > 0
  const halfRate = hasTaxSplit
    ? (Number(bill.tax) / 2).toFixed(Number(bill.tax) % 2 === 0 ? 0 : 1)
    : '0'
  const halfTaxAmt = hasTaxSplit ? Number(bill.taxAmount) / 2 : 0

  const handleWhatsAppPdf = async () => {
    setClipError('')
    setClipNotice(null)
    setPdfWorking(true)
    try {
      const pdfDataUri = buildReceiptPdfDataUri({ bill, shop, paperSize, qrDataUrl })
      const fileName = `${bill.billCode || `Bill-${bill.billNumber}`}.pdf`
      const savedPath = await saveAndCopyBillPdf(fileName, pdfDataUri)
      setClipNotice({ path: savedPath, waUrl: waChatUrl })

      if (prefs?.autoOpenWhatsapp) {
        await openExternalUrl(waChatUrl)
      }
    } catch (err) {
      setClipError(typeof err === 'string' ? err : err.message || 'Could not generate PDF')
    } finally {
      setPdfWorking(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs">
      <div className="qs-animate-modal flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E9DFD3] bg-white shadow-2xl">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9DFD3] bg-[#FBF5EA] px-4 py-3 text-[#141413]">
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-bold text-[#141413]">
              Receipt #{bill.billCode || bill.billNumber}
            </span>
            <div className="flex rounded-lg border border-[#E5D7C6] bg-white p-0.5 text-xs">
              {['80mm', '58mm', 'a4'].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setPaperSize(size)}
                  className={`rounded-md px-2.5 py-1 font-bold uppercase transition ${
                    paperSize === size
                      ? 'bg-[#EA580C] text-white shadow-xs'
                      : 'text-stone-600 hover:text-[#141413]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pdfWorking}
              onClick={handleWhatsAppPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <FileText className="h-4 w-4" />
              {pdfWorking ? 'Preparing PDF...' : 'WhatsApp PDF'}
            </button>
            <button
              type="button"
              onClick={() => openExternalUrl(whatsAppTextHref)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Text
            </button>
            <button
              type="button"
              onClick={() => openBillsFolder()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D7C6] bg-white px-3 py-1.5 text-xs font-bold text-[#9A6B2F] transition hover:bg-amber-50"
              title="Open QuickSlip-Bills PDF Folder"
            >
              <FolderOpen className="h-4 w-4" />
              Bills Folder
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-stone-800"
            >
              <Printer className="h-4 w-4" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#141413] transition hover:bg-rose-50 hover:text-rose-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
              Close
            </button>
          </div>
        </div>

        {/* Clipboard / WhatsApp Note Banner */}
        {clipNotice && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <div className="font-extrabold">
                  PDF Bill copied to Clipboard! Open customer&apos;s WhatsApp chat &amp; press{' '}
                  <kbd className="rounded border border-emerald-300 bg-white px-1.5 py-0.5 font-mono text-[10px] text-emerald-900">
                    Ctrl + V
                  </kbd>{' '}
                  to send.
                </div>
                <div className="font-mono text-[10px] text-emerald-700">
                  Saved: {clipNotice.path}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openBillsFolder()}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Folder
              </button>
              <button
                type="button"
                onClick={() => openExternalUrl(clipNotice.waUrl)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
              >
                Open WhatsApp Chat
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {clipError && (
          <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700">
            {clipError}
          </div>
        )}

        {/* Receipt Canvas */}
        <div className="flex-1 overflow-y-auto bg-[#FAF7F2] p-6">
          <div
            id="quickslip-print-area"
            className={`mx-auto rounded-lg border border-stone-200 bg-white p-5 font-mono text-slate-900 shadow-xs ${paperClass}`}
          >
            <div className="border-b border-dashed border-slate-400 pb-3 text-center">
              {shop?.logo && (
                <img
                  src={shop.logo}
                  alt={shop.shopName}
                  className="mx-auto mb-2 h-12 w-12 rounded object-contain"
                />
              )}
              <h2 className="text-base font-extrabold uppercase tracking-wide">
                {shop?.shopName || 'QuickSlip Store'}
              </h2>
              {shop?.tagline && <p className="text-[10px] text-slate-600">{shop.tagline}</p>}
              {shop?.address && <p className="mt-1 whitespace-pre-line">{shop.address}</p>}
              <p className="mt-0.5">
                Ph: {shop?.phone}
                {shop?.phone2 ? ` / ${shop.phone2}` : ''}
              </p>
              {shop?.gstNumber && <p className="font-semibold">GSTIN: {shop.gstNumber}</p>}
            </div>

            <div className="my-2.5 flex flex-wrap justify-between gap-1 border-b border-dashed border-slate-400 pb-2">
              <div>
                <div>
                  <span className="font-bold">Bill:</span> #{bill.billCode || bill.billNumber}
                </div>
                {bill.customerName && (
                  <div>
                    <span className="font-bold">Cust:</span> {bill.customerName}
                  </div>
                )}
                {bill.customerPhone && (
                  <div>
                    <span className="font-bold">Mob:</span> {bill.customerPhone}
                  </div>
                )}
              </div>
              <div className="text-right">
                <div>{bill.billDate}</div>
                <div>{bill.billTime}</div>
                <div className="font-bold uppercase">{bill.paymentMethod}</div>
              </div>
            </div>

            <table className="w-full border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-slate-400 text-left">
                  <th className="py-1 pr-2">Item</th>
                  <th className="w-10 px-1.5 py-1 text-right">Qty</th>
                  <th className="w-16 px-1.5 py-1 text-right">Rate</th>
                  <th className="w-20 py-1 pl-1.5 text-right">Amt</th>
                </tr>
              </thead>
              <tbody>
                {(bill.items || []).map((item, idx) => (
                  <tr key={idx} className="border-b border-dotted border-slate-200">
                    <td className="py-1 pr-2">{item.name}</td>
                    <td className="whitespace-nowrap px-1.5 py-1 text-right">{item.quantity}</td>
                    <td className="whitespace-nowrap px-1.5 py-1 text-right">
                      {Number(item.price).toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap py-1 pl-1.5 text-right font-semibold">
                      {Number(item.amount).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-2.5 space-y-1 border-t border-dashed border-slate-400 pt-2 tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatINR(bill.subtotal)}</span>
              </div>
              {Number(bill.discount) > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-{formatINR(bill.discount)}</span>
                </div>
              )}
              {hasTaxSplit ? (
                <>
                  <div className="flex justify-between">
                    <span>CGST ({halfRate}%)</span>
                    <span>{formatINR(halfTaxAmt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SGST ({halfRate}%)</span>
                    <span>{formatINR(halfTaxAmt)}</span>
                  </div>
                </>
              ) : (
                Number(bill.taxAmount) > 0 && (
                  <div className="flex justify-between">
                    <span>GST ({bill.tax}%)</span>
                    <span>{formatINR(bill.taxAmount)}</span>
                  </div>
                )
              )}
              <div className="flex justify-between border-t border-slate-900 pt-1 text-sm font-extrabold">
                <span>GRAND TOTAL</span>
                <span>{formatINR(bill.total)}</span>
              </div>
              {Number(bill.balanceDue) > 0 && (
                <>
                  <div className="flex justify-between">
                    <span>Paid / Advance</span>
                    <span>{formatINR(bill.advancePaid)}</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span>BALANCE DUE</span>
                    <span>{formatINR(bill.balanceDue)}</span>
                  </div>
                </>
              )}
            </div>

            {qrDataUrl && (
              <div className="mt-3 border-t border-dashed border-slate-400 pt-3 text-center">
                <p className="mb-1 text-[10px] font-bold uppercase">
                  Scan &amp; Pay via UPI ({formatINR(payableAmount)})
                </p>
                <img src={qrDataUrl} alt="UPI QR" className="mx-auto h-28 w-28" />
                <p className="mt-0.5 text-[10px] text-slate-600">{shop?.upiId}</p>
              </div>
            )}

            <div className="mt-3 border-t border-dashed border-slate-400 pt-2 text-center text-[10px]">
              <p className="font-semibold">
                {shop?.receiptFooter || 'Thank you for your business!'}
              </p>
              <p className="mt-0.5 text-slate-500">Powered by QuickSlip POS</p>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
