import { useState } from 'react'
import type { FormEvent } from 'react'
import { groupsApi } from '../api/groups'

import { errorMessage } from '../utils/errors'

export function useCreateGroup(token: string, onCreated: () => void, onError: (text: string) => void) {
  const [name, setName] = useState('')
  const [members, setMembers] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true)
    try { await groupsApi.createGroup(token, name.trim(), members); onCreated() }
    catch (error) { onError(errorMessage(error)) }
    finally { setBusy(false) }
  }
  return { name, setName, members, setMembers, busy, submit }
}