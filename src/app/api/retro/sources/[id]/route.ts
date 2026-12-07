import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { SyncStatus } from '@prisma/client'

// GET /api/retro/sources/[id] - Get single source with sync logs
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const source = await prisma.priceSource.findUnique({
      where: { id },
      include: {
        syncLogs: { orderBy: { startedAt: 'desc' }, take: 10 },
        _count: { select: { entries: true, syncLogs: true } },
      },
    })

    if (!source) {
      return NextResponse.json({ error: 'Fuente no encontrada' }, { status: 404 })
    }

    return NextResponse.json(source)
  } catch (error) {
    console.error('Error fetching price source:', error)
    return NextResponse.json({ error: 'Error al obtener fuente' }, { status: 500 })
  }
}

// POST /api/retro/sources/[id]/sync - Trigger sync for source
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json().catch(() => ({}))
    const { force = false } = body

    const source = await prisma.priceSource.findUnique({ where: { id } })
    if (!source) {
      return NextResponse.json({ error: 'Fuente no encontrada' }, { status: 404 })
    }

    if (!source.isActive && !force) {
      return NextResponse.json({ error: 'Fuente inactiva' }, { status: 400 })
    }

    // Check for running sync
    const runningSync = await prisma.priceSyncLog.findFirst({
      where: { sourceId: id, status: 'RUNNING' },
    })
    if (runningSync && !force) {
      return NextResponse.json({ error: 'Ya hay una sincronización en curso' }, { status: 400 })
    }

    // Create sync log
    const syncLog = await prisma.priceSyncLog.create({
      data: {
        sourceId: id,
        status: 'RUNNING',
      },
    })

    // TODO: Implement actual sync logic per source type
    // For now, just mark as completed
    await prisma.priceSyncLog.update({
      where: { id: syncLog.id },
      data: {
        status: 'COMPLETED',
        finishedAt: new Date(),
        itemsProcessed: 0,
        itemsCreated: 0,
        itemsUpdated: 0,
        itemsSkipped: 0,
        itemsErrors: 0,
      },
    })

    await prisma.priceSource.update({
      where: { id },
      data: { lastSyncAt: new Date() },
    })

    return NextResponse.json({ syncLog, message: 'Sincronización completada (simulada)' })
  } catch (error) {
    console.error('Error syncing price source:', error)
    return NextResponse.json({ error: 'Error al sincronizar fuente' }, { status: 500 })
  }
}