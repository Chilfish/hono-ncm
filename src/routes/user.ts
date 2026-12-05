import type { AppEnv } from '../types'
import { createRoute, OpenAPIHono } from '@hono/zod-openapi'
import { setCookie } from 'hono/cookie'
import { readConfig } from '../config'
import { readCookie } from '../lib/cookie'
import { buildAnonymousUsername } from '../lib/crypto'
import { createRequest } from '../lib/request'
import { validationHook } from '../middleware/validate'
import { errorResponse } from '../schemas/common'
import {
  AnonTokenResponseSchema,
  UserRecordQuerySchema,
  UserRecordResponseSchema,
} from '../schemas/user'

const anonTokenRoute = createRoute({
  method: 'get',
  path: '/anon-token',
  tags: ['user'],
  summary: '注册匿名账号',
  description: '向上游注册一个匿名账号，把返回的 Cookie 通过 `Set-Cookie` 透传给客户端，有效期 30 天。',
  responses: {
    200: {
      content: {
        'application/json': { schema: AnonTokenResponseSchema },
      },
      description: '注册成功，同时下发 Cookie',
    },
    502: errorResponse('上游请求失败'),
  },
})

const recordRoute = createRoute({
  method: 'get',
  path: '/record',
  tags: ['user'],
  summary: '获取播放记录',
  request: { query: UserRecordQuerySchema },
  responses: {
    200: {
      content: {
        'application/json': { schema: UserRecordResponseSchema },
      },
      description: '上游 `weapi/v1/play/record` 的结果',
    },
    400: errorResponse('参数校验失败'),
    502: errorResponse('上游请求失败'),
  },
})

/**
 * 用户相关接口。
 * 路由定义与 handler 分开：前者用于生成 OpenAPI，后者只关心业务。
 */
export const userRoutes = new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
  .openapi(anonTokenRoute, async (c) => {
    const config = readConfig(c.env)
    const result = await createRequest<{
      code: number
      userId?: number
      createTime?: number
      cookies?: Record<string, string>
    }>(
      'https://music.163.com/api/register/anonimous',
      {
        method: 'POST',
        crypto: 'weapi',
        body: {
          username: buildAnonymousUsername(),
        },
      },
      config,
    )

    for (const [key, value] of Object.entries(result.data.cookies ?? {}))
      setCookie(c, key, value, { maxAge: 60 * 60 * 24 * 30, path: '/' })

    // 原样透传上游字段，只补齐 `cookies`，避免调用方依赖的字段被裁掉。
    return c.json(
      {
        status: result.status,
        data: { ...result.data, cookies: result.data.cookies ?? {} },
      },
      200,
    )
  })
  .openapi(recordRoute, async (c) => {
    const config = readConfig(c.env)
    const { uid, type } = c.req.valid('query')
    const result = await createRequest<{ code: number }>(
      'https://music.163.com/weapi/v1/play/record',
      {
        method: 'POST',
        crypto: 'weapi',
        cookie: readCookie(c.req.header('cookie'), config),
        body: {
          uid,
          type: Number(type),
        },
      },
      config,
    )

    return c.json({ status: result.status, data: result.data }, 200)
  })
