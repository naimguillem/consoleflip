import { AppLayout } from '@/components/layout/AppLayout'

export default function CalculatorLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppLayout>{children}</AppLayout>
}