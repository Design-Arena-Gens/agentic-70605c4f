import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Smart Money Concepts - مؤشر التداول الذكي',
  description: 'مؤشر Smart Money Concepts للتداول - CHoCH, BOS, Order Blocks',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  )
}
