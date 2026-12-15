import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { createAsset, fetchAssetDirectory, fetchAssets } from '../shared/api/assetsApi.js'
import { assetKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import {
  getRoleBasePath,
  hasAnyCapability,
  normalizeRole,
} from '../shared/config/navigation.js'
import { AssetStatusBadge, ConditionBadge } from '../shared/components/ItsmBadges.jsx'
import Modal from '../shared/components/Modal.jsx'

const CATEGORY_OPTIONS = [
  'DESKTOP',
  'LAPTOP',
  'PRINTER',
  'MONITOR',
  'NETWORK',
  'UPS',
  'OTHER',
]

const CONDITION_OPTIONS = ['GOOD', 'FAIR', 'DAMAGED', 'UNSERVICEABLE']

const STATUS_OPTIONS = [
  { value: '', label: 'Status: All' },
  { value: 'AVAILABLE', label: 'Available (In Stock)' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'UNDER_REPAIR', label: 'Under Repair' },
  { value: 'LOST', label: 'Lost' },
  { value: 'RETIRED', label: 'Retired' },
]

export default function AllAssetsPage() {
  const { user, identity } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [isRegisterOpen, setIsRegisterOpen] = useState(false)

  const [assetTag, setAssetTag] = useState('')
  const [category, setCategory] = useState('LAPTOP')
  const [manufacturer, setManufacturer] = useState('')
  const [model, setModel] = useState('')
  const [serialNumber, setSerialNumber] = useState('')
  const [condition, setCondition] = useState('GOOD')
  const [departmentId, setDepartmentId] = useState(user?.departmentId || '')
  const [modalError, setModalError] = useState('')
  const canManageAssets = hasAnyCapability(
    identity?.permissions,
    ['asset_manage'],
    user?.departmentId,
  )

  const queryFilters = {
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(categoryFilter ? { category: categoryFilter } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    page,
    limit: 25,
  }

  const { data, isLoading, error } = useQuery({
    queryKey: assetKeys.list(queryFilters),
    queryFn: ({ signal }) => fetchAssets(queryFilters, { signal }),
  })

  const directoryQuery = useQuery({
    queryKey: ['assets', 'directory'],
    queryFn: ({ signal }) => fetchAssetDirectory({ signal }),
    enabled: canManageAssets,
  })

  const departments = directoryQuery.data?.departments ?? []
  const assets = data?.assets ?? []
  const pagination = data?.pagination ?? { page: 1, totalPages: 1, total: 0 }

  const createMutation = useMutation({
    mutationFn: (payload) => createAsset(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      showToast(`Asset ${created.assetTag} registered.`)
      setAssetTag('')
      setManufacturer('')
      setModel('')
      setSerialNumber('')
      setCondition('GOOD')
      setModalError('')
      setIsRegisterOpen(false)
    },
    onError: (err) => {
      setModalError(err?.message || 'Unable to register asset.')
    },
  })

  function handleRegisterAsset(e) {
    e.preventDefault()
    setModalError('')
    const effectiveDeptId = (departmentId || user?.departmentId || departments[0]?.id || '').trim()
    if (!assetTag.trim() || !effectiveDeptId) {
      setModalError('Asset tag and owning department are required.')
      return
    }

    createMutation.mutate({
      assetTag: assetTag.trim().toUpperCase(),
      category,
      departmentId: effectiveDeptId,
      condition,
      ...(manufacturer.trim() ? { manufacturer: manufacturer.trim() } : {}),
      ...(model.trim() ? { model: model.trim() } : {}),
      ...(serialNumber.trim() ? { serialNumber: serialNumber.trim().toUpperCase() } : {}),
    })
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
            {isLoading
              ? 'Loading hardware inventory…'
              : `Track hardware lifecycle, custody assignments, and stock availability (${pagination.total} assets).`}
          </p>
        </div>

        {canManageAssets ? (
          <button
            type="button"
            onClick={() => {
              setDepartmentId(user?.departmentId || departments[0]?.id || '')
              setCondition('GOOD')
              setModalError('')
              setIsRegisterOpen(true)
            }}
            className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Asset
          </button>
        ) : null}
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] p-3 mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-[#98A2B3] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search asset tag or serial number..."
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value)
              setPage(1)
            }}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="">Category: All Types</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
          {error.message || 'Unable to load assets.'}
        </div>
      ) : null}

      {/* Inventory Table */}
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
                <th className="py-2.5 px-3">Warranty Exp.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#667085]">
                    Loading assets…
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#667085]">
                    No assets match the current filter criteria.
                  </td>
                </tr>
              ) : (
                assets.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2.5 px-3 font-semibold tabular-nums whitespace-nowrap">
                      <Link
                        to={`${basePath}/assets/${a.id}`}
                        className="text-[#2563EB] no-underline hover:underline"
                      >
                        {a.assetTag}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#172033]">
                      <Link
                        to={`${basePath}/assets/${a.id}`}
                        className="text-[#172033] no-underline hover:text-[#2563EB]"
                      >
                        {[a.manufacturer, a.model].filter(Boolean).join(' ') || a.category}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                      {a.category}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#667085] whitespace-nowrap">
                      {a.serialNumber || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <ConditionBadge condition={a.condition} />
                    </td>
                    <td className="py-2.5 px-3">
                      <AssetStatusBadge status={a.status} />
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] tabular-nums whitespace-nowrap">
                      {a.warrantyEndDate
                        ? new Date(a.warrantyEndDate).toLocaleDateString()
                        : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 ? (
          <div className="px-4 py-2.5 border-t border-[#E7EAF0] bg-[#F6F8FB]/60 flex items-center justify-between text-xs text-[#667085]">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 bg-white border border-[#E7EAF0] rounded-[5px] disabled:opacity-50 inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 bg-white border border-[#E7EAF0] rounded-[5px] disabled:opacity-50 inline-flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : null}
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
              disabled={createMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] disabled:opacity-60"
            >
              {createMutation.isPending ? 'Saving…' : 'Save Asset'}
            </button>
          </>
        }
      >
        <form id="register-asset-form" onSubmit={handleRegisterAsset} className="space-y-3.5">
          {modalError ? (
            <div className="p-2.5 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
              {modalError}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Asset Tag *
              </label>
              <input
                type="text"
                required
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
                placeholder="e.g. AST-2026-001"
                className="w-full h-9 px-3 text-xs uppercase bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Manufacturer
              </label>
              <input
                type="text"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="e.g. Apple / Lenovo"
                className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Model
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. ThinkPad T14 Gen 5"
                className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Serial Number
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="e.g. PF4X992A"
                className="w-full h-9 px-3 text-xs font-mono uppercase bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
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
                {CONDITION_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Owning Department *
            </label>
            <select
              required
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="">Select department…</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name} ({dept.code})
                </option>
              ))}
            </select>
          </div>
        </form>
      </Modal>
    </div>
  )
}