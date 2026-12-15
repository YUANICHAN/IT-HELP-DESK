import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Laptop, Wrench } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { fetchDashboard } from '../shared/api/dashboardApi.js'
import { dashboardKeys } from '../shared/api/queryKeys.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { AssetStatusBadge } from '../shared/components/ItsmBadges.jsx'

export default function AssignedAssetsPage() {
  const { user } = useAuth()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const { data: dashboard, isLoading, error } = useQuery({
    queryKey: dashboardKeys.detail({}),
    queryFn: ({ signal }) => fetchDashboard({}, { signal }),
  })

  const myAssets = dashboard?.sections?.personal?.assignedEquipment ?? []

  return (
    <div>
      <div className="mb-4">
        <h1 className="font-semibold text-zinc-950 tracking-tight text-base">
          My Assigned Hardware &amp; Assets
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          {isLoading
            ? 'Loading assigned equipment…'
            : `Company-owned equipment currently registered under your custody (${myAssets.length} items).`}
        </p>
      </div>

      {error ? (
        <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error.message || 'Unable to load assigned hardware.'}
        </div>
      ) : null}

      {isLoading ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center text-xs text-zinc-500">
          Loading assigned hardware…
        </div>
      ) : myAssets.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
          <Laptop className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
          <div className="text-sm font-medium text-zinc-950">No Assigned Assets</div>
          <p className="text-xs text-zinc-500 mt-1">
            You do not currently have any IT hardware assigned to your profile.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myAssets.map((asset) => (
            <div
              key={asset.assetId}
              className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-zinc-900 font-mono tabular-nums bg-zinc-50 border border-zinc-200 px-2 py-0.5 rounded-md">
                    {asset.assetTag}
                  </span>
                  <AssetStatusBadge status={asset.status} />
                </div>

                <h2 className="text-sm font-semibold text-zinc-950 tracking-tight">
                  {asset.model || asset.category}
                </h2>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs border-t border-zinc-200 pt-3">
                  <div>
                    <span className="text-zinc-500 block text-[11px]">Category</span>
                    <span className="font-medium text-zinc-950 font-mono">{asset.category}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[11px]">Assigned Date</span>
                    <span className="text-zinc-950 font-mono tabular-nums">
                      {asset.assignedAt
                        ? new Date(asset.assignedAt).toLocaleDateString()
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-zinc-200 flex items-center justify-end">
                <Link
                  to={`${basePath}/submit-request?assetId=${asset.assetId}&subject=${encodeURIComponent(`Hardware issue with ${asset.model || asset.category} (${asset.assetTag})`)}`}
                  className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50 no-underline inline-flex items-center gap-1.5"
                >
                  <Wrench className="w-3.5 h-3.5 text-zinc-500" />
                  Report Hardware Issue
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}