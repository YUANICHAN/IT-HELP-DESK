import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Plus } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import Modal from '../shared/components/Modal.jsx'
import { MOCK_ASSETS, MOCK_MAINTENANCE } from '../shared/data/mockItsmData.js'

export default function MaintenanceRecordsPage() {
  const { user } = useAuth()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const [records, setRecords] = useState(MOCK_MAINTENANCE)
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Modal form state
  const [assetTag, setAssetTag] = useState(MOCK_ASSETS[0]?.tag || '')
  const [issue, setIssue] = useState('')
  const [actionTaken, setActionTaken] = useState('')
  const [status, setStatus] = useState('In Progress')

  function handleMarkComplete(id) {
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'Completed' } : r))
    )
  }

  function handleCreateRecord(e) {
    e.preventDefault()
    if (!assetTag || !issue.trim() || !actionTaken.trim()) return

    const newRecord = {
      id: `MNT-${513 + records.length}`,
      assetTag,
      issue: issue.trim(),
      actionTaken: actionTaken.trim(),
      technician: user?.name || 'Marcus Chen',
      date: '2026-12-10',
      status,
    }

    setRecords((prev) => [newRecord, ...prev])
    setIssue('')
    setActionTaken('')
    setIsModalOpen(false)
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
            Track hardware diagnostics, vendor warranty RMAs, and scheduled infrastructure maintenance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Log Maintenance
        </button>
      </div>

      {/* Maintenance Table */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-3">Record ID</th>
                <th className="py-2.5 px-3">Asset</th>
                <th className="py-2.5 px-3">Reported Fault / Scope</th>
                <th className="py-2.5 px-3">Resolution / Vendor RMA</th>
                <th className="py-2.5 px-3">Technician</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {records.map((rec) => {
                const asset = MOCK_ASSETS.find((a) => a.tag === rec.assetTag)
                const isInProgress = rec.status === 'In Progress'

                return (
                  <tr key={rec.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-[#172033] tabular-nums whitespace-nowrap">
                      {rec.id}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <Link
                        to={`${basePath}/assets/${rec.assetTag}`}
                        className="font-semibold text-[#2563EB] tabular-nums no-underline hover:underline mr-1.5"
                      >
                        {rec.assetTag}
                      </Link>
                      <span className="text-[#667085]">{asset?.name || ''}</span>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#172033] max-w-[220px]">
                      {rec.issue}
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] max-w-[240px]">
                      {rec.actionTaken}
                    </td>
                    <td className="py-2.5 px-3 text-[#172033] whitespace-nowrap">
                      {rec.technician}
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] tabular-nums whitespace-nowrap">
                      {rec.date}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-xs font-medium border ${
                          isInProgress
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {isInProgress ? (
                        <button
                          type="button"
                          onClick={() => handleMarkComplete(rec.id)}
                          className="px-2 py-1 text-[11px] font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Complete
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#98A2B3]">Closed</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Maintenance Modal */}
      <Modal
        isOpen={isModalOpen}
        title="Log Hardware Maintenance / RMA"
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
              form="log-maintenance-form"
              className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px]"
            >
              Save Record
            </button>
          </>
        }
      >
        <form id="log-maintenance-form" onSubmit={handleCreateRecord} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Target Asset *
              </label>
              <select
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              >
                {MOCK_ASSETS.map((a) => (
                  <option key={a.tag} value={a.tag}>
                    {a.tag} — {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Service Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              >
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Reported Fault / Maintenance Scope *
            </label>
            <input
              type="text"
              required
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              placeholder="e.g. Battery swelling / Display backlight flicker"
              className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Action Taken / RMA Details *
            </label>
            <textarea
              rows={3}
              required
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              placeholder="Diagnostic findings, parts replaced, or vendor RMA tracking reference..."
              className="w-full p-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}