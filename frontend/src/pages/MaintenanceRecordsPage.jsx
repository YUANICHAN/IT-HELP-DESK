import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CheckCircle2, Plus } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import {
  fetchAssetHistory,
  fetchAssets,
  runAssetCommand,
} from '../shared/api/assetsApi.js'
import { assetKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { AssetStatusBadge, ConditionBadge } from '../shared/components/ItsmBadges.jsx'
import Modal from '../shared/components/Modal.jsx'

const CONDITION_OPTIONS = ['GOOD', 'FAIR', 'DAMAGED', 'UNSERVICEABLE']
const ACTIVE_REPAIR_TICKET_STATUSES = new Set([
  'NEW',
  'OPEN',
  'IN_PROGRESS',
  'WAITING_REQUESTER',
  'WAITING_VENDOR',
])

export default function MaintenanceRecordsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const [isLogOpen, setIsLogOpen] = useState(false)
  const [assetSearch, setAssetSearch] = useState('')
  const [selectedAssetId, setSelectedAssetId] = useState('')
  const [ticketId, setTicketId] = useState('')
  const [reason, setReason] = useState('')
  const [reference, setReference] = useState('')
  const [modalError, setModalError] = useState('')

  const [completingAsset, setCompletingAsset] = useState(null)
  const [completeCondition, setCompleteCondition] = useState('GOOD')
  const [completeReason, setCompleteReason] = useState('')
  const [completeError, setCompleteError] = useState('')

  const underRepairFilters = { status: 'UNDER_REPAIR', page: 1, limit: 100 }
  const availableFilters = {
    status: 'AVAILABLE',
    ...(assetSearch.trim() ? { search: assetSearch.trim() } : {}),
    page: 1,
    limit: 100,
  }
  const assignedFilters = {
    status: 'ASSIGNED',
    ...(assetSearch.trim() ? { search: assetSearch.trim() } : {}),
    page: 1,
    limit: 100,
  }

  const underRepairQuery = useQuery({
    queryKey: assetKeys.list(underRepairFilters),
    queryFn: ({ signal }) => fetchAssets(underRepairFilters, { signal }),
  })

  const availableQuery = useQuery({
    queryKey: assetKeys.list(availableFilters),
    queryFn: ({ signal }) => fetchAssets(availableFilters, { signal }),
  })

  const assignedQuery = useQuery({
    queryKey: assetKeys.list(assignedFilters),
    queryFn: ({ signal }) => fetchAssets(assignedFilters, { signal }),
  })

  const inMaintenanceAssets = underRepairQuery.data?.assets ?? []
  const repairableAssets = [
    ...(availableQuery.data?.assets ?? []),
    ...(assignedQuery.data?.assets ?? []),
  ]
  const activeRepairAsset =
    repairableAssets.find((a) => a.id === selectedAssetId) || repairableAssets[0] || null

  const linkedTicketsQuery = useQuery({
    queryKey: ['assets', activeRepairAsset?.id || '', 'tickets'],
    queryFn: ({ signal }) =>
      fetchAssetHistory(activeRepairAsset.id, 'tickets', { page: 1, limit: 50 }, { signal }),
    enabled: Boolean(isLogOpen && activeRepairAsset?.id),
  })

  const linkedTickets = (linkedTicketsQuery.data?.tickets ?? []).filter((t) =>
    ACTIVE_REPAIR_TICKET_STATUSES.has(t.status),
  )

  const stateMutation = useMutation({
    mutationFn: ({ assetId, payload }) =>
      runAssetCommand(assetId, 'state', payload),
    onSuccess: (updated, vars) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      if (vars.payload.action === 'SEND_FOR_REPAIR') {
        showToast(`${updated.assetTag} placed in repair hold.`)
        setTicketId('')
        setReason('')
        setReference('')
        setModalError('')
        setIsLogOpen(false)
      } else {
        showToast(`${updated.assetTag} repair completed and returned to stock.`)
        setCompletingAsset(null)
        setCompleteReason('')
        setCompleteError('')
      }
    },
    onError: (err, vars) => {
      const msg = err?.message || 'Unable to update asset maintenance state.'
      if (vars.payload.action === 'SEND_FOR_REPAIR') {
        setModalError(msg)
      } else {
        setCompleteError(msg)
      }
    },
  })

  function handleSendForRepair(e) {
    e.preventDefault()
    setModalError('')

    if (!activeRepairAsset) {
      setModalError('Select an eligible asset to send for repair.')
      return
    }
    if (!ticketId.trim() || !reason.trim()) {
      setModalError('An active ticket linked to this asset and repair reason are required.')
      return
    }

    stateMutation.mutate({
      assetId: activeRepairAsset.id,
      payload: {
        expectedVersion: activeRepairAsset.version,
        action: 'SEND_FOR_REPAIR',
        ticketId: ticketId.trim(),
        reason: reason.trim(),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
      },
    })
  }

  function handleCompleteRepair(e) {
    e.preventDefault()
    setCompleteError('')
    if (!completingAsset || !completeReason.trim()) {
      setCompleteError('Completion summary / reason is required.')
      return
    }

    stateMutation.mutate({
      assetId: completingAsset.id,
      payload: {
        expectedVersion: completingAsset.version,
        action: 'COMPLETE_REPAIR',
        condition: completeCondition,
        reason: completeReason.trim(),
      },
    })
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Maintenance &amp; RMA Records
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Track hardware diagnostics, vendor warranty RMAs, and active repair holds ({inMaintenanceAssets.length} under repair).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setAssetSearch('')
            setSelectedAssetId(repairableAssets[0]?.id || '')
            setTicketId('')
            setModalError('')
            setIsLogOpen(true)
          }}
          className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Send Asset for Repair
        </button>
      </div>

      {underRepairQuery.error ? (
        <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
          {underRepairQuery.error.message || 'Unable to load maintenance records.'}
        </div>
      ) : null}

      {/* Maintenance Table */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-3">Asset Tag</th>
                <th className="py-2.5 px-3">Manufacturer / Model</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Serial Number</th>
                <th className="py-2.5 px-3">Condition</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {underRepairQuery.isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#667085]">
                    Loading assets under repair…
                  </td>
                </tr>
              ) : inMaintenanceAssets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#667085]">
                    No assets are currently under repair.
                  </td>
                </tr>
              ) : (
                inMaintenanceAssets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                      <Link
                        to={`${basePath}/assets/${asset.id}`}
                        className="text-[#2563EB] no-underline hover:underline"
                      >
                        {asset.assetTag}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#172033]">
                      {[asset.manufacturer, asset.model].filter(Boolean).join(' ') || asset.category}
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                      {asset.category}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#667085] whitespace-nowrap">
                      {asset.serialNumber || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <ConditionBadge condition={asset.condition} />
                    </td>
                    <td className="py-2.5 px-3">
                      <AssetStatusBadge status={asset.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setCompletingAsset(asset)
                          setCompleteCondition('GOOD')
                          setCompleteReason('')
                          setCompleteError('')
                        }}
                        className="px-2.5 py-1 text-[11px] font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Complete Repair
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Send for Repair Modal */}
      <Modal
        isOpen={isLogOpen}
        title="Send Asset for Maintenance / Repair"
        onClose={() => setIsLogOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsLogOpen(false)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="send-repair-form"
              disabled={stateMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] disabled:opacity-60"
            >
              {stateMutation.isPending ? 'Saving…' : 'Place in Maintenance'}
            </button>
          </>
        }
      >
        <form id="send-repair-form" onSubmit={handleSendForRepair} className="space-y-3.5">
          {modalError ? (
            <div className="p-2.5 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
              {modalError}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Filter Assets
            </label>
            <input
              type="text"
              value={assetSearch}
              onChange={(e) => {
                setAssetSearch(e.target.value)
                setSelectedAssetId('')
                setTicketId('')
              }}
              placeholder="Filter by asset tag or serial number…"
              className="w-full h-8 px-2.5 mb-2 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Target Asset (Available or Assigned) *
            </label>
            <select
              value={activeRepairAsset?.id || ''}
              onChange={(e) => {
                setSelectedAssetId(e.target.value)
                setTicketId('')
              }}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
            >
              {repairableAssets.length === 0 ? (
                <option value="">No AVAILABLE or ASSIGNED assets eligible for repair</option>
              ) : (
                repairableAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetTag} — {a.model || a.category} [{a.status}]
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Active Linked Ticket *
              </label>
              <select
                required
                value={ticketId}
                onChange={(e) => setTicketId(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="">
                  {linkedTicketsQuery.isLoading
                    ? 'Loading linked tickets…'
                    : linkedTickets.length === 0
                      ? 'No active tickets linked to this asset'
                      : 'Select linked ticket…'}
                </option>
                {linkedTickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.reference || t.id.slice(-6)} — {t.title} ({t.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Vendor / RMA Reference
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. RMA-88219"
                className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Reported Fault / Diagnostic Reason *
            </label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe hardware fault, diagnostic findings, or vendor warranty RMA details..."
              className="w-full p-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </form>
      </Modal>

      {/* Complete Repair Modal */}
      <Modal
        isOpen={Boolean(completingAsset)}
        title={
          completingAsset
            ? `Complete Repair — ${completingAsset.assetTag}`
            : 'Complete Repair'
        }
        onClose={() => setCompletingAsset(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setCompletingAsset(null)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="complete-repair-form"
              disabled={stateMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-[6px] disabled:opacity-60"
            >
              {stateMutation.isPending ? 'Completing…' : 'Return to Available Stock'}
            </button>
          </>
        }
      >
        <form id="complete-repair-form" onSubmit={handleCompleteRepair} className="space-y-3.5">
          {completeError ? (
            <div className="p-2.5 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
              {completeError}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Post-Repair Condition *
            </label>
            <select
              value={completeCondition}
              onChange={(e) => setCompleteCondition(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
            >
              {CONDITION_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Repair Resolution Summary *
            </label>
            <textarea
              rows={3}
              required
              value={completeReason}
              onChange={(e) => setCompleteReason(e.target.value)}
              placeholder="e.g. Replaced battery assembly and passed full hardware diagnostics."
              className="w-full p-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}