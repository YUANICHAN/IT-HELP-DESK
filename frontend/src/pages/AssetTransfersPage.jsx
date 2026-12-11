import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Check, Plus, X } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { fetchAssets, runAssetCommand } from '../shared/api/assetsApi.js'
import { decideApproval, fetchApprovals } from '../shared/api/operationsApi.js'
import { approvalKeys, assetKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import { ROLES, getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import Modal from '../shared/components/Modal.jsx'

export default function AssetTransfersPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const normalizedRole = normalizeRole(user?.role)
  const basePath = getRoleBasePath(normalizedRole)
  const isAdmin = normalizedRole === ROLES.ADMIN

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedAssetId, setSelectedAssetId] = useState('')
  const [custodianId, setCustodianId] = useState('')
  const [locationId, setLocationId] = useState('')
  const [modalError, setModalError] = useState('')

  const approvalsQuery = useQuery({
    queryKey: approvalKeys.list({ page: 1, limit: 50 }),
    queryFn: ({ signal }) => fetchApprovals({ page: 1, limit: 50 }, { signal }),
  })

  const assetsQuery = useQuery({
    queryKey: assetKeys.list({ page: 1, limit: 100 }),
    queryFn: ({ signal }) => fetchAssets({ page: 1, limit: 100 }, { signal }),
  })

  const approvals = approvalsQuery.data?.approvals ?? []
  const availableAssets = (assetsQuery.data?.assets ?? []).filter(
    (a) => a.status === 'AVAILABLE',
  )

  const assignMutation = useMutation({
    mutationFn: ({ assetId, payload }) =>
      runAssetCommand(assetId, 'assign', payload),
    onSuccess: (updatedAsset) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      showToast(`Asset ${updatedAsset.assetTag} assigned to custodian.`)
      setCustodianId('')
      setLocationId('')
      setModalError('')
      setIsModalOpen(false)
    },
    onError: (err) => {
      setModalError(err?.message || 'Unable to assign asset.')
    },
  })

  const decisionMutation = useMutation({
    mutationFn: ({ approvalId, decision }) =>
      decideApproval(approvalId, { decision }),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.lists() })
      showToast(`Approval recorded: ${vars.decision}.`)
    },
    onError: (err) => {
      showToast(err?.message || 'Unable to submit approval decision.', {
        tone: 'danger',
      })
    },
  })

  function handleInitiateTransfer(e) {
    e.preventDefault()
    setModalError('')

    const asset = availableAssets.find((a) => a.id === selectedAssetId)
    if (!asset) {
      setModalError('Select an available asset to assign.')
      return
    }
    if (!custodianId.trim()) {
      setModalError('Recipient custodian ObjectId is required.')
      return
    }

    assignMutation.mutate({
      assetId: asset.id,
      payload: {
        expectedVersion: asset.version,
        custodianId: custodianId.trim(),
        ...(locationId.trim() ? { locationId: locationId.trim() } : {}),
      },
    })
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Asset Custody &amp; Approvals
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Assign available hardware to custodians and review pending governance approvals.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedAssetId(availableAssets[0]?.id || '')
            setModalError('')
            setIsModalOpen(true)
          }}
          className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Assign / Transfer Asset
        </button>
      </div>

      {approvalsQuery.error ? (
        <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
          {approvalsQuery.error.message || 'Unable to load approvals queue.'}
        </div>
      ) : null}

      {/* Approvals Table */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-3">Ticket Reference</th>
                <th className="py-2.5 px-3">Subject</th>
                <th className="py-2.5 px-3">Round</th>
                <th className="py-2.5 px-3">Approver</th>
                <th className="py-2.5 px-3">Status</th>
                {isAdmin ? <th className="py-2.5 px-3 text-right">Decision</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {approvalsQuery.isLoading ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-10 text-center text-[#667085]">
                    Loading approval queue…
                  </td>
                </tr>
              ) : approvals.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-10 text-center text-[#667085]">
                    No pending or historical approvals found.
                  </td>
                </tr>
              ) : (
                approvals.map((item) => {
                  const isPending = item.status === 'PENDING'
                  const badgeCls =
                    item.status === 'APPROVED'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : item.status === 'REJECTED'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/90 transition-colors">
                      <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                        {item.ticket?.id ? (
                          <Link
                            to={`${basePath}/tickets/${item.ticket.id}`}
                            className="text-[#2563EB] no-underline hover:underline"
                          >
                            {item.ticket.reference || item.ticket.id}
                          </Link>
                        ) : (
                          item.id
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[#172033]">
                        {item.ticket?.title || 'Approval Request'}
                      </td>
                      <td className="py-2.5 px-3 text-[#667085] tabular-nums">
                        Round {item.round ?? 1}
                      </td>
                      <td className="py-2.5 px-3 text-[#172033]">
                        {item.approver?.displayName || 'Designated Approver'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-xs font-medium border ${badgeCls}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      {isAdmin ? (
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {isPending ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={decisionMutation.isPending}
                                onClick={() =>
                                  decisionMutation.mutate({
                                    approvalId: item.id,
                                    decision: 'APPROVED',
                                  })
                                }
                                className="px-2 py-1 text-[11px] font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded inline-flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" />
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={decisionMutation.isPending}
                                onClick={() =>
                                  decisionMutation.mutate({
                                    approvalId: item.id,
                                    decision: 'REJECTED',
                                  })
                                }
                                className="px-2 py-1 text-[11px] font-medium bg-white border border-[#E7EAF0] hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-[#172033] rounded inline-flex items-center gap-1"
                              >
                                <X className="w-3 h-3" />
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#98A2B3]">Recorded</span>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign Asset Custody Modal */}
      <Modal
        isOpen={isModalOpen}
        title="Assign Asset Custody"
        onClose={() => setIsModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="initiate-transfer-form"
              disabled={assignMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] disabled:opacity-60"
            >
              {assignMutation.isPending ? 'Assigning…' : 'Assign Custody'}
            </button>
          </>
        }
      >
        <form id="initiate-transfer-form" onSubmit={handleInitiateTransfer} className="space-y-3.5">
          {modalError ? (
            <div className="p-2.5 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
              {modalError}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Available Asset *
            </label>
            <select
              value={selectedAssetId}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
            >
              {availableAssets.length === 0 ? (
                <option value="">No AVAILABLE assets in stock</option>
              ) : (
                availableAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.assetTag} — {a.model || a.category} (v{a.version})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Custodian User ID *
            </label>
            <input
              type="text"
              required
              value={custodianId}
              onChange={(e) => setCustodianId(e.target.value)}
              placeholder="24-char User ObjectId"
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Location ID (Optional)
            </label>
            <input
              type="text"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              placeholder="24-char Location ObjectId"
              className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}