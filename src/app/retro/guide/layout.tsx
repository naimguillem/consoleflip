import { AppLayout } from '@/components/layout/AppLayout'

export default function RetroGuideLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppLayout>{children}</AppLayout>
}