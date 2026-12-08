import { AppLayout } from '@/components/layout/AppLayout'

export default function MarketLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppLayout>{children}</AppLayout>
}