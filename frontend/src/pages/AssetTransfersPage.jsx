import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Plus, X } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { ROLES, getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import Modal from '../shared/components/Modal.jsx'
import { MOCK_ASSETS, MOCK_EMPLOYEES, MOCK_TRANSFERS } from '../shared/data/mockItsmData.js'

export default function AssetTransfersPage() {
  const { user } = useAuth()
  const normalizedRole = normalizeRole(user?.role)
  const basePath = getRoleBasePath(normalizedRole)
  const isAdmin = normalizedRole === ROLES.ADMIN

  const [transfers, setTransfers] = useState(MOCK_TRANSFERS)
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Modal form state
  const [assetTag, setAssetTag] = useState(MOCK_ASSETS[0]?.tag || '')
  const [toEmployeeId, setToEmployeeId] = useState(MOCK_EMPLOYEES[4]?.id || '')
  const [reason, setReason] = useState('')

  function handleDecision(transferId, decision) {
    setTransfers((prev) =>
      prev.map((tr) => (tr.id === transferId ? { ...tr, status: decision } : tr))
    )
  }

  function handleInitiateTransfer(e) {
    e.preventDefault()
    if (!assetTag || !toEmployeeId || !reason.trim()) return

    const asset = MOCK_ASSETS.find((a) => a.tag === assetTag)
    const currentHolder = asset?.assignedToId
      ? MOCK_EMPLOYEES.find((emp) => emp.id === asset.assignedToId)?.name || 'Assigned Holder'
      : 'IT Stockroom'

    const newTransfer = {
      id: `TRF-${309 + transfers.length}`,
      assetTag,
      fromHolder: currentHolder,
      toEmployeeId,
      reason: reason.trim(),
      date: '2026-12-10',
      status: isAdmin ? 'Approved' : 'Pending Approval',
    }

    setTransfers((prev) => [newTransfer, ...prev])
    setReason('')
    setIsModalOpen(false)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Asset Custody Transfers
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            {isAdmin
              ? 'Audit equipment reassignments and approve pending custody transfers.'
              : 'Initiate hardware handoffs and track Administrator approval status.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Initiate Transfer
        </button>
      </div>

      {/* Transfers Table */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-3">Transfer ID</th>
                <th className="py-2.5 px-3">Asset</th>
                <th className="py-2.5 px-3">From</th>
                <th className="py-2.5 px-3">New Custodian</th>
                <th className="py-2.5 px-3">Justification</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Status</th>
                {isAdmin ? <th className="py-2.5 px-3 text-right">Governance</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {transfers.map((tr) => {
                const asset = MOCK_ASSETS.find((a) => a.tag === tr.assetTag)
                const recipient = MOCK_EMPLOYEES.find((e) => e.id === tr.toEmployeeId)
                const isPending = tr.status === 'Pending Approval'

                const statusBadgeCls =
                  tr.status === 'Approved'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : tr.status === 'Rejected'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'

                return (
                  <tr key={tr.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-[#172033] tabular-nums whitespace-nowrap">
                      {tr.id}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <Link
                        to={`${basePath}/assets/${tr.assetTag}`}
                        className="font-semibold text-[#2563EB] tabular-nums no-underline hover:underline mr-1.5"
                      >
                        {tr.assetTag}
                      </Link>
                      <span className="text-[#667085]">{asset?.name || ''}</span>
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                      {tr.fromHolder}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#172033] whitespace-nowrap">
                      {recipient?.name || tr.toEmployeeId}
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] max-w-xs truncate" title={tr.reason}>
                      {tr.reason}
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] tabular-nums whitespace-nowrap">
                      {tr.date}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-xs font-medium border ${statusBadgeCls}`}
                      >
                        {tr.status}
                      </span>
                    </td>
                    {isAdmin ? (
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {isPending ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDecision(tr.id, 'Approved')}
                              className="px-2 py-1 text-[11px] font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded inline-flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecision(tr.id, 'Rejected')}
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
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Initiate Transfer Modal */}
      <Modal
        isOpen={isModalOpen}
        title="Initiate Asset Custody Transfer"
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
              className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px]"
            >
              {isAdmin ? 'Execute Transfer' : 'Submit for Approval'}
            </button>
          </>
        }
      >
        <form id="initiate-transfer-form" onSubmit={handleInitiateTransfer} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Select Asset *
            </label>
            <select
              value={assetTag}
              onChange={(e) => setAssetTag(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
            >
              {MOCK_ASSETS.map((a) => (
                <option key={a.tag} value={a.tag}>
                  {a.tag} — {a.name} ({a.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Recipient Employee *
            </label>
            <select
              value={toEmployeeId}
              onChange={(e) => setToEmployeeId(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
            >
              {MOCK_EMPLOYEES.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} — {emp.department}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Business Justification *
            </label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. New hire onboarding kit, loaner replacement during RMA, or department transfer..."
              className="w-full p-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}