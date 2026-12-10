import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { AssetStatusBadge, ConditionBadge } from '../shared/components/ItsmBadges.jsx'
import Modal from '../shared/components/Modal.jsx'
import { MOCK_ASSETS, MOCK_EMPLOYEES } from '../shared/data/mockItsmData.js'

export default function AllAssetsPage() {
  const { user } = useAuth()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const [assets, setAssets] = useState(MOCK_ASSETS)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [isRegisterOpen, setIsRegisterOpen] = useState(false)

  // Modal form state
  const [name, setName] = useState('')
  const [type, setType] = useState('Laptop')
  const [serial, setSerial] = useState('')
  const [department, setDepartment] = useState('IT Operations')
  const [condition, setCondition] = useState('Excellent')

  const employeeMap = useMemo(() => {
    const map = {}
    MOCK_EMPLOYEES.forEach((e) => {
      map[e.id] = e
    })
    return map
  }, [])

  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      if (typeFilter !== 'All' && a.type !== typeFilter) return false
      if (statusFilter !== 'All' && a.status !== statusFilter) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        const holder = a.assignedToId ? employeeMap[a.assignedToId]?.name || '' : ''
        const match =
          a.tag.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.serial.toLowerCase().includes(q) ||
          holder.toLowerCase().includes(q)
        if (!match) return false
      }
      return true
    })
  }, [assets, typeFilter, statusFilter, search, employeeMap])

  function handleRegisterAsset(e) {
    e.preventDefault()
    if (!name.trim() || !serial.trim()) return

    const nextNum = 1106 + assets.length
    const newAsset = {
      tag: `AST-${nextNum}`,
      name: name.trim(),
      type,
      serial: serial.trim().toUpperCase(),
      assignedToId: null,
      department,
      condition,
      status: 'In Stock',
      acquisitionDate: '2026-12-10',
      warrantyExpiry: '2029-12-10',
    }

    setAssets((prev) => [newAsset, ...prev])
    setName('')
    setSerial('')
    setIsRegisterOpen(false)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            IT Asset Inventory
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            Track hardware lifecycle, custody assignments, warranty coverage, and stock availability ({filteredAssets.length} assets).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsRegisterOpen(true)}
          className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Register Asset
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-3 mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-[#98A2B3] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search asset tag (AST-...), model, serial number, or holder..."
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="All">Category: All Types</option>
            {['Laptop', 'Monitor', 'Network', 'Peripheral', 'Mobile'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="All">Status: All</option>
            {['Active', 'In Stock', 'In Maintenance', 'Retired'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-3">Asset Tag</th>
                <th className="py-2.5 px-3">Device / Model</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Serial Number</th>
                <th className="py-2.5 px-3">Assigned Custodian</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Condition</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Warranty Exp.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[#667085]">
                    No assets match the current filter criteria.
                  </td>
                </tr>
              ) : (
                filteredAssets.map((a) => {
                  const holder = a.assignedToId ? employeeMap[a.assignedToId] : null
                  return (
                    <tr key={a.tag} className="hover:bg-slate-50/90 transition-colors">
                      <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                        <Link
                          to={`${basePath}/assets/${a.tag}`}
                          className="text-[#2563EB] no-underline hover:underline"
                        >
                          {a.tag}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#172033]">
                        <Link
                          to={`${basePath}/assets/${a.tag}`}
                          className="text-[#172033] no-underline hover:text-[#2563EB]"
                        >
                          {a.name}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                        {a.type}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#667085] whitespace-nowrap">
                        {a.serial}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {holder ? (
                          <span className="font-medium text-[#172033]">{holder.name}</span>
                        ) : (
                          <span className="text-[#98A2B3] italic">Unassigned (Stock)</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                        {a.department}
                      </td>
                      <td className="py-2.5 px-3">
                        <ConditionBadge condition={a.condition} />
                      </td>
                      <td className="py-2.5 px-3">
                        <AssetStatusBadge status={a.status} />
                      </td>
                      <td className="py-2.5 px-3 text-[#667085] tabular-nums whitespace-nowrap">
                        {a.warrantyExpiry}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Register Asset Modal */}
      <Modal
        isOpen={isRegisterOpen}
        title="Register New IT Asset"
        onClose={() => setIsRegisterOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsRegisterOpen(false)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="register-asset-form"
              className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px]"
            >
              Save Asset
            </button>
          </>
        }
      >
        <form id="register-asset-form" onSubmit={handleRegisterAsset} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Hardware Model / Description *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder='e.g. MacBook Pro 14" M4 Pro'
              className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Category
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              >
                {['Laptop', 'Monitor', 'Network', 'Peripheral', 'Mobile'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Serial Number *
              </label>
              <input
                type="text"
                required
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
                placeholder="e.g. C02ZN991MD6P"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Owning Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              >
                {['IT Operations', 'Engineering', 'Finance', 'Human Resources', 'Marketing'].map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Initial Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              >
                {['Excellent', 'Good', 'Fair', 'Needs Repair'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}