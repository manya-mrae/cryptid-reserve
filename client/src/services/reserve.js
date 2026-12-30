import * as http from './http.js'

export const get = () => http.get('/reserve')
export const rename = (name) => http.patch('/reserve', { name })
export const relocate = () => {
  throw new Error('Not implemented yet [03-82]: relocate')
}
