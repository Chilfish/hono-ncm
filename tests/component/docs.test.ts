import { app } from '../../src/app'
import { llmsTxt } from '../../src/openapi/llms'

describe('gET /openapi.json', () => {
  it('returns a valid OpenAPI 3.1 document', async () => {
    const res = await app.request('/openapi.json')

    expect(res.status).toBe(200)
    const doc = await res.json() as {
      openapi: string
      info: { title: string }
      paths: Record<string, Record<string, { summary?: string }>>
    }
    expect(doc.openapi).toBe('3.1.0')
    expect(doc.info.title).toBe('hono-ncm API')
  })

  it('registers every route under its mounted prefix', async () => {
    const doc = await (await app.request('/openapi.json')).json() as {
      paths: Record<string, Record<string, unknown>>
    }

    expect(Object.keys(doc.paths).sort()).toEqual([
      '/playlist/detail',
      '/playlist/track/all',
      '/song/detail',
      '/song/lyric',
      '/user/anon-token',
      '/user/playlist',
      '/user/record',
      '/user/record/trends',
    ])
    expect(Object.keys(doc.paths['/user/record'])).toEqual(['get'])
  })

  it('documents query parameters with types and examples', async () => {
    const doc = await (await app.request('/openapi.json')).json() as {
      paths: Record<string, {
        get: {
          parameters?: {
            name: string
            required?: boolean
            schema?: { type?: string, example?: unknown }
          }[]
        }
      }>
    }

    const parameters = doc.paths['/playlist/track/all'].get.parameters ?? []
    const byName = Object.fromEntries(parameters.map(item => [item.name, item]))

    expect(byName.id.required).toBe(true)
    expect(byName.id.schema?.type).toBe('string')
    expect(byName.limit.schema?.example).toBe(2)
    expect(byName.limit.required).toBe(false)
    expect(byName.offset.schema?.example).toBe(0)
  })

  it('declares reusable schemas and error responses', async () => {
    const doc = await (await app.request('/openapi.json')).json() as {
      components: { schemas: Record<string, unknown> }
      paths: Record<string, { get: { responses: Record<string, unknown> } }>
    }

    expect(Object.keys(doc.components.schemas)).toEqual(
      expect.arrayContaining(['ErrorResponse', 'Song', 'PlaylistTrackAllResponse']),
    )
    expect(Object.keys(doc.paths['/user/record'].get.responses)).toEqual(
      expect.arrayContaining(['200', '400', '502']),
    )
  })
})

describe('gET /doc', () => {
  it('serves the Swagger UI page', async () => {
    const res = await app.request('/doc')

    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('text/html')
    expect(await res.text()).toContain('swagger')
  })
})

describe('gET /llms.txt', () => {
  it('serves markdown with the llms.txt structure', async () => {
    const res = await app.request('/llms.txt')

    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('text/markdown')

    const body = await res.text()
    expect(body).toBe(llmsTxt)
    expect(body.startsWith('# hono-ncm\n')).toBe(true)
    expect(body).toContain('\n> ')
    expect(body).toContain('Base URL: /')
  })

  it('links only to registered routes', async () => {
    const res = await app.request('/llms.txt')
    const body = await res.text()
    const localLinks = [
      ...body.matchAll(/\]\((\/[^)]*)\)/g),
    ]
      .map(match => match[1].split('?')[0])
      .filter(link => link !== '/openapi.json' && link !== '/doc')

    const registered = [
      '/api',
      '/playlist/detail',
      '/playlist/track/all',
      '/song/detail',
      '/song/lyric',
      '/user/anon-token',
      '/user/playlist',
      '/user/record',
      '/user/record/trends',
    ]

    expect(localLinks.length).toBeGreaterThan(0)
    for (const link of localLinks)
      expect(registered, `${link} is not a registered route`).toContain(link)
  })
})
