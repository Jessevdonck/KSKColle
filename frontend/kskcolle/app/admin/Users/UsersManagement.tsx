"use client"

import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import useSWR from "swr"
import useSWRMutation from "swr/mutation"
import { getAll, getPaginated, deleteById } from "../../api/index"
import type { User } from "@/data/types"
import AddOrEditUser from "./components/AddOrEditUser"
import UserList from "./UserList"
import EditForm from "./components/forms/EditForm"
import { Users, Copy, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function UsersManagement() {
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize] = useState(50)
  const { toast } = useToast()

  const { data: usersData, error, mutate } = useSWR(
    `users/paginated?page=${currentPage}&limit=${pageSize}`, 
    (url) => getPaginated(url)
  )

  // Fetch all users for email copying (not paginated)
  const { data: allUsers = [] } = useSWR('users', () => getAll('users'))
  
  const refreshUsers = (updatedUser?: User) => {
    if (updatedUser) {
      mutate((currentData) => {
        if (!currentData) return currentData
        return {
          ...currentData,
          items: currentData.items.map((user) => 
            user.user_id === updatedUser.user_id ? updatedUser : user
          )
        }
      }, true)
    } else {
      mutate()
    }
  }
  const { trigger: deleteUser, isMutating: isDeleting } = useSWRMutation("users", deleteById)

  const handleDeleteUser = async (userId: number) => {
    try {
      await deleteUser(userId)
      mutate((currentData) => {
        if (!currentData) return currentData
        return {
          ...currentData,
          items: currentData.items.filter((user) => user.user_id !== userId),
          total: currentData.total - 1
        }
      }, false)
      setTimeout(() => {
        mutate()
      }, 100)
      toast({ title: "Success", description: "Speler succesvol verwijderd" })
    } catch (error) {
      console.error("Error deleting user:", error)
      toast({ title: "Error", description: "Kon speler niet verwijderen", variant: "destructive" })
    }
  }

  const handleUserDeleted = (userId: number) => {
    // Callback after delete if needed
  }

  const handleCopyActiveMemberEmails = async () => {
    try {
      const activeMembers = allUsers.filter((user: User) => {
        if (!user.email) return false
        return user.lidgeld_betaald === true
      })
      
      const emails = activeMembers
        .map((user: User) => user.email)
        .filter((email): email is string => Boolean(email))
      
      if (emails.length === 0) {
        toast({
          title: "Geen emailadressen",
          description: "Geen actieve leden met emailadressen gevonden.",
          variant: "destructive"
        })
        return
      }
      
      const emailString = emails.join(', ')
      await navigator.clipboard.writeText(emailString)
      
      toast({
        title: "Emailadressen gekopieerd",
        description: `${emails.length} emailadressen gekopieerd naar klembord.`,
      })
    } catch (error) {
      console.error('Error copying emails:', error)
      toast({
        title: "Fout",
        description: "Kon emailadressen niet kopiëren.",
        variant: "destructive"
      })
    }
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="bg-surface rounded-lg p-6 text-center border border-border/50 shadow-sm">
          <AlertTriangle className="h-9 w-9 text-red-500 mx-auto mb-2" />
          <h2 className="text-lg font-bold text-red-600 mb-1.5">Fout bij laden van spelers</h2>
          <p className="text-gray-600 text-sm">Er is een probleem opgetreden bij het ophalen van de spelersgegevens.</p>
        </div>
      </div>
    )
  }

  if (!usersData) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="bg-surface rounded-lg p-6 text-center border border-border/50 shadow-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-mainAccent mx-auto mb-3"></div>
          <p className="text-gray-600 text-base">Spelers worden geladen...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-sm text-gray-600">
          <Users className="h-4 w-4 text-mainAccent" />
          <span><span className="font-semibold text-gray-900">{usersData.total}</span> geregistreerde spelers</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={handleCopyActiveMemberEmails}
            variant="outline"
            size="sm"
            className="flex items-center gap-2"
          >
            <Copy className="h-4 w-4" />
            E-mails actieve leden kopiëren
          </Button>
          <AddOrEditUser onRefresh={refreshUsers} />
        </div>
      </div>

      <div>
        <div className="space-y-4">
          <UserList
            users={usersData.items || []}
            onEdit={setSelectedUser}
            onDelete={handleDeleteUser}
            isDeleting={isDeleting}
            onRefresh={refreshUsers}
            onUserDeleted={handleUserDeleted}
            pagination={{
              currentPage,
              totalPages: usersData.totalPages || 0,
              total: usersData.total || 0,
              onPageChange: setCurrentPage
            }}
          />
        </div>
      </div>

      {selectedUser && <EditForm user={selectedUser} onClose={() => setSelectedUser(null)} onRefresh={refreshUsers} />}
    </div>
  )
}
