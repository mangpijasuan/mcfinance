import { afterEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/lib/prisma'
import { GET } from '@/app/api/health/route'

describe('health endpoint', () => {
  afterEach(() => vi.restoreAllMocks())

  it('reports ready only after a successful database query', async () => {
    const response = await GET()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('reports unavailable without exposing database errors', async () => {
    vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('sensitive database detail'))
    const response = await GET()
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ ok: false })
    expect(response.headers.get('cache-control')).toBe('no-store')
  })
})
