import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CheckCircle2, Plus } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { fetchAssets, runAssetCommand } from '../shared/api/assetsApi.js'
import { assetKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { AssetStatusBadge, ConditionBadge } from '../shared/components/ItsmBadges.jsx'
import Modal from '../shared/components/Modal.jsx'

export default function MaintenanceRecordsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const [isLogOpen, setIsLogOpen] = useState(false)
  const [selectedAssetId, setSelectedAssetId] = useState('')
  const [ticketId, setTicketId] = useState('')
  const [reason, setReason] = useState('')
  const [reference, setReference] = useState('')
  const [modalError, setModalError] = useState('')

  const [completingAsset, setCompletingAsset] = useState(null)
  const [completeCondition, setCompleteCondition] = useState('GOOD')
  const [completeReason, setCompleteReason] = useState('')
  const [completeError, setCompleteError] = useState('')

  const assetsQuery = useQuery({
    queryKey: assetKeys.list({ page: 1, limit: 100 }),
    queryFn: ({ signal }) => fetchAssets({ page: 1, limit: 100 }, { signal }),
  })

  const allAssets = assetsQuery.data?.assets ?? []
  const inMaintenanceAssets = allAssets.filter(
    (a) => a.status === 'UNDER_REPAIR' || a.status === 'IN_MAINTENANCE',
  )
  const availableAssets = allAssets.filter((a) => a.status === 'AVAILABLE')

  const stateMutation = useMutation({
    mutationFn: ({ assetId, payload }) =>
      runAssetCommand(assetId, 'state', payload),
    onSuccess: (updated, vars) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      if (vars.payload.action === 'SEND_FOR_REPAIR') {
        showToast(`${updated.assetTag} placed in maintenance.`)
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

    const asset = availableAssets.find((a) => a.id === selectedAssetId)
    if (!asset) {
      setModalError('Select an available asset to send for repair.')
      return
    }
    if (!ticketId.trim() || !reason.trim()) {
      setModalError('Linked Ticket ObjectId and repair reason are required.')
      return
    }

    stateMutation.mutate({
      assetId: asset.id,
      payload: {
        expectedVersion: asset.version,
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
            Track hardware diagnostics, vendor warranty RMAs, and active repair holds ({inMaintenanceAssets.length} in maintenance).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedAssetId(availableAssets[0]?.id || '')
            setModalError('')
            setIsLogOpen(true)
          }}
          className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Send Asset for Repair
        </button>
      </div>

      {assetsQuery.error ? (
        <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
          {assetsQuery.error.message || 'Unable to load maintenance records.'}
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
              {assetsQuery.isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#667085]">
                    Loading assets in maintenance…
                  </td>
                </tr>
              ) : inMaintenanceAssets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#667085]">
                    No assets are currently in maintenance.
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
              Target Available Asset *
            </label>
            <select
              value={selectedAssetId}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
            >
              {availableAssets.length === 0 ? (
                <option value="">No AVAILABLE assets eligible for repair</option>
              ) : (
                availableAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetTag} — {a.model || a.category} (v{a.version})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Linked Ticket ID *
              </label>
              <input
                type="text"
                required
                value={ticketId}
                onChange={(e) => setTicketId(e.target.value)}
                placeholder="24-char Ticket ObjectId"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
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
              {['EXCELLENT', 'GOOD', 'FAIR', 'NEEDS_REPAIR'].map((c) => (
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