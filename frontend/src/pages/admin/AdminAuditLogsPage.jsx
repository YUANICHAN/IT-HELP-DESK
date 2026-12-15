import AdminAuditLogPanel from './AdminAuditLogPanel.jsx'

export default function AdminAuditLogsPage() {
  return (
    <div>
      <div className="mb-5">
        <h1 className="font-semibold tracking-tight text-zinc-950 text-base">
          Audit &amp; Activity Logs
        </h1>
        <p className="mt-0.5 text-xs text-zinc-500">
          Immutable security and governance activity for your organization.
        </p>
      </div>
      <AdminAuditLogPanel fullHistory />
    </div>
  )
}
