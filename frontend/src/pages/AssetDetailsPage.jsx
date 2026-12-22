import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowLeftRight, RotateCcw, UserPlus, Wrench } from 'lucide-react'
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
} from '../shared/config/navigation.js'
import { AssetStatusBadge, ConditionBadge } from '../shared/components/ItsmBadges.jsx'
import Modal from '../shared/components/Modal.jsx'
import UserAvatar from '../shared/components/UserAvatar.jsx'

const CONDITION_OPTIONS = ['GOOD', 'FAIR', 'DAMAGED', 'UNSERVICEABLE']

function resolveCustodian(custody, usersMap, custodian = custody?.custodian) {
  const custodianId = custody?.custodianId ??
    (typeof custodian === 'string' ? custodian : custodian?.id)
  const directoryUser = usersMap.get(custodianId)
  return {
    displayName: custody?.custodianName || custodian?.displayName || directoryUser?.displayName || custodianId || 'Unknown user',
    email: custody?.custodianEmail || custodian?.email || directoryUser?.email,
    avatarUrl: custody?.custodianAvatarUrl || custodian?.avatarUrl || custodian?.profilePictureUrl ||
      directoryUser?.avatarUrl || directoryUser?.profilePictureUrl,
  }
}

export default function AssetDetailsPage() {
  const { assetTag: assetId } = useParams()
  const { user, identity } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const location = useLocation()
  const basePath = getRoleBasePath(user?.role, location.pathname)

  const [isAssignOpen, setIsAssignOpen] = useState(false)
  const [assignCustodianId, setAssignCustodianId] = useState('')
  const [assignLocationId, setAssignLocationId] = useState('')
  const [assignError, setAssignError] = useState('')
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
  const canAssign = canManage && asset?.status === 'AVAILABLE' &&
    ['GOOD', 'FAIR'].includes(asset?.condition)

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
  const eligibleCustodians = (directoryQuery.data?.users ?? []).filter((person) =>
    person.role === 'EMPLOYEE' && person.departmentId === asset?.departmentId &&
    (!person.accountStatus || person.accountStatus === 'ACTIVE'),
  )
  const eligibleLocations = (directoryQuery.data?.locations ?? []).filter((place) =>
    place.departmentId === asset?.departmentId,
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

  const assignMutation = useMutation({
    mutationFn: ({ targetAssetId, payload }) => runAssetCommand(targetAssetId, 'assign', payload),
    onSuccess: (updated, { targetAssetId }) => {
      queryClient.setQueryData(assetKeys.detail(targetAssetId), updated)
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['assets', targetAssetId, 'custody'] })
      queryClient.invalidateQueries({ queryKey: ['assets', targetAssetId, 'events'] })
      showToast(`Asset ${updated.assetTag} assigned to custodian.`)
      setAssignCustodianId('')
      setAssignLocationId('')
      setAssignError('')
      setIsAssignOpen(false)
    },
    onError: (err) => {
      setAssignError(err?.message || 'Unable to assign asset.')
    },
  })

  function handleAssignSubmit(e) {
    e.preventDefault()
    setAssignError('')
    if (!canAssign) {
      setAssignError('Only available assets in GOOD or FAIR condition can be assigned.')
      return
    }
    if (!eligibleCustodians.some((person) => person.id === assignCustodianId)) {
      setAssignError('Select an active employee in this department.')
      return
    }
    if (assignLocationId && !eligibleLocations.some((place) => place.id === assignLocationId)) {
      setAssignError('Select a location in this department.')
      return
    }
    assignMutation.mutate({
      targetAssetId: asset.id,
      payload: {
        expectedVersion: asset.version,
        custodianId: assignCustodianId,
        ...(assignLocationId ? { locationId: assignLocationId } : {}),
      },
    })
  }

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
    ? resolveCustodian(currentCustody, usersMap, asset.custodian ?? currentCustody.custodian)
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
            aria-label="Back to inventory"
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
            {canAssign ? (
              <button
                type="button"
                disabled={conditionMutation.isPending || assignMutation.isPending}
                onClick={() => {
                  setAssignCustodianId('')
                  setAssignLocationId('')
                  setAssignError('')
                  setIsAssignOpen(true)
                }}
                className="px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Assign Asset
              </button>
            ) : null}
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
                    const holder = resolveCustodian(c, usersMap)
                    return (
                      <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <UserAvatar name={holder.displayName} avatarUrl={holder.avatarUrl} />
                          <div className="min-w-0">
                            <div className="font-semibold text-zinc-950">
                              {holder.displayName}{holder.email ? ` (${holder.email})` : ''}
                            </div>
                            <div className="text-zinc-500 mt-0.5">
                              {c.department?.name || 'Department'}
                              {c.location?.name ? ` • ${c.location.name}` : ''}
                              {c.returnNotes ? ` — ${c.returnNotes}` : ''}
                            </div>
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
                <div className="flex items-center gap-2">
                  <UserAvatar name={currentCustodian.displayName} avatarUrl={currentCustodian.avatarUrl} />
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-950">{currentCustodian.displayName}</div>
                    {currentCustodian.email ? (
                      <div className="text-[11px] text-zinc-500">{currentCustodian.email}</div>
                    ) : null}
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      {currentCustody.location?.name || currentCustody.department?.name || ''}
                    </div>
                  </div>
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

      <Modal
        isOpen={isAssignOpen}
        title="Assign Asset"
        onClose={() => {
          if (!assignMutation.isPending) setIsAssignOpen(false)
        }}
        footer={
          <>
            <button
              type="button"
              disabled={assignMutation.isPending}
              onClick={() => setIsAssignOpen(false)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="assign-asset-form"
              disabled={!canAssign || !assignCustodianId || directoryQuery.isLoading || directoryQuery.isError || conditionMutation.isPending || assignMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg disabled:opacity-60"
            >
              {assignMutation.isPending ? 'Assigning…' : 'Assign Asset'}
            </button>
          </>
        }
      >
        <form id="assign-asset-form" onSubmit={handleAssignSubmit} aria-busy={assignMutation.isPending} className="space-y-3.5">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
            <div className="font-mono font-medium text-zinc-950">{asset.assetTag}</div>
            <div className="mt-0.5 text-zinc-500">{displayTitle} · {owningDept?.name || asset.departmentId}</div>
          </div>
          {assignError ? (
            <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {assignError}
            </div>
          ) : null}
          {!canAssign ? (
            <div role="alert" className="text-xs text-rose-700">This asset is no longer available for assignment.</div>
          ) : null}
          {directoryQuery.isError ? (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
              Unable to load employees and locations.{' '}
              <button type="button" onClick={() => directoryQuery.refetch()} className="font-medium underline underline-offset-2">Retry</button>
            </div>
          ) : directoryQuery.isLoading ? (
            <p className="text-xs text-zinc-500">Loading employees and locations…</p>
          ) : (
            <fieldset disabled={assignMutation.isPending}>
              <legend className="mb-1 text-xs font-medium text-zinc-700">Recipient custodian</legend>
              {eligibleCustodians.length ? (
                <div className="max-h-56 space-y-1.5 overflow-y-auto">
                  {eligibleCustodians.map((person) => (
                    <label key={person.id} className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 ${assignCustodianId === person.id ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 bg-white hover:bg-zinc-50'}`}>
                      <input
                        type="radio"
                        name="asset-custodian"
                        value={person.id}
                        required
                        checked={assignCustodianId === person.id}
                        onChange={() => setAssignCustodianId(person.id)}
                        className="h-3.5 w-3.5 shrink-0 accent-zinc-900"
                      />
                      <UserAvatar name={person.displayName} avatarUrl={person.avatarUrl} profilePictureUrl={person.profilePictureUrl} />
                      <span className="min-w-0">
                        <span className="block font-medium text-zinc-950">{person.displayName}</span>{' '}
                        <span className="block break-all text-[11px] text-zinc-500">{person.email}</span>
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">No active employees in this department.</p>
              )}
            </fieldset>
          )}
          <div>
            <label htmlFor="assign-asset-location" className="mb-1 block text-xs font-medium text-zinc-700">Assigned location (optional)</label>
            <select
              id="assign-asset-location"
              value={assignLocationId}
              onChange={(e) => setAssignLocationId(e.target.value)}
              disabled={directoryQuery.isLoading || directoryQuery.isError || assignMutation.isPending}
              className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none disabled:opacity-60"
            >
              <option value="">No specific location</option>
              {eligibleLocations.map((place) => (
                <option key={place.id} value={place.id}>{place.name}{place.code ? ` (${place.code})` : ''}</option>
              ))}
            </select>
          </div>
        </form>
      </Modal>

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
