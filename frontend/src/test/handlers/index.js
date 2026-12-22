import { http, HttpResponse } from 'msw'
import { healthFixture } from '../fixtures/health.js'

export const handlers = [
  http.get('*/api/v1/notifications', () => HttpResponse.json({ data: { notifications: [], unreadTotal: 0, pagination: { page: 1, pages: 0, total: 0 } } })),
  http.get('*/api/v1/health', () => HttpResponse.json(healthFixture)),
]
