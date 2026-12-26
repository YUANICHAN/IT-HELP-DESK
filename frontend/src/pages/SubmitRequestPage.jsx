import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, ChevronDown, Info, Laptop, Send, ShieldAlert } from 'lucide-react'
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
    <div className="mx-auto w-full max-w-[1180px] pb-6">
      <div className="mb-5">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.04em] text-zinc-950">
          Submit an IT Service Request
        </h1>
        <p className="mt-1.5 text-xs leading-5 text-zinc-500">
          Tell your IT team what you need and how it affects your work.
        </p>
      </div>

      {formError ? (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-700" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="grid items-start">
        <form
          onSubmit={handleSubmit}
          className="overflow-hidden rounded-xl border border-zinc-200 bg-white"
          aria-label="IT service request"
        >
          <div className="grid gap-5 p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="req-service-item" className="mb-2 block text-xs font-semibold text-zinc-950">
                  Service <span className="text-orange-600">*</span>
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-zinc-500">
                    <Laptop className="h-4 w-4" />
                  </div>
                  <select
                    id="req-service-item"
                    aria-label="Service Catalog Item"
                    disabled={catalogQuery.isLoading || catalogItems.length === 0}
                    value={effectiveServiceItemId}
                    onChange={(e) => {
                      setServiceItemId(e.target.value)
                      setSelectedAssetId('')
                    }}
                    className="h-11 w-full appearance-none rounded-lg border border-zinc-200 bg-white py-2 pl-10 pr-9 text-xs text-zinc-950 outline-none transition-colors hover:border-zinc-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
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
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                </div>
              </div>

              <div className="min-w-0">
                <label htmlFor="req-asset" className="mb-2 block text-xs font-semibold text-zinc-950">
                  Related asset <span className="font-normal text-zinc-500">{assetAllowed ? '(optional)' : ''}</span>
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-zinc-500">
                    <Laptop className="h-4 w-4" />
                  </div>
                  <select
                    id="req-asset"
                    disabled={!assetAllowed || selectableAssetsQuery.isLoading}
                    value={assetAllowed ? selectedAssetId : ''}
                    onChange={(e) => setSelectedAssetId(e.target.value)}
                    className="h-11 w-full appearance-none rounded-lg border border-zinc-200 bg-white py-2 pl-10 pr-9 text-xs text-zinc-950 outline-none transition-colors hover:border-zinc-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 disabled:bg-zinc-50 disabled:text-zinc-400"
                  >
                    <option value="">
                      {assetAllowed ? 'Select an asset' : 'Not applicable'}
                    </option>
                    {assets.map((a) => (
                      <option key={a.assetId} value={a.assetId}>
                        {a.assetTag} — {a.model || a.category}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                </div>
              </div>
            </div>

            {selectedService?.requiresApproval ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-5 text-amber-800" role="status">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>This request requires department manager approval before a technician can start work.</span>
              </div>
            ) : null}

            <div>
              <label htmlFor="req-urgency" className="mb-2 block text-xs font-semibold text-zinc-950">
                Urgency Level <span className="text-orange-600">*</span>
              </label>
              <div className="relative">
                <select
                  id="req-urgency"
                  value={effectiveUrgency}
                  disabled={!selectedService || urgencyOptions.length === 0}
                  onChange={(e) => setUrgency(e.target.value)}
                  className="h-11 w-full appearance-none rounded-lg border border-zinc-200 bg-white py-2 pl-3 pr-9 text-xs text-zinc-950 outline-none transition-colors hover:border-zinc-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
                >
                  {urgencyOptions.length === 0 ? <option value="">No supported urgency levels</option> : urgencyOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              </div>
              <div className="mt-2 flex items-start gap-2 text-[11px] leading-4 text-zinc-500">
                <Info className="mt-px h-3.5 w-3.5 shrink-0" />
                <span>
                  {effectiveUrgency === 'CRITICAL'
                    ? 'Work has stopped completely, or there is a security incident.'
                    : effectiveUrgency === 'HIGH'
                      ? 'A key task is blocked or much harder to complete.'
                      : effectiveUrgency === 'LOW'
                        ? 'A general question or minor inconvenience with work still available.'
                        : 'You can keep working with a workaround.'}
                </span>
              </div>
            </div>

            <hr className="border-zinc-200" />

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <label htmlFor="req-subject" className="text-xs font-semibold text-zinc-950">
                  Subject <span className="text-orange-600">*</span>
                </label>
                <span className="text-[11px] tabular-nums text-zinc-400">{title.trim().length}/150</span>
              </div>
              <input
                id="req-subject"
                type="text"
                required
                minLength={10}
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Laptop will not charge"
                className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3.5 text-xs text-zinc-950 outline-none transition-colors placeholder:text-zinc-400 hover:border-zinc-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
              />
            </div>

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <label htmlFor="req-description" className="text-xs font-semibold text-zinc-950">
                  Detailed Description <span className="text-orange-600">*</span>
                </label>
                <span className="text-[11px] tabular-nums text-zinc-400">{description.trim().length}/5000</span>
              </div>
              <textarea
                id="req-description"
                rows={6}
                required
                minLength={20}
                maxLength={5000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened, when it started, and what you have already tried."
                className="min-h-32 w-full resize-y rounded-lg border border-zinc-200 bg-white px-3.5 py-3 text-xs leading-5 text-zinc-950 outline-none transition-colors placeholder:text-zinc-400 hover:border-zinc-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-200 px-5 py-4 sm:px-6">
            <span className="mr-auto hidden text-[11px] text-zinc-400 sm:block"><span className="text-orange-600">*</span> Required fields</span>
            <button
              type="button"
              onClick={() => navigate(`${basePath}/tickets`)}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || !effectiveServiceItemId || !effectiveUrgency}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {createMutation.isPending ? 'Submitting…' : 'Submit Service Ticket'}
            </button>
          </div>
        </form>

      </div>
    </div>
  )
}
