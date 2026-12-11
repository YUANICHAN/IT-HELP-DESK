import { httpClient } from './httpClient.js'

export async function fetchDashboard(query = {}, { signal } = {}) {
  const data = await httpClient.get('/dashboard', { query, signal })
  return data.dashboard
}