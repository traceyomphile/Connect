import { authApi } from './auth'
import { usersApi } from './users'
import { connectionsApi } from './connections'
import { groupsApi } from './groups'
import { messagesApi } from './messages'
import { mediaApi } from './media'

// Compatibility facade for existing callers. New features can import the focused API.
export const api = { ...authApi, ...usersApi, ...connectionsApi, ...groupsApi, ...messagesApi, ...mediaApi }
export { ApiError } from './http'
export { API_URL } from '../config'
export { socketUrl } from '../realtime/socket'