import { AppLayout } from '@/components/layout/AppLayout'

export default function ScanLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppLayout>{children}</AppLayout>
}