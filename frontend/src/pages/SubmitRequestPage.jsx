import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FileText, UploadCloud } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { getRoleBasePath, normalizeRole } from '../shared/config/navigation.js'
import { MOCK_ASSETS } from '../shared/data/mockItsmData.js'

export default function SubmitRequestPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const basePath = getRoleBasePath(normalizeRole(user?.role))

  const [category, setCategory] = useState(searchParams.get('category') || 'Hardware')
  const [priority, setPriority] = useState('Medium')
  const [assetTag, setAssetTag] = useState(searchParams.get('asset') || '')
  const [subject, setSubject] = useState(searchParams.get('subject') || '')
  const [description, setDescription] = useState('')
  const [attachedFile, setAttachedFile] = useState('')

  function handleSubmit(e) {
    e.preventDefault()
    if (!subject.trim() || !description.trim()) return
    // Connect to your POST /api/tickets endpoint here
    navigate(`${basePath}/tickets`)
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
              value={`${user?.name || 'Current User'} (${user?.department || 'Organization'})`}
              className="w-full h-9 px-3 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] text-[#667085]"
            />
          </div>

          <div>
            <label
              htmlFor="req-category"
              className="block text-xs font-semibold text-[#172033] mb-1"
            >
              Category <span className="text-red-600">*</span>
            </label>
            <select
              id="req-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033]"
            >
              {['Hardware', 'Software', 'Network & VPN', 'Access & Permissions', 'Security'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="req-priority"
              className="block text-xs font-semibold text-[#172033] mb-1"
            >
              Priority Level <span className="text-red-600">*</span>
            </label>
            <select
              id="req-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033]"
            >
              <option value="Low">Low — General inquiry or minor inconvenience</option>
              <option value="Medium">Medium — Standard issue with workaround</option>
              <option value="High">High — Major workflow degradation</option>
              <option value="Critical">Critical — Complete work stoppage or security incident</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="req-asset"
              className="block text-xs font-semibold text-[#172033] mb-1"
            >
              Related IT Asset (Optional)
            </label>
            <select
              id="req-asset"
              value={assetTag}
              onChange={(e) => setAssetTag(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033]"
            >
              <option value="">None / Not hardware-specific</option>
              {MOCK_ASSETS.map((a) => (
                <option key={a.tag} value={a.tag}>
                  {a.tag} — {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="req-subject"
            className="block text-xs font-semibold text-[#172033] mb-1"
          >
            Subject <span className="text-red-600">*</span>
          </label>
          <input
            id="req-subject"
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Concise summary of the issue or access needed"
            className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="req-description"
            className="block text-xs font-semibold text-[#172033] mb-1"
          >
            Detailed Description <span className="text-red-600">*</span>
          </label>
          <textarea
            id="req-description"
            rows={5}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Include steps to reproduce, error messages, affected applications, or business justification..."
            className="w-full p-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        {/* File Attachment */}
        <div>
          <label className="block text-xs font-semibold text-[#172033] mb-1">
            Attachments
          </label>
          <label className="block border border-dashed border-slate-300 rounded-[6px] p-4 text-center bg-[#F6F8FB] hover:bg-slate-100/70 cursor-pointer transition-colors">
            <input
              type="file"
              className="hidden"
              onChange={(e) => setAttachedFile(e.target.files?.[0]?.name || '')}
            />
            <UploadCloud className="w-5 h-5 text-[#667085] mx-auto mb-1" />
            <div className="text-xs font-medium text-[#172033]">
              Click to attach diagnostic logs or screenshots
            </div>
            <div className="text-[11px] text-[#98A2B3] mt-0.5">
              PNG, JPG, PDF, LOG, or ZIP up to 25 MB
            </div>
          </label>

          {attachedFile ? (
            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 border border-blue-200 text-xs text-[#2563EB]">
              <FileText className="w-3.5 h-3.5" />
              {attachedFile}
            </div>
          ) : null}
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
            className="px-4 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px]"
          >
            Submit Service Ticket
          </button>
        </div>
      </form>
    </div>
  )
}