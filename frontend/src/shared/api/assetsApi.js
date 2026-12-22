import { httpClient } from './httpClient.js'
import { createIdempotencyManager, serializeJsonBody } from './idempotency.js'

const idempotency = createIdempotencyManager()

async function runAssetMutation({ scope, path, method = 'POST', body }) {
  const serializedBody = serializeJsonBody(body)
  const { key } = idempotency.begin(scope, serializedBody)
  try {
    const result = await httpClient.request(path, {
      method,
      serializedBody,
      idempotencyKey: key,
    })
    idempotency.finish(scope, 'definitive')
    return result
  } catch (error) {
    idempotency.finish(scope, error?.status ? 'definitive' : 'uncertain')
    throw error
  }
}

export async function fetchAssetDirectory({ signal } = {}) {
  return httpClient.get('/assets/directory', { signal })
}

export async function fetchAssets(query = {}, { signal } = {}) {
  return httpClient.get('/assets', { query, signal })
}

export async function fetchSelectableAssets(serviceItemId, { locationId, signal } = {}) {
  return httpClient.get('/assets/selectable', {
    query: {
      serviceItemId,
      ...(locationId ? { locationId } : {}),
    },
    signal,
  })
}

export async function fetchAssetDetail(assetId, { signal } = {}) {
  const data = await httpClient.get(`/assets/${encodeURIComponent(assetId)}`, { signal })
  return data.asset
}

export async function fetchAssetHistory(assetId, kind, query = {}, { signal } = {}) {
  return httpClient.get(`/assets/${encodeURIComponent(assetId)}/${kind}`, {
    query,
    signal,
  })
}

export async function fetchAssetSummary({ signal } = {}) {
  const data = await httpClient.get('/assets/summary', { signal })
  return data.summary
}


export async function createAsset(payload) {
  const data = await runAssetMutation({
    scope: 'assets:create',
    path: '/assets',
    method: 'POST',
    body: payload,
  })
  return data.asset
}

export async function runAssetCommand(assetId, action, payload) {
  const encodedId = encodeURIComponent(assetId)
  const isPatch = action === 'patch'
  const data = await runAssetMutation({
    scope: `assets:${assetId}:${action}`,
    path: isPatch ? `/assets/${encodedId}` : `/assets/${encodedId}/${action}`,
    method: isPatch ? 'PATCH' : 'POST',
    body: payload,
  })
  return data.asset
}