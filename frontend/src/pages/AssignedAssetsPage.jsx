import { Link } from 'react-router-dom'
import { Laptop, Wrench } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { AssetStatusBadge, ConditionBadge } from '../shared/components/ItsmBadges.jsx'
import { MOCK_ASSETS, MOCK_EMPLOYEES } from '../shared/data/mockItsmData.js'

export default function AssignedAssetsPage() {
  const { user } = useAuth()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const matchedEmp = MOCK_EMPLOYEES.find(
    (e) => e.name.toLowerCase() === (user?.name || '').toLowerCase()
  )
  const myAssets = matchedEmp
    ? MOCK_ASSETS.filter((a) => a.assignedToId === matchedEmp.id)
    : MOCK_ASSETS.slice(0, 2)

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
          My Assigned Hardware &amp; Assets
        </h1>
        <p className="text-xs text-[#667085] mt-0.5">
          Company-owned equipment currently registered under your custody ({myAssets.length} items).
        </p>
      </div>

      {myAssets.length === 0 ? (
        <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-10 text-center">
          <Laptop className="w-8 h-8 text-[#98A2B3] mx-auto mb-2" />
          <div className="text-sm font-medium text-[#172033]">No Assigned Assets</div>
          <p className="text-xs text-[#667085] mt-1">
            You do not currently have any IT hardware assigned to your profile.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myAssets.map((asset) => (
            <div
              key={asset.tag}
              className="bg-white border border-[#E7EAF0] rounded-[7px] p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-[#2563EB] tabular-nums bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-[5px]">
                    {asset.tag}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <ConditionBadge condition={asset.condition} />
                    <AssetStatusBadge status={asset.status} />
                  </div>
                </div>

                <h2 className="text-sm font-semibold text-[#172033]">{asset.name}</h2>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs border-t border-[#E7EAF0] pt-3">
                  <div>
                    <span className="text-[#667085] block text-[11px]">Category</span>
                    <span className="font-medium text-[#172033]">{asset.type}</span>
                  </div>
                  <div>
                    <span className="text-[#667085] block text-[11px]">Serial Number</span>
                    <span className="font-mono text-[#172033]">{asset.serial}</span>
                  </div>
                  <div>
                    <span className="text-[#667085] block text-[11px]">Assigned Date</span>
                    <span className="text-[#172033] tabular-nums">{asset.acquisitionDate}</span>
                  </div>
                  <div>
                    <span className="text-[#667085] block text-[11px]">Warranty Coverage</span>
                    <span className="text-emerald-700 font-medium tabular-nums">
                      Until {asset.warrantyExpiry}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E7EAF0] flex items-center justify-end">
                <Link
                  to={`${basePath}/submit-request?category=Hardware&asset=${asset.tag}&subject=${encodeURIComponent(`Hardware issue with ${asset.name} (${asset.tag})`)}`}
                  className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50 no-underline inline-flex items-center gap-1.5"
                >
                  <Wrench className="w-3.5 h-3.5 text-[#667085]" />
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