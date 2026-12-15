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
          <h1 className="font-semibold text-zinc-950 tracking-tight text-base">
            IT Asset Inventory
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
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
            className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Asset
          </button>
        ) : null}
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-zinc-200 rounded-xl p-3 mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              aria-label="Search assets"
              placeholder="Search"
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value)
              setPage(1)
            }}
            className="h-8 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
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
            className="h-8 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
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
        <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error.message || 'Unable to load assets.'}
        </div>
      ) : null}

      {/* Inventory Table */}
      <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs bg-white">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Asset Tag</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Manufacturer / Model</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Category</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Serial Number</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Condition</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Status</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Warranty Exp.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    Loading assets…
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    No assets match the current filter criteria.
                  </td>
                </tr>
              ) : (
                assets.map((a) => (
                  <tr key={a.id} className="hover:bg-zinc-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-semibold font-mono tabular-nums whitespace-nowrap">
                      <Link
                        to={`${basePath}/assets/${a.id}`}
                        className="text-zinc-900 no-underline hover:underline font-mono"
                      >
                        {a.assetTag}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-zinc-950">
                      <Link
                        to={`${basePath}/assets/${a.id}`}
                        className="text-zinc-950 no-underline hover:text-zinc-900 font-mono"
                      >
                        {[a.manufacturer, a.model].filter(Boolean).join(' ') || a.category}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-zinc-500 whitespace-nowrap font-mono">
                      {a.category}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-500 whitespace-nowrap">
                      {a.serialNumber || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <ConditionBadge condition={a.condition} />
                    </td>
                    <td className="py-2.5 px-3">
                      <AssetStatusBadge status={a.status} />
                    </td>
                    <td className="py-2.5 px-3 text-zinc-500 font-mono tabular-nums whitespace-nowrap">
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
          <div className="px-4 py-2.5 border-t border-zinc-200 bg-zinc-50/60 flex items-center justify-between text-xs text-zinc-500">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 bg-white border border-zinc-200 rounded-md disabled:opacity-50 inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 bg-white border border-zinc-200 rounded-md disabled:opacity-50 inline-flex items-center gap-1"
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
              className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="register-asset-form"
              disabled={createMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg disabled:opacity-60"
            >
              {createMutation.isPending ? 'Saving…' : 'Save Asset'}
            </button>
          </>
        }
      >
        <form id="register-asset-form" onSubmit={handleRegisterAsset} className="space-y-3.5">
          {modalError ? (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {modalError}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-950 mb-1">
                Asset Tag *
              </label>
              <input
                type="text"
                required
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
                placeholder="e.g. AST-2026-001"
                className="w-full h-9 px-3 text-xs uppercase bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-950 mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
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
              <label className="block text-xs font-semibold text-zinc-950 mb-1">
                Manufacturer
              </label>
              <input
                type="text"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="e.g. Apple / Lenovo"
                className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-950 mb-1">
                Model
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. ThinkPad T14 Gen 5"
                className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-950 mb-1">
                Serial Number
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="e.g. PF4X992A"
                className="w-full h-9 px-3 text-xs font-mono uppercase bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-950 mb-1">
                Initial Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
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
            <label className="block text-xs font-semibold text-zinc-950 mb-1">
              Owning Department *
            </label>
            <select
              required
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none"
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