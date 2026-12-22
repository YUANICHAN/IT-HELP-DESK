import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router-dom'
import {
  Archive,
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Pencil,
  Plus,
  Search,
  Wrench,
} from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import {
  createAsset,
  fetchAssetDirectory,
  fetchAssets,
  fetchAssetSummary,
  runAssetCommand,
} from '../shared/api/assetsApi.js'
import { assetKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import {
  getRoleBasePath,
  hasAnyCapability,
  normalizeRole,
  ROLES,
} from '../shared/config/navigation.js'
import { AssetStatusBadge, ConditionBadge } from '../shared/components/ItsmBadges.jsx'
import Modal from '../shared/components/Modal.jsx'
import UserAvatar from '../shared/components/UserAvatar.jsx'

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
  { value: 'ACTIVE', label: 'Status: Active Only' },
  { value: '', label: 'Status: All (incl. Retired)' },
  { value: 'AVAILABLE', label: 'Available (In Stock)' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'UNDER_REPAIR', label: 'Under Repair' },
  { value: 'LOST', label: 'Lost' },
  { value: 'RETIRED', label: 'Retired' },
]

function toDateInputValue(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}

function AssetCustodian({ asset, usersById, directoryLoading }) {
  if (asset.status !== 'ASSIGNED') {
    return <span className="text-zinc-400">Unassigned</span>
  }

  const custody = asset.currentCustody
  const custodian = asset.custodian ?? custody?.custodian
  const custodianId =
    custody?.custodianId ??
    asset.custodianId ??
    (typeof custodian === 'string' ? custodian : custodian?.id)
  const directoryUser = usersById.get(custodianId)
  const displayName = custody?.custodianName || custodian?.displayName || directoryUser?.displayName
  const avatarUrl =
    custody?.custodianAvatarUrl ||
    custodian?.avatarUrl ||
    custodian?.profilePictureUrl ||
    directoryUser?.avatarUrl ||
    directoryUser?.profilePictureUrl

  if (displayName) {
    return (
      <div className="flex items-center gap-2">
        <UserAvatar name={displayName} avatarUrl={avatarUrl} />
        <span className="text-zinc-950">{displayName}</span>
      </div>
    )
  }
  if (custodianId && directoryLoading) {
    return <span className="text-zinc-500">Loading…</span>
  }
  if (custodianId) return <span className="font-mono text-zinc-500">{custodianId}</span>
  return <span className="text-zinc-500">Unavailable</span>
}

export default function AllAssetsPage() {
  const { user, identity } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const location = useLocation()
  const normalizedRole = normalizeRole(user?.role)
  const basePath = getRoleBasePath(user?.role, location.pathname)

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('ACTIVE')
  const [page, setPage] = useState(1)

  // Modal state (null = Register mode, asset object = Edit mode)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingAsset, setEditingAsset] = useState(null)

  const [assetTag, setAssetTag] = useState('')
  const [category, setCategory] = useState('LAPTOP')
  const [manufacturer, setManufacturer] = useState('')
  const [model, setModel] = useState('')
  const [serialNumber, setSerialNumber] = useState('')
  const [condition, setCondition] = useState('GOOD')
  const [warrantyEndDate, setWarrantyEndDate] = useState('')
  const [departmentId, setDepartmentId] = useState(user?.departmentId || '')
  const [editReason, setEditReason] = useState('')
  const [modalError, setModalError] = useState('')

  // Retire modal state (Admin only)
  const [retiringAsset, setRetiringAsset] = useState(null)
  const [retireReason, setRetireReason] = useState('')
  const [retireReference, setRetireReference] = useState('')
  const [retireCondition, setRetireCondition] = useState('UNSERVICEABLE')
  const [retireError, setRetireError] = useState('')

  const isAdmin = normalizedRole === ROLES.ADMIN
  const canManageAssets =
    isAdmin || hasAnyCapability(identity?.permissions, ['asset_manage'])

  const isEditing = Boolean(editingAsset)
  const isDepartmentChanged =
    isEditing && departmentId && departmentId !== (editingAsset.departmentId || editingAsset.department?.id || '')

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

  const summaryQuery = useQuery({
    queryKey: ['assets', 'summary'],
    queryFn: ({ signal }) => fetchAssetSummary({ signal }),
  })
  const summary = summaryQuery.data

  const departments = directoryQuery.data?.departments ?? []
  const usersById = new Map((directoryQuery.data?.users ?? []).map((person) => [person.id, person]))
  const assets = data?.assets ?? []
  const pagination = data?.pagination ?? { page: 1, totalPages: 1, total: 0 }

  function closeModal() {
    setIsModalOpen(false)
    setEditingAsset(null)
    setModalError('')
    setEditReason('')
  }

  function openRegisterModal() {
    setEditingAsset(null)
    setAssetTag('')
    setCategory('LAPTOP')
    setManufacturer('')
    setModel('')
    setSerialNumber('')
    setCondition('GOOD')
    setWarrantyEndDate('')
    setDepartmentId(user?.departmentId || departments[0]?.id || '')
    setEditReason('')
    setModalError('')
    setIsModalOpen(true)
  }

  function openEditModal(asset) {
    setEditingAsset(asset)
    setAssetTag(asset.assetTag || '')
    setCategory(asset.category || 'LAPTOP')
    setManufacturer(asset.manufacturer || '')
    setModel(asset.model || '')
    setSerialNumber(asset.serialNumber || '')
    setCondition(asset.condition || 'GOOD')
    setWarrantyEndDate(toDateInputValue(asset.warrantyEndDate))
    setDepartmentId(asset.departmentId || asset.department?.id || '')
    setEditReason('')
    setModalError('')
    setIsModalOpen(true)
  }

  function openRetireModal(asset) {
    setRetiringAsset(asset)
    setRetireReason('')
    setRetireReference('')
    setRetireCondition(asset.condition || 'UNSERVICEABLE')
    setRetireError('')
  }

  function closeRetireModal() {
    setRetiringAsset(null)
    setRetireReason('')
    setRetireReference('')
    setRetireError('')
  }

  const createMutation = useMutation({
    mutationFn: (payload) => createAsset(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['assets', 'summary'] })
      showToast(`Asset ${created.assetTag} registered.`)
      closeModal()
    },
    onError: (err) => {
      setModalError(err?.message || 'Unable to register asset.')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => runAssetCommand(id, 'patch', payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['assets', 'summary'] })
      queryClient.invalidateQueries({ queryKey: assetKeys.detail(updated.id) })
      showToast(`Asset ${updated.assetTag} updated.`)
      closeModal()
    },
    onError: (err) => {
      setModalError(err?.message || 'Unable to update asset.')
    },
  })

  const retireMutation = useMutation({
    mutationFn: ({ id, payload }) => runAssetCommand(id, 'state', payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['assets', 'summary'] })
      queryClient.invalidateQueries({ queryKey: assetKeys.detail(updated.id) })
      showToast(`Asset ${updated.assetTag} retired.`)
      closeRetireModal()
    },
    onError: (err) => {
      setRetireError(err?.message || 'Unable to retire asset.')
    },
  })

  const isSaving = createMutation.isPending || updateMutation.isPending

  function handleSubmitAsset(e) {
    e.preventDefault()
    setModalError('')

    if (isEditing) {
      if (isDepartmentChanged && !editReason.trim()) {
        setModalError('A reason is required when changing the owning department.')
        return
      }

      const payload = {
        expectedVersion: editingAsset.version,
        category,
        manufacturer: manufacturer.trim() || null,
        model: model.trim() || null,
        serialNumber: serialNumber.trim() ? serialNumber.trim().toUpperCase() : null,
        condition,
        warrantyEndDate: warrantyEndDate || null,
        ...(isDepartmentChanged ? { departmentId } : {}),
        ...(editReason.trim() ? { reason: editReason.trim() } : {}),
      }

      updateMutation.mutate({ id: editingAsset.id, payload })
      return
    }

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
      ...(warrantyEndDate ? { warrantyEndDate } : {}),
    })
  }

  function handleConfirmRetire(e) {
    e.preventDefault()
    setRetireError('')

    if (!retireReason.trim() || !retireReference.trim()) {
      setRetireError('Reason and reference number are required to retire an asset.')
      return
    }

    retireMutation.mutate({
      id: retiringAsset.id,
      payload: {
        action: 'RETIRE',
        expectedVersion: retiringAsset.version,
        condition: retireCondition,
        reason: retireReason.trim(),
        reference: retireReference.trim(),
      },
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
            onClick={openRegisterModal}
            className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Asset
          </button>
        ) : null}
      </div>

      {/* KPI Summary Cards (clickable quick-filters) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {[
          { label: 'Total Active', value: summary?.totalActive, filter: 'ACTIVE', icon: Layers, tone: 'text-zinc-900' },
          { label: 'In Stock', value: summary?.available, filter: 'AVAILABLE', icon: CheckCircle2, tone: 'text-emerald-600' },
          { label: 'Assigned', value: summary?.assigned, filter: 'ASSIGNED', icon: Box, tone: 'text-zinc-900' },
          { label: 'Under Repair', value: summary?.underRepair, filter: 'UNDER_REPAIR', icon: Wrench, tone: 'text-amber-600' },
        ].map((card) => {
          const Icon = card.icon
          const isActive = statusFilter === card.filter
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => {
                setStatusFilter(card.filter)
                setPage(1)
              }}
              className={`text-left bg-white border rounded-xl p-3.5 transition-colors ${
                isActive ? 'border-zinc-900 ring-1 ring-zinc-900/10' : 'border-zinc-200 hover:border-zinc-300'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
                <span>{card.label}</span>
                <Icon className={`w-3.5 h-3.5 ${card.tone}`} />
              </div>
              <div className="mt-1.5 text-xl font-semibold text-zinc-950 font-mono tabular-nums">
                {summaryQuery.isLoading ? '—' : (card.value ?? 0)}
              </div>
            </button>
          )
        })}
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
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Assigned To</th>
                <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">Warranty Exp.</th>
                {canManageAssets ? (
                  <th className="py-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500 text-right">
                    Actions
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={canManageAssets ? 9 : 8} className="py-10 text-center text-zinc-500">
                    Loading assets…
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={canManageAssets ? 9 : 8} className="py-10 text-center text-zinc-500">
                    No assets match the current filter criteria.
                  </td>
                </tr>
              ) : (
                assets.map((a) => (
                  <tr
                    key={a.id}
                    className={`hover:bg-zinc-50/70 transition-colors ${a.status === 'RETIRED' ? 'opacity-60' : ''}`}
                  >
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
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <AssetCustodian
                        asset={a}
                        usersById={usersById}
                        directoryLoading={directoryQuery.isLoading}
                      />
                    </td>
                    <td className="py-2.5 px-3 text-zinc-500 font-mono tabular-nums whitespace-nowrap">
                      {a.warrantyEndDate
                        ? new Date(a.warrantyEndDate).toLocaleDateString()
                        : '—'}
                    </td>
                    {canManageAssets ? (
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={a.status === 'RETIRED'}
                            onClick={() => openEditModal(a)}
                            title={a.status === 'RETIRED' ? 'Retired assets cannot be edited' : `Edit ${a.assetTag}`}
                            className="px-2 py-1 text-[11px] font-medium bg-white border border-zinc-200 rounded-md text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>

                          {isAdmin && a.status !== 'RETIRED' ? (
                            <button
                              type="button"
                              onClick={() => openRetireModal(a)}
                              title={`Retire ${a.assetTag}`}
                              className="px-2 py-1 text-[11px] font-medium bg-white border border-rose-200 rounded-md text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1"
                            >
                              <Archive className="w-3 h-3" />
                              Retire
                            </button>
                          ) : null}
                        </div>
                      </td>
                    ) : null}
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

      {/* Register / Edit Asset Modal */}
      <Modal
        isOpen={isModalOpen}
        title={isEditing ? `Edit Asset (${editingAsset.assetTag})` : 'Register New IT Asset'}
        onClose={closeModal}
        footer={
          <>
            <button
              type="button"
              onClick={closeModal}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="asset-form"
              disabled={isSaving}
              className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg disabled:opacity-60"
            >
              {isSaving ? 'Saving…' : isEditing ? 'Save Changes' : 'Save Asset'}
            </button>
          </>
        }
      >
        <form id="asset-form" onSubmit={handleSubmitAsset} className="space-y-3.5">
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
                disabled={isEditing}
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
                placeholder="e.g. AST-2026-001"
                className="w-full h-9 px-3 text-xs uppercase font-mono bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none disabled:bg-zinc-100 disabled:text-zinc-500"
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
                {isEditing ? 'Condition' : 'Initial Condition'}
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

          <div className="grid grid-cols-2 gap-3">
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

            <div>
              <label className="block text-xs font-semibold text-zinc-950 mb-1">
                Warranty Exp.
              </label>
              <input
                type="date"
                value={warrantyEndDate}
                onChange={(e) => setWarrantyEndDate(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none"
              />
            </div>
          </div>

          {isEditing ? (
            <div>
              <label className="block text-xs font-semibold text-zinc-950 mb-1">
                Reason for Update {isDepartmentChanged ? '*' : '(optional)'}
              </label>
              <input
                type="text"
                required={Boolean(isDepartmentChanged)}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder={
                  isDepartmentChanged
                    ? 'Required for department correction'
                    : 'e.g. Fixed manufacturer typo'
                }
                className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none"
              />
            </div>
          ) : null}
        </form>
      </Modal>

      {/* Retire Asset Modal (Admin only) */}
      <Modal
        isOpen={Boolean(retiringAsset)}
        title={retiringAsset ? `Retire Asset (${retiringAsset.assetTag})` : 'Retire Asset'}
        onClose={closeRetireModal}
        footer={
          <>
            <button
              type="button"
              onClick={closeRetireModal}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="retire-asset-form"
              disabled={retireMutation.isPending}
              className="px-3.5 py-1.5 text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white rounded-lg disabled:opacity-60"
            >
              {retireMutation.isPending ? 'Retiring…' : 'Confirm Retire'}
            </button>
          </>
        }
      >
        <form id="retire-asset-form" onSubmit={handleConfirmRetire} className="space-y-3.5">
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
            Retiring permanently locks this asset from future edits or assignments while preserving its full audit and custody history.
          </div>

          {retiringAsset?.status === 'ASSIGNED' ? (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              <strong>Warning:</strong> This asset is currently assigned to a custodian. Retiring it will automatically end their active custody record.
            </div>
          ) : null}

          {retireError ? (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {retireError}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-semibold text-zinc-950 mb-1">
              Final Condition
            </label>
            <select
              value={retireCondition}
              onChange={(e) => setRetireCondition(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-zinc-200 rounded-lg"
            >
              {CONDITION_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-950 mb-1">
              Reference / Disposal Ticket *
            </label>
            <input
              type="text"
              required
              value={retireReference}
              onChange={(e) => setRetireReference(e.target.value)}
              placeholder="e.g. DISP-2026-014"
              className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-950 mb-1">
              Reason for Retirement *
            </label>
            <textarea
              required
              rows={3}
              value={retireReason}
              onChange={(e) => setRetireReason(e.target.value)}
              placeholder="e.g. Beyond economical repair after motherboard failure"
              className="w-full p-2.5 text-xs bg-white border border-zinc-200 rounded-lg focus:border-zinc-900 focus:outline-none resize-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  )
}
