import { useMemo, useState } from 'react'
import { Building2, Plus, Search, Shield } from 'lucide-react'
import { useAuth } from '../features/auth/useAuth.js'
import { ROLES, normalizeRole } from '../shared/config/navigation.js'
import Modal from '../shared/components/Modal.jsx'
import { MOCK_ASSETS, MOCK_EMPLOYEES } from '../shared/data/mockItsmData.js'

const DEPARTMENTS = [
  'IT Operations',
  'Engineering',
  'Finance',
  'Human Resources',
  'Marketing',
]

export default function EmployeesPage() {
  const { user } = useAuth()
  const isAdmin = normalizeRole(user?.role) === ROLES.ADMIN

  const [employees, setEmployees] = useState(MOCK_EMPLOYEES)
  const [search, setSearch] = useState('')
  const [deptFilter, setDeptFilter] = useState('All')
  const [roleFilter, setRoleFilter] = useState('All')
  const [isAddOpen, setIsAddOpen] = useState(false)

  // Add employee modal state
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('Engineering')
  const [title, setTitle] = useState('')
  const [role, setRole] = useState('Employee')
  const [location, setLocation] = useState('HQ - Floor 3')

  const assetCountsByEmp = useMemo(() => {
    const counts = {}
    MOCK_ASSETS.forEach((a) => {
      if (a.assignedToId) {
        counts[a.assignedToId] = (counts[a.assignedToId] || 0) + 1
      }
    })
    return counts
  }, [])

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (deptFilter !== 'All' && emp.department !== deptFilter) return false
      if (roleFilter !== 'All' && emp.role !== roleFilter) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        const match =
          emp.name.toLowerCase().includes(q) ||
          emp.email.toLowerCase().includes(q) ||
          emp.id.toLowerCase().includes(q) ||
          emp.title.toLowerCase().includes(q)
        if (!match) return false
      }
      return true
    })
  }, [employees, deptFilter, roleFilter, search])

  function handleRoleChange(empId, newRole) {
    setEmployees((prev) =>
      prev.map((emp) => (emp.id === empId ? { ...emp, role: newRole } : emp))
    )
  }

  function handleAddEmployee(e) {
    e.preventDefault()
    if (!fullName.trim() || !email.trim() || !title.trim()) return

    const newEmp = {
      id: `EMP-00${employees.length + 1}`,
      name: fullName.trim(),
      email: email.trim().toLowerCase(),
      department,
      title: title.trim(),
      role,
      status: 'Active',
      location: location.trim() || 'HQ - Floor 2',
    }

    setEmployees((prev) => [newEmp, ...prev])
    setFullName('')
    setEmail('')
    setTitle('')
    setIsAddOpen(false)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-lg font-semibold text-[#172033] tracking-tight">
            Employees &amp; Departments
          </h1>
          <p className="text-xs text-[#667085] mt-0.5">
            {isAdmin
              ? 'Manage organization directory, department allocations, and ITSM role permissions.'
              : 'Organization staff directory, office locations, and assigned hardware counts.'}
          </p>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px] inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Employee
          </button>
        ) : null}
      </div>

      {/* Department Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
        {DEPARTMENTS.map((dept) => {
          const count = employees.filter((e) => e.department === dept).length
          const isSelected = deptFilter === dept
          return (
            <button
              key={dept}
              type="button"
              onClick={() => setDeptFilter(isSelected ? 'All' : dept)}
              className={`text-left p-3 rounded-[7px] border transition-colors ${
                isSelected
                  ? 'bg-blue-50/70 border-[#2563EB]'
                  : 'bg-white border-[#E7EAF0] hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-[#667085]">
                <span className="truncate font-medium">{dept}</span>
                <Building2 className="w-3.5 h-3.5 text-[#98A2B3] shrink-0" />
              </div>
              <div className="mt-1.5 text-lg font-semibold text-[#172033] tabular-nums">
                {count}{' '}
                <span className="text-[11px] font-normal text-[#667085]">staff</span>
              </div>
            </button>
          )
        })}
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
              placeholder="Search name, email, employee ID, or job title..."
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[6px] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="All">Department: All</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-8 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
          >
            <option value="All">System Role: All</option>
            {['Administrator', 'IT Staff', 'Employee'].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-white border border-[#E7EAF0] rounded-[7px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6F8FB] border-b border-[#E7EAF0] text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Title</th>
                <th className="py-2.5 px-3">Location</th>
                <th className="py-2.5 px-3">Assigned Gear</th>
                <th className="py-2.5 px-3">System Role</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EAF0] text-xs">
              {filteredEmployees.map((emp) => {
                const gearCount = assetCountsByEmp[emp.id] || 0
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/90 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-[#667085] tabular-nums whitespace-nowrap">
                      {emp.id}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-semibold text-[#172033]">{emp.name}</div>
                      <div className="text-[11px] text-[#667085]">{emp.email}</div>
                    </td>
                    <td className="py-2.5 px-3 text-[#172033] whitespace-nowrap">
                      {emp.department}
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                      {emp.title}
                    </td>
                    <td className="py-2.5 px-3 text-[#667085] whitespace-nowrap">
                      {emp.location}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[#172033] font-medium">
                        {gearCount} {gearCount === 1 ? 'asset' : 'assets'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {isAdmin ? (
                        <select
                          value={emp.role}
                          onChange={(e) => handleRoleChange(emp.id, e.target.value)}
                          className="h-7 px-2 text-xs bg-[#F6F8FB] border border-[#E7EAF0] rounded-[5px] font-medium text-[#172033]"
                        >
                          <option value="Administrator">Administrator</option>
                          <option value="IT Staff">IT Staff</option>
                          <option value="Employee">Employee</option>
                        </select>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-[#172033]">
                          <Shield className="w-3 h-3 text-[#667085]" />
                          {emp.role}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-xs font-medium border ${
                          emp.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {emp.status}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Employee Modal (Admin Only) */}
      <Modal
        isOpen={isAddOpen}
        title="Provision New Employee Profile"
        onClose={() => setIsAddOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E7EAF0] rounded-[6px] text-[#172033] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-employee-form"
              className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-[6px]"
            >
              Create Account
            </button>
          </>
        }
      >
        <form id="add-employee-form" onSubmit={handleAddEmployee} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Jordan Vance"
                className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Corporate Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="j.vance@lawflow.io"
                className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                ITSM Access Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#E7EAF0] rounded-[6px]"
              >
                <option value="Employee">Employee</option>
                <option value="IT Staff">IT Staff</option>
                <option value="Administrator">Administrator</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Job Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Legal Operations Analyst"
                className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172033] mb-1">
                Office / Work Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="HQ - Floor 3"
                className="w-full h-9 px-3 text-xs bg-white border border-[#E7EAF0] rounded-[6px] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}