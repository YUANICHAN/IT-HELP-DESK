import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowLeftRight, Wrench } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { AssetStatusBadge, ConditionBadge } from '../shared/components/ItsmBadges.jsx'
import {
  MOCK_ASSETS,
  MOCK_EMPLOYEES,
  MOCK_MAINTENANCE,
  MOCK_TRANSFERS,
} from '../shared/data/mockItsmData.js'

export default function AssetDetailsPage() {
  const { assetTag } = useParams()
  const { user } = useAuth()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const initialAsset =
    MOCK_ASSETS.find((a) => a.tag === assetTag) || MOCK_ASSETS[0]

  const [asset, setAsset] = useState(initialAsset)

  const custodian = asset.assignedToId
    ? MOCK_EMPLOYEES.find((e) => e.id === asset.assignedToId)
    : null
  const transfers = MOCK_TRANSFERS.filter((t) => t.assetTag === asset.tag)
  const maintenanceLogs = MOCK_MAINTENANCE.filter((m) => m.assetTag === asset.tag)

  return (
    <div>
      {/* Header */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link
            to={`${basePath}/assets`}
            title="Back to inventory"
            className="p-1.5 bg-white border border-[#E7EAF0] rounded-[6px] text-[#667085] hover:text-[#172033] hover:bg-slate-50 no-underline"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-[#2563EB] tabular-nums bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-[5px]">
                {asset.tag}
              </span>
              <AssetStatusBadge status={asset.status} />
              <ConditionBadge condition={asset.condition} />
            </div>
            <h1 className="text-base sm:text-lg font-semibold text-[#172033] mt-1">
              {asset.name}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`${basePath}/asset-transfers`}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50 no-underline inline-flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#667085]" />
            Transfer Custody
          </Link>
          <Link
            to={`${basePath}/maintenance`}
            className="px-3 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] no-underline inline-flex items-center gap-1.5"
          >
            <Wrench className="w-3.5 h-3.5" />
            Log Maintenance
          </Link>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-4">
          {/* Hardware Specifications Card */}
          <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 sm:p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#667085] mb-3">
              Hardware &amp; Warranty Specifications
            </h2>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <dt className="text-[#667085]">Asset Tag</dt>
                <dd className="font-semibold text-[#172033] tabular-nums mt-0.5">{asset.tag}</dd>
              </div>
              <div>
                <dt className="text-[#667085]">Category</dt>
                <dd className="font-semibold text-[#172033] mt-0.5">{asset.type}</dd>
              </div>
              <div>
                <dt className="text-[#667085]">Serial Number</dt>
                <dd className="font-mono text-[#172033] mt-0.5">{asset.serial}</dd>
              </div>
              <div>
                <dt className="text-[#667085]">Owning Department</dt>
                <dd className="font-medium text-[#172033] mt-0.5">{asset.department}</dd>
              </div>
              <div>
                <dt className="text-[#667085]">Acquisition Date</dt>
                <dd className="font-medium text-[#172033] tabular-nums mt-0.5">
                  {asset.acquisitionDate}
                </dd>
              </div>
              <div>
                <dt className="text-[#667085]">Warranty Expiration</dt>
                <dd className="font-medium text-emerald-700 tabular-nums mt-0.5">
                  {asset.warrantyExpiry}
                </dd>
              </div>
            </dl>
          </div>

          {/* Maintenance & Service History */}
          <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E7EAF0]">
              <h2 className="text-sm font-semibold text-[#172033]">
                Maintenance &amp; Repair History ({maintenanceLogs.length})
              </h2>
            </div>
            {maintenanceLogs.length === 0 ? (
              <div className="p-6 text-xs text-[#667085] text-center">
                No maintenance or RMA records logged for {asset.tag}.
              </div>
            ) : (
              <div className="divide-y divide-[#E7EAF0] text-xs">
                {maintenanceLogs.map((m) => (
                  <div key={m.id} className="p-4">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-[#172033]">
                        {m.id} &mdash; {m.issue}
                      </span>
                      <span className="text-[11px] text-[#667085] tabular-nums">
                        {m.date}
                      </span>
                    </div>
                    <p className="text-[#667085]">{m.actionTaken}</p>
                    <div className="mt-1.5 text-[11px] text-[#98A2B3]">
                      Technician: <span className="text-[#172033] font-medium">{m.technician}</span> &bull; Status: {m.status}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Custody Transfer History */}
          <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E7EAF0]">
              <h2 className="text-sm font-semibold text-[#172033]">
                Custody &amp; Transfer Audit Trail ({transfers.length})
              </h2>
            </div>
            {transfers.length === 0 ? (
              <div className="p-6 text-xs text-[#667085] text-center">
                No custody transfers recorded for {asset.tag}.
              </div>
            ) : (
              <div className="divide-y divide-[#E7EAF0] text-xs">
                {transfers.map((tr) => {
                  const recipient = MOCK_EMPLOYEES.find((e) => e.id === tr.toEmployeeId)
                  return (
                    <div key={tr.id} className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#172033]">
                          {tr.id}: {tr.fromHolder} &rarr; {recipient?.name || tr.toEmployeeId}
                        </div>
                        <div className="text-[#667085] mt-0.5">{tr.reason}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[11px] font-medium text-[#172033]">{tr.status}</div>
                        <div className="text-[11px] text-[#98A2B3] tabular-nums">{tr.date}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Lifecycle Controls Card */}
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 space-y-4 text-xs">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#667085] pb-2 border-b border-[#E7EAF0]">
            Lifecycle &amp; Custody Controls
          </h2>

          <div>
            <label className="block text-[#667085] font-medium mb-1">Lifecycle Status</label>
            <select
              value={asset.status}
              onChange={(e) => setAsset((prev) => ({ ...prev, status: e.target.value }))}
              className="w-full h-8 px-2.5 bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] font-medium text-[#172033]"
            >
              {['Active', 'In Stock', 'In Maintenance', 'Retired'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[#667085] font-medium mb-1">Physical Condition</label>
            <select
              value={asset.condition}
              onChange={(e) => setAsset((prev) => ({ ...prev, condition: e.target.value }))}
              className="w-full h-8 px-2.5 bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] font-medium text-[#172033]"
            >
              {['Excellent', 'Good', 'Fair', 'Needs Repair'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="pt-3 border-t border-[#E7EAF0]">
            <div className="text-[#667085] font-medium mb-1">Current Custodian</div>
            {custodian ? (
              <div className="p-2.5 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0]">
                <div className="font-semibold text-[#172033]">{custodian.name}</div>
                <div className="text-[11px] text-[#667085]">{custodian.title}</div>
                <div className="text-[11px] text-[#98A2B3] mt-0.5">{custodian.location}</div>
              </div>
            ) : (
              <div className="p-2.5 rounded-[6px] bg-[#F6F8FB] border border-[#E7EAF0] text-[#667085] italic">
                Held in IT Stockroom
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}