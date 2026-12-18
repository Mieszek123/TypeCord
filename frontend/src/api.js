const TOKEN_KEY = 'token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

// fastapi-users error codes shown to people as readable text
const MESSAGES = {
  LOGIN_BAD_CREDENTIALS: 'Wrong email or password.',
  REGISTER_USER_ALREADY_EXISTS: 'An account with this email already exists.',
  OAUTH_USER_ALREADY_EXISTS: 'This email already has a password account. Log in with your password.',
}

function errorText(status, detail) {
  if (typeof detail === 'string') return MESSAGES[detail] ?? detail
  if (Array.isArray(detail)) return detail.map((d) => `${d.loc.at(-1)}: ${d.msg}`).join(', ')
  if (detail?.reason) return detail.reason
  return `Error ${status}`
}

// fetch with the JWT attached; throws an Error with a readable message when the response is not ok
export async function api(path, { headers, ...options } = {}) {
  const token = getToken()
  const response = await fetch(path, {
    ...options,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...headers },
  })
  const body = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(errorText(response.status, body?.detail))
    error.status = response.status
    throw error
  }
  return body
}

export const postJson = (path, data) =>
  api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })

export async function login(email, password) {
  // the login endpoint expects a form (username + password), not JSON
  const { access_token } = await api('/auth/jwt/login', {
    method: 'POST',
    body: new URLSearchParams({ username: email, password }),
  })
  setToken(access_token)
}
