import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowLeftRight, RotateCcw, Wrench } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import {
  fetchAssetDetail,
  fetchAssetDirectory,
  fetchAssetHistory,
  runAssetCommand,
} from '../shared/api/assetsApi.js'
import { assetKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import {
  getRoleBasePath,
  hasAnyCapability,
  normalizeRole,
} from '../shared/config/navigation.js'
import { AssetStatusBadge, ConditionBadge } from '../shared/components/ItsmBadges.jsx'
import Modal from '../shared/components/Modal.jsx'

const CONDITION_OPTIONS = ['GOOD', 'FAIR', 'DAMAGED', 'UNSERVICEABLE']

export default function AssetDetailsPage() {
  const { assetTag: assetId } = useParams()
  const { user, identity } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const [isReturnOpen, setIsReturnOpen] = useState(false)
  const [returnCondition, setReturnCondition] = useState('GOOD')
  const [returnNotes, setReturnNotes] = useState('')
  const [returnError, setReturnError] = useState('')

  const detailQuery = useQuery({
    queryKey: assetKeys.detail(assetId),
    queryFn: ({ signal }) => fetchAssetDetail(assetId, { signal }),
    enabled: Boolean(assetId),
  })

  const asset = detailQuery.data
  const canManage =
    asset?.viewer === 'MANAGER' &&
    hasAnyCapability(identity?.permissions, ['asset_manage'], asset?.departmentId)

  const custodyQuery = useQuery({
    queryKey: ['assets', assetId, 'custody'],
    queryFn: ({ signal }) => fetchAssetHistory(assetId, 'custody', { page: 1, limit: 50 }, { signal }),
    enabled: Boolean(assetId && asset?.viewer === 'MANAGER'),
  })

  const eventsQuery = useQuery({
    queryKey: ['assets', assetId, 'events'],
    queryFn: ({ signal }) => fetchAssetHistory(assetId, 'events', { page: 1, limit: 50 }, { signal }),
    enabled: Boolean(assetId && asset?.viewer === 'MANAGER'),
  })

  const ticketsQuery = useQuery({
    queryKey: ['assets', assetId, 'tickets'],
    queryFn: ({ signal }) => fetchAssetHistory(assetId, 'tickets', { page: 1, limit: 50 }, { signal }),
    enabled: Boolean(assetId && asset),
  })

  const directoryQuery = useQuery({
    queryKey: ['assets', 'directory'],
    queryFn: ({ signal }) => fetchAssetDirectory({ signal }),
    enabled: Boolean(asset?.viewer === 'MANAGER'),
  })

  const usersMap = new Map(
    (directoryQuery.data?.users ?? []).map((u) => [u.id, u]),
  )
  const deptMap = new Map(
    (directoryQuery.data?.departments ?? []).map((d) => [d.id, d]),
  )

  const conditionMutation = useMutation({
    mutationFn: (nextCondition) =>
      runAssetCommand(asset.id, 'patch', {
        expectedVersion: asset.version,
        condition: nextCondition,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(assetKeys.detail(assetId), updated)
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['assets', assetId, 'events'] })
      showToast(`Condition updated to ${updated.condition}.`)
    },
    onError: (err) => {
      showToast(err?.message || 'Unable to update asset condition.', { tone: 'danger' })
    },
  })

  const returnMutation = useMutation({
    mutationFn: (payload) => runAssetCommand(asset.id, 'return', payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(assetKeys.detail(assetId), updated)
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['assets', assetId, 'custody'] })
      queryClient.invalidateQueries({ queryKey: ['assets', assetId, 'events'] })
      showToast(`${updated.assetTag} returned to available stock.`)
      setReturnNotes('')
      setReturnError('')
      setIsReturnOpen(false)
    },
    onError: (err) => {
      setReturnError(err?.message || 'Unable to return asset.')
    },
  })

  function handleReturnSubmit(e) {
    e.preventDefault()
    setReturnError('')
    returnMutation.mutate({
      expectedVersion: asset.version,
      condition: returnCondition,
      ...(returnNotes.trim() ? { notes: returnNotes.trim() } : {}),
    })
  }

  if (detailQuery.isLoading) {
    return (
      <div className="p-8 text-center text-xs text-zinc-500">
        Loading asset record…
      </div>
    )
  }

  if (detailQuery.error || !asset) {
    return (
      <div className="space-y-3">
        <Link
          to={`${basePath}/assets`}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-900 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to inventory
        </Link>
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {detailQuery.error?.message || 'Asset not found or outside your permitted scope.'}
        </div>
      </div>
    )
  }

  const custodyRecords = custodyQuery.data?.custody ?? []
  const eventRecords = eventsQuery.data?.events ?? []
  const linkedTickets = ticketsQuery.data?.tickets ?? []
  const currentCustody = asset.currentCustody
  const currentCustodian = currentCustody
    ? usersMap.get(currentCustody.custodianId)
    : null
  const owningDept = deptMap.get(asset.departmentId)
  const displayTitle =
    [asset.manufacturer, asset.model].filter(Boolean).join(' ') || asset.category

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link
            to={`${basePath}/assets`}
            title="Back to inventory"
            className="p-1.5 bg-white border border-zinc-200 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-50 no-underline"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-zinc-900 font-mono tabular-nums bg-zinc-50 border border-zinc-200 px-2 py-0.5 rounded-md">
                {asset.assetTag}
              </span>
              <AssetStatusBadge status={asset.status} />
              <ConditionBadge condition={asset.condition} />
            </div>
            <h1 className="text-base sm: font-semibold text-zinc-950 mt-1 tracking-tight">
              {displayTitle}
            </h1>
          </div>
        </div>

        {canManage ? (
          <div className="flex items-center gap-2 flex-wrap">
            {asset.status === 'ASSIGNED' ? (
              <button
                type="button"
                onClick={() => {
                  setReturnCondition(asset.condition)
                  setReturnNotes('')
                  setReturnError('')
                  setIsReturnOpen(true)
                }}
                className="px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Return to Stock
              </button>
            ) : null}
            <Link
              to={`${basePath}/asset-transfers`}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50 no-underline inline-flex items-center gap-1.5"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-zinc-500" />
              Transfer Custody
            </Link>
            <Link
              to={`${basePath}/maintenance`}
              className="px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg no-underline inline-flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5" />
              Maintenance Queue
            </Link>
          </div>
        ) : null}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-4">
          {/* Hardware Specifications Card */}
          <div className="bg-white border border-zinc-200 rounded-xl p-4 sm:p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3 text-sm tracking-tight">
              Hardware &amp; Warranty Specifications
            </h2>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <dt className="text-zinc-500">Asset Tag</dt>
                <dd className="font-semibold text-zinc-950 font-mono tabular-nums mt-0.5">
                  {asset.assetTag}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Category</dt>
                <dd className="font-mono text-zinc-700 mt-0.5">{asset.category}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Serial Number</dt>
                <dd className="font-mono text-zinc-950 mt-0.5">
                  {asset.serialNumber || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Owning Department</dt>
                <dd className="font-medium text-zinc-950 mt-0.5">
                  {owningDept ? `${owningDept.name} (${owningDept.code})` : asset.departmentId}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Purchase Date</dt>
                <dd className="font-medium text-zinc-950 font-mono tabular-nums mt-0.5">
                  {asset.purchaseDate
                    ? new Date(asset.purchaseDate).toLocaleDateString()
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Warranty Expiration</dt>
                <dd className="font-medium text-emerald-700 font-mono tabular-nums mt-0.5">
                  {asset.warrantyEndDate
                    ? new Date(asset.warrantyEndDate).toLocaleDateString()
                    : '—'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Linked Service Tickets */}
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-200">
              <h2 className="text-sm font-semibold text-zinc-950 tracking-tight">
                Linked Service &amp; Repair Tickets ({linkedTickets.length})
              </h2>
            </div>
            {linkedTickets.length === 0 ? (
              <div className="p-6 text-xs text-zinc-500 text-center font-mono">
                No tickets linked to {asset.assetTag}.
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 text-xs">
                {linkedTickets.map((t) => (
                  <div key={t.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <Link
                        to={`${basePath}/tickets/${t.id}`}
                        className="font-semibold text-zinc-900 hover:underline font-mono"
                      >
                        {t.reference || t.id}
                      </Link>
                      <span className="text-zinc-950 ml-2">{t.title}</span>
                    </div>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-zinc-100 text-zinc-950">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Custody Assignment History */}
          {asset.viewer === 'MANAGER' ? (
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-200">
                <h2 className="text-sm font-semibold text-zinc-950 tracking-tight">
                  Custody &amp; Assignment History ({custodyRecords.length})
                </h2>
              </div>
              {custodyRecords.length === 0 ? (
                <div className="p-6 text-xs text-zinc-500 text-center font-mono">
                  No custody assignments recorded for {asset.assetTag}.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 text-xs">
                  {custodyRecords.map((c) => {
                    const holder = usersMap.get(c.custodianId)
                    return (
                      <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-zinc-950">
                            {holder ? `${holder.displayName} (${holder.email})` : c.custodianId}
                          </div>
                          <div className="text-zinc-500 mt-0.5">
                            {c.department?.name || 'Department'}
                            {c.location?.name ? ` • ${c.location.name}` : ''}
                            {c.returnNotes ? ` — ${c.returnNotes}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11px] font-medium text-zinc-950">
                            {c.returnedAt
                              ? `Returned (${c.returnCondition || 'OK'})`
                              : 'Active Custodian'}
                          </div>
                          <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                            {new Date(c.assignedAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* Lifecycle Audit Events */}
          {asset.viewer === 'MANAGER' ? (
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-200">
                <h2 className="text-sm font-semibold text-zinc-950 tracking-tight">
                  Lifecycle &amp; Maintenance Events ({eventRecords.length})
                </h2>
              </div>
              {eventRecords.length === 0 ? (
                <div className="p-6 text-xs text-zinc-500 text-center">
                  No lifecycle events recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-zinc-100 text-xs">
                  {eventRecords.map((ev) => (
                    <div key={ev.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <span className="font-semibold text-zinc-950">{ev.type}</span>
                        {ev.data?.reason ? (
                          <span className="text-zinc-500 ml-2">— {ev.data.reason}</span>
                        ) : null}
                      </div>
                      <span className="text-[11px] text-zinc-400 font-mono tabular-nums shrink-0">
                        {new Date(ev.occurredAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Right Lifecycle Controls Card */}
        <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-4 text-xs">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 pb-2 border-b border-zinc-200 text-sm tracking-tight">
            Lifecycle &amp; Custody Controls
          </h2>

          <div>
            <div className="text-zinc-500 font-medium mb-1">Lifecycle Status</div>
            <div className="flex items-center justify-between">
              <AssetStatusBadge status={asset.status} />
              <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
                v{asset.version}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-zinc-500 font-medium mb-1">
              Physical Condition
            </label>
            <select
              disabled={!canManage || asset.status === 'RETIRED' || conditionMutation.isPending}
              value={asset.condition}
              onChange={(e) => conditionMutation.mutate(e.target.value)}
              className="w-full h-8 px-2.5 bg-zinc-50 border border-zinc-200 rounded-lg font-medium text-zinc-950 disabled:opacity-60"
            >
              {CONDITION_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-3 border-t border-zinc-200">
            <div className="text-zinc-500 font-medium mb-1">Current Custodian</div>
            {currentCustody ? (
              <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200">
                <div className="font-semibold text-zinc-950">
                  {currentCustodian?.displayName || currentCustody.custodianId}
                </div>
                {currentCustodian?.email ? (
                  <div className="text-[11px] text-zinc-500">{currentCustodian.email}</div>
                ) : null}
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  {currentCustody.location?.name || currentCustody.department?.name || ''}
                </div>
              </div>
            ) : asset.myAssignment ? (
              <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200">
                <div className="font-semibold text-zinc-950">Assigned to you</div>
                <div className="text-[11px] text-zinc-500">
                  {asset.myAssignment.department?.name}
                </div>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-500 italic">
                Held in IT Stockroom
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Return Custody Modal */}
      <Modal
        isOpen={isReturnOpen}
        title={`Return Asset — ${asset.assetTag}`}
        onClose={() => setIsReturnOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsReturnOpen(false)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="return-asset-form"
              disabled={returnMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg disabled:opacity-60"
            >
              {returnMutation.isPending ? 'Returning…' : 'Confirm Return'}
            </button>
          </>
        }
      >
        <form id="return-asset-form" onSubmit={handleReturnSubmit} className="space-y-3.5">
          {returnError ? (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {returnError}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-semibold text-zinc-950 mb-1">
              Return Condition *
            </label>
            <select
              value={returnCondition}
              onChange={(e) => setReturnCondition(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
            >
              {CONDITION_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-950 mb-1">
              Return Inspection Notes
            </label>
            <textarea
              rows={3}
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              placeholder="Optional check-in inspection notes..."
              className="w-full p-2.5 text-xs bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}
