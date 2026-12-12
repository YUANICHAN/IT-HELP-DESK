import AdminAuditLogPanel from './AdminAuditLogPanel.jsx'

export default function AdminAuditLogsPage() {
  return (
    <div>
      <div className="mb-5">
        <h1 className="text-lg font-semibold tracking-tight text-[#172033]">
          Audit &amp; Activity Logs
        </h1>
        <p className="mt-0.5 text-xs text-[#667085]">
          Immutable security and governance activity for your organization.
        </p>
      </div>
      <AdminAuditLogPanel fullHistory />
    </div>
  )
}
