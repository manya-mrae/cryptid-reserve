import * as http from './http.js'

export const me = () => http.get('/auth/me')
export const login = (username, password) => http.post('/auth/login', { username, password })
export const register = (username, password, reserveName) =>
  http.post('/auth/register', { username, password, reserveName })
export const logout = () => http.post('/auth/logout')
