import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, ShieldAlert } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { httpClient } from '../shared/api/httpClient.js'
import { fetchSelectableAssets } from '../shared/api/assetsApi.js'
import { createTicket } from '../shared/api/ticketsApi.js'
import { assetKeys, dashboardKeys, ticketKeys } from '../shared/api/queryKeys.js'
import { useToast } from '../shared/feedback/useToast.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'

export default function SubmitRequestPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const [searchParams] = useSearchParams()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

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
      urgency,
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
        <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
          Submit an IT Service Request
        </h1>
        <p className="text-xs text-[#667085] mt-0.5">
          Provide clear details so our IT operations team can triage and resolve your request quickly.
        </p>
      </div>

      {formError ? (
        <div className="mb-4 p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E7EAF0] rounded-[7px] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172033] mb-1">
              Requester
            </label>
            <input
              type="text"
              disabled
              value={user?.displayName || user?.name || 'Current User'}
              className="w-full h-9 px-3 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] text-[#667085]"
            />
          </div>

          <div>
            <label
              htmlFor="req-service-item"
              className="block text-xs font-semibold text-[#172033] mb-1"
            >
              Service Catalog Item <span className="text-red-600">*</span>
            </label>
            <select
              id="req-service-item"
              disabled={catalogQuery.isLoading || catalogItems.length === 0}
              value={effectiveServiceItemId}
              onChange={(e) => {
                setServiceItemId(e.target.value)
                setSelectedAssetId('')
              }}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033]"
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
          <div className="p-2.5 rounded-[6px] bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              This service request requires department manager approval before technician dispatch.
            </span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="req-urgency"
              className="block text-xs font-semibold text-[#172033] mb-1"
            >
              Urgency Level <span className="text-red-600">*</span>
            </label>
            <select
              id="req-urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033]"
            >
              <option value="LOW">Low — General inquiry or minor inconvenience</option>
              <option value="MEDIUM">Medium — Standard issue with workaround</option>
              <option value="HIGH">High — Major workflow degradation</option>
              <option value="CRITICAL">Critical — Complete work stoppage or security incident</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="req-asset"
              className="block text-xs font-semibold text-[#172033] mb-1"
            >
              Related IT Asset {assetAllowed ? '(Optional)' : '(Not applicable)'}
            </label>
            <select
              id="req-asset"
              disabled={!assetAllowed || selectableAssetsQuery.isLoading}
              value={assetAllowed ? selectedAssetId : ''}
              onChange={(e) => setSelectedAssetId(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] disabled:bg-[#F6F8FB] disabled:text-[#98A2B3]"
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
              className="text-xs font-semibold text-[#172033]"
            >
              Subject <span className="text-red-600">*</span>
            </label>
            <span className="text-[11px] text-[#98A2B3] tabular-nums">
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
            className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="req-description"
              className="text-xs font-semibold text-[#172033]"
            >
              Detailed Description <span className="text-red-600">*</span>
            </label>
            <span className="text-[11px] text-[#98A2B3] tabular-nums">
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
            className="w-full p-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div className="pt-3 border-t border-[#E7EAF0] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate(`${basePath}/tickets`)}
            className="px-3.5 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending || !effectiveServiceItemId}
            className="px-4 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] disabled:opacity-60"
          >
            {createMutation.isPending ? 'Submitting…' : 'Submit Service Ticket'}
          </button>
        </div>
      </form>
    </div>
  )
}