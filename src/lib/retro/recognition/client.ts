import { RecognitionResult } from './types';

export async function recognizeImage(file: File): Promise<RecognitionResult[]> {
  const formData = new FormData()
  formData.append('file', file)

  const res = await fetch('/api/retro/scan', {
    method: 'POST',
    body: formData,
  })

  if (!res.ok) {
    const error = await res.json()
    throw new Error(error.error || 'Error en reconocimiento')
  }

  return res.json()
}