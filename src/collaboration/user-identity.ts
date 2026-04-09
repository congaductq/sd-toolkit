import { v4 as uuidv4 } from 'uuid'

const USER_ID_KEY = 'sd-toolkit-user-id'
const USER_NAME_KEY = 'sd-toolkit-user-name'

export function getUserId(): string {
  let id = localStorage.getItem(USER_ID_KEY)
  if (!id) {
    id = uuidv4()
    localStorage.setItem(USER_ID_KEY, id)
  }
  return id
}

export function getUserName(): string {
  return localStorage.getItem(USER_NAME_KEY) || 'Anonymous'
}

export function setUserName(name: string): void {
  localStorage.setItem(USER_NAME_KEY, name)
}
