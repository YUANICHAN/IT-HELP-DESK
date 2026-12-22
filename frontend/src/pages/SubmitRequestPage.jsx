import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, ShieldAlert } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { httpClient } from '../shared/api/httpClient.js'
import { fetchSelectableAssets } from '../shared/api/assetsApi.js'
import { createTicket } from '../shared/api/ticketsApi.js'
import { assetKeys, dashboardKeys, ticketKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import { getRoleBasePath } from '../shared/config/navigation.js'

const URGENCY_OPTIONS = [
  { value: 'LOW', label: 'Low — General inquiry or minor inconvenience' },
  { value: 'MEDIUM', label: 'Medium — Standard issue with workaround' },
  { value: 'HIGH', label: 'High — Major workflow degradation' },
  { value: 'CRITICAL', label: 'Critical — Complete work stoppage or security incident' },
]

export default function SubmitRequestPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const [searchParams] = useSearchParams()
  const basePath = getRoleBasePath(user?.role, location.pathname)

  const [serviceItemId, setServiceItemId] = useState('')
  const [urgency, setUrgency] = useState('MEDIUM')
  const [selectedAssetId, setSelectedAssetId] = useState(searchParams.get('assetId') || '')
  const [title, setTitle] = useState(searchParams.get('subject') || '')
  const [description, setDescription] = useState('')
  const [formError, setFormError] = useState('')

  const catalogQuery = useQuery({
    queryKey: ['catalog', 'items'],
    queryFn: async ({ signal }) => {
      const data = await httpClient.get('/catalog', { signal })
      return data.items ?? []
    },
  })

  const catalogItems = catalogQuery.data ?? []
  const effectiveServiceItemId = serviceItemId || catalogItems[0]?.id || ''
  const selectedService = catalogItems.find((item) => item.id === effectiveServiceItemId)
  const urgencyOptions = URGENCY_OPTIONS.filter((option) =>
    !Array.isArray(selectedService?.allowedUrgencies) || selectedService.allowedUrgencies.includes(option.value),
  )
  const effectiveUrgency = urgencyOptions.some((option) => option.value === urgency)
    ? urgency
    : urgencyOptions.find((option) => option.value === 'MEDIUM')?.value || urgencyOptions[0]?.value || ''
  const assetAllowed = selectedService ? selectedService.assetPolicy !== 'NONE' : false

  const selectableAssetsQuery = useQuery({
    queryKey: assetKeys.selectable({ serviceItemId: effectiveServiceItemId }),
    queryFn: async ({ signal }) => {
      const data = await fetchSelectableAssets(effectiveServiceItemId, { signal })
      return data.assets ?? []
    },
    enabled: Boolean(effectiveServiceItemId) && assetAllowed,
  })
  const assets = selectableAssetsQuery.data ?? []

  const createMutation = useMutation({
    mutationFn: (payload) => createTicket(payload),
    onSuccess: (createdTicket) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ticketKeys.queues() })
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
      showToast(`Ticket ${createdTicket.reference} submitted.`)
      navigate(`${basePath}/tickets/${createdTicket.id}`)
    },
    onError: (err) => {
      setFormError(err?.message || 'Unable to submit ticket.')
    },
  })

  function handleSubmit(e) {
    e.preventDefault()
    setFormError('')

    const trimmedTitle = title.trim()
    const trimmedDescription = description.trim()

    if (!effectiveServiceItemId) {
      setFormError('Select a service catalog item.')
      return
    }
    if (!effectiveUrgency) {
      setFormError('Select a supported urgency level.')
      return
    }
    if (trimmedTitle.length < 10 || trimmedTitle.length > 150) {
      setFormError('Subject must be between 10 and 150 characters.')
      return
    }
    if (trimmedDescription.length < 20 || trimmedDescription.length > 5000) {
      setFormError('Detailed description must be at least 20 characters.')
      return
    }

    const useAsset = assetAllowed && Boolean(selectedAssetId)

    createMutation.mutate({
      serviceItemId: effectiveServiceItemId,
      title: trimmedTitle,
      description: trimmedDescription,
      urgency: effectiveUrgency,
      ...(useAsset
        ? {
            assetIds: [selectedAssetId],
            primaryAssetId: selectedAssetId,
          }
        : {}),
    })
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-4">
        <h1 className="font-semibold text-zinc-950 tracking-tight text-base">
          Submit an IT Service Request
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Provide clear details so our IT operations team can triage and resolve your request quickly.
        </p>
      </div>

      {formError ? (
        <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-950 mb-1">
              Requester
            </label>
            <input
              type="text"
              disabled
              value={user?.displayName || user?.name || 'Current User'}
              className="w-full h-9 px-3 text-xs bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-500"
            />
          </div>

          <div>
            <label
              htmlFor="req-service-item"
              className="block text-xs font-semibold text-zinc-950 mb-1"
            >
              Service Catalog Item <span className="text-rose-600">*</span>
            </label>
            <select
              id="req-service-item"
              disabled={catalogQuery.isLoading || catalogItems.length === 0}
              value={effectiveServiceItemId}
              onChange={(e) => {
                setServiceItemId(e.target.value)
                setSelectedAssetId('')
              }}
              className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-950"
            >
              {catalogQuery.isLoading ? (
                <option value="">Loading service catalog…</option>
              ) : catalogItems.length === 0 ? (
                <option value="">No active service items available</option>
              ) : (
                catalogItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.ticketType})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {selectedService?.requiresApproval ? (
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-zinc-500" />
            <span>
              This service request requires department manager approval before technician dispatch.
            </span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="req-urgency"
              className="block text-xs font-semibold text-zinc-950 mb-1"
            >
              Urgency Level <span className="text-rose-600">*</span>
            </label>
            <select
              id="req-urgency"
              value={effectiveUrgency}
              disabled={!selectedService || urgencyOptions.length === 0}
              onChange={(e) => setUrgency(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-950"
            >
              {urgencyOptions.length === 0 ? <option value="">No supported urgency levels</option> : urgencyOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="req-asset"
              className="block text-xs font-semibold text-zinc-950 mb-1"
            >
              Related IT Asset {assetAllowed ? '(Optional)' : '(Not applicable)'}
            </label>
            <select
              id="req-asset"
              disabled={!assetAllowed || selectableAssetsQuery.isLoading}
              value={assetAllowed ? selectedAssetId : ''}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-950 disabled:bg-zinc-50 disabled:text-zinc-400"
            >
              <option value="">
                {assetAllowed ? 'None / Not hardware-specific' : 'Disabled for this service item'}
              </option>
              {assets.map((a) => (
                <option key={a.assetId} value={a.assetId}>
                    {a.assetTag} — {a.model || a.category}
                </option>
                ))}
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="req-subject"
              className="text-xs font-semibold text-zinc-950"
            >
              Subject <span className="text-rose-600">*</span>
            </label>
            <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
              {title.trim().length}/150 (min 10)
            </span>
          </div>
          <input
            id="req-subject"
            type="text"
            required
            minLength={10}
            maxLength={150}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Concise summary of the issue or access needed (at least 10 characters)"
            className="w-full h-9 px-3 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-950 focus:border-zinc-900 focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="req-description"
              className="text-xs font-semibold text-zinc-950"
            >
              Detailed Description <span className="text-rose-600">*</span>
            </label>
            <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
              {description.trim().length}/5000 (min 20)
            </span>
          </div>
          <textarea
            id="req-description"
            rows={5}
            required
            minLength={20}
            maxLength={5000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Include steps to reproduce, error messages, affected applications, or business justification (at least 20 characters)..."
            className="w-full p-3 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-950 focus:border-zinc-900 focus:outline-none"
          />
        </div>

        <div className="pt-3 border-t border-zinc-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate(`${basePath}/tickets`)}
            className="px-3.5 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-950 hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending || !effectiveServiceItemId || !effectiveUrgency}
            className="px-4 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg disabled:opacity-60"
          >
            {createMutation.isPending ? 'Submitting…' : 'Submit Service Ticket'}
          </button>
        </div>
      </form>
    </div>
  )
}
