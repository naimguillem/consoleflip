import { NextRequest, NextResponse } from 'next/server'
import { getImageRecognizer } from '@/lib/retro/recognition/ocr'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'No se proporcionó archivo' }, { status: 400 })
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'El archivo debe ser una imagen' }, { status: 400 })
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'La imagen no debe superar 10MB' }, { status: 400 })
    }

    const recognizer = getImageRecognizer()
    const results = await recognizer.recognize(file)

    return NextResponse.json(results)
  } catch (error) {
    console.error('[SCAN] Error:', error)
    return NextResponse.json({ error: 'Error procesando imagen' }, { status: 500 })
  }
}